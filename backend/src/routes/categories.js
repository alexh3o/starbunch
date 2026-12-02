const express = require('express');
const { db, serializeCategory, serializeLink, serializeSite, getUserAge, isAllowed, parseMinAge, parseColor } = require('../db');
const { requireAuth, requireAdmin, canEditTargetUser, canEditCategory } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);

// GET /api/categories?userId=X - Liste les catégories (partagées + personnelles du profil) avec leurs liens
router.get('/', (req, res) => {
  let targetUserId = req.user.id;

  if (req.query.userId !== undefined && req.user.role === 'admin') {
    const parsedId = Number(req.query.userId);
    if (!Number.isInteger(parsedId) || parsedId <= 0) {
      return res.status(400).json({ error: 'Paramètre userId invalide.' });
    }
    const targetExists = db.prepare('SELECT id FROM users WHERE id = ?').get(parsedId);
    if (!targetExists) {
      return res.status(404).json({ error: 'Profil cible introuvable.' });
    }
    targetUserId = parsedId;
  }

  const categoryRows = db.prepare(`
    SELECT *
    FROM categories
    WHERE is_shared = 1 OR user_id = ?
    ORDER BY position ASC, id ASC
  `).all(targetUserId);

  if (categoryRows.length === 0) {
    return res.json({ categories: [], targetUserId });
  }

  const categoryIds = categoryRows.map((c) => c.id);
  const placeholders = categoryIds.map(() => '?').join(',');
  const linkRows = db.prepare(`
    SELECT *
    FROM links
    WHERE category_id IN (${placeholders})
    ORDER BY position ASC, id ASC
  `).all(...categoryIds);

  const linksByCategory = new Map();
  for (const row of linkRows) {
    if (!linksByCategory.has(row.category_id)) {
      linksByCategory.set(row.category_id, []);
    }
    linksByCategory.get(row.category_id).push(serializeLink(row));
  }

  const targetUser = db.prepare('SELECT * FROM users WHERE id = ?').get(targetUserId);
  const age = getUserAge(targetUser);

  // Sites du catalogue : seuls ceux cochés par le profil et autorisés pour son âge sont affichés
  const allSiteRows = db.prepare('SELECT * FROM sites ORDER BY name COLLATE NOCASE ASC').all();
  const selectedIds = new Set(
    db.prepare('SELECT site_id FROM user_sites WHERE user_id = ?').all(targetUserId).map((r) => r.site_id)
  );
  const categoryById = new Map(categoryRows.map((c) => [c.id, c]));
  const selectedSitesByCategory = new Map();
  const selectableCategoryIds = new Set();

  for (const row of allSiteRows) {
    const cat = categoryById.get(row.category_id);
    if (!cat) continue;
    const minAge = row.min_age !== null ? row.min_age : cat.min_age;
    if (!isAllowed(age, minAge)) continue;
    selectableCategoryIds.add(cat.id);
    if (!selectedIds.has(row.id)) continue;
    if (!selectedSitesByCategory.has(cat.id)) selectedSitesByCategory.set(cat.id, []);
    selectedSitesByCategory.get(cat.id).push(serializeSite(row, cat.min_age));
  }

  const categories = [];
  for (const cat of categoryRows) {
    const restricted = !isAllowed(age, cat.min_age);
    // Catégorie interdite pour cet âge et sans site accessible : on la masque complètement
    if (restricted && !selectableCategoryIds.has(cat.id)) continue;
    const links = restricted ? [] : linksByCategory.get(cat.id) || [];
    categories.push(serializeCategory(cat, links, selectedSitesByCategory.get(cat.id) || []));
  }

  return res.json({ categories, targetUserId });
});

// GET /api/categories/manage - (admin) Catégories partagées avec statistiques, pour la page de gestion
router.get('/manage', requireAdmin, (req, res) => {
  const rows = db.prepare(`
    SELECT c.*,
      (SELECT COUNT(*) FROM sites s WHERE s.category_id = c.id) AS site_count,
      (SELECT COUNT(*) FROM links l WHERE l.category_id = c.id) AS link_count
    FROM categories c
    WHERE c.is_shared = 1
    ORDER BY c.position ASC, c.id ASC
  `).all();

  return res.json({
    categories: rows.map((row) => ({
      ...serializeCategory(row),
      site_count: row.site_count,
      link_count: row.link_count
    }))
  });
});

// POST /api/categories - Créer une catégorie personnelle ou partagée
router.post('/', (req, res) => {
  const name = String(req.body?.name || '').trim();
  const icon = String(req.body?.icon || '').trim().slice(0, 16);
  const isShared = Boolean(req.body?.is_shared);

  if (name.length < 1 || name.length > 60) {
    return res.status(400).json({ error: 'Le nom de la catégorie doit contenir entre 1 et 60 caractères.' });
  }

  const color = parseColor(req.body?.color);
  if (color === null) {
    return res.status(400).json({ error: 'Couleur invalide (format #rrggbb).' });
  }

  // L'âge minimum n'est modifiable que par un administrateur
  let minAge = null;
  if (req.user.role === 'admin') {
    const parsed = parseMinAge(req.body?.min_age);
    if (Number.isNaN(parsed)) {
      return res.status(400).json({ error: 'Âge minimum invalide (entier entre 0 et 99).' });
    }
    minAge = parsed === undefined ? null : parsed;
  }

  let ownerUserId = null;

  if (isShared) {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Seul un administrateur peut créer une catégorie partagée.' });
    }
  } else {
    ownerUserId =
      req.user.role === 'admin' && req.body?.user_id
        ? Number(req.body.user_id)
        : req.user.id;

    if (!canEditTargetUser(req.user, ownerUserId)) {
      return res.status(403).json({ error: 'Vous n’avez pas la permission de modifier ce profil.' });
    }

    const userExists = db.prepare('SELECT id FROM users WHERE id = ?').get(ownerUserId);
    if (!userExists) {
      return res.status(404).json({ error: 'Profil cible introuvable.' });
    }
  }

  const posRow = isShared
    ? db.prepare('SELECT COALESCE(MAX(position), -1) AS maxPos FROM categories WHERE is_shared = 1').get()
    : db.prepare('SELECT COALESCE(MAX(position), -1) AS maxPos FROM categories WHERE is_shared = 1 OR user_id = ?').get(ownerUserId);

  const nextPosition = Number(posRow.maxPos) + 1;

  const info = db.prepare(`
    INSERT INTO categories (user_id, name, icon, color, min_age, is_shared, position)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(ownerUserId, name, icon, color || '', minAge, isShared ? 1 : 0, nextPosition);

  const created = db.prepare('SELECT * FROM categories WHERE id = ?').get(info.lastInsertRowid);
  return res.status(201).json({ category: serializeCategory(created, []) });
});

// PUT /api/categories/reorder - Réordonner les catégories par glisser-déposer
router.put('/reorder', (req, res) => {
  const orderedIds = req.body?.orderedIds;
  if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
    return res.status(400).json({ error: 'Liste orderedIds invalide.' });
  }

  const ids = orderedIds.map(Number);
  if (ids.some((id) => !Number.isInteger(id) || id <= 0)) {
    return res.status(400).json({ error: 'Identifiants de catégories invalides.' });
  }

  const selectStmt = db.prepare('SELECT * FROM categories WHERE id = ?');
  const updateStmt = db.prepare('UPDATE categories SET position = ? WHERE id = ?');

  for (const id of ids) {
    const cat = selectStmt.get(id);
    if (!cat) {
      return res.status(404).json({ error: `Catégorie ${id} introuvable.` });
    }
    if (!canEditCategory(req.user, cat)) {
      return res.status(403).json({ error: 'Permission insuffisante pour réordonner une ou plusieurs catégories.' });
    }
  }

  const reorderTx = db.transaction((list) => {
    list.forEach((id, index) => {
      updateStmt.run(index, id);
    });
  });

  reorderTx(ids);
  return res.json({ ok: true });
});

// PATCH /api/categories/:id - Modifier une catégorie
router.patch('/:id', (req, res) => {
  const categoryId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM categories WHERE id = ?').get(categoryId);
  if (!existing) {
    return res.status(404).json({ error: 'Catégorie introuvable.' });
  }

  if (!canEditCategory(req.user, existing)) {
    return res.status(403).json({ error: 'Vous n’avez pas la permission de modifier cette catégorie.' });
  }

  const updates = [];
  const params = [];

  if (req.body.name !== undefined) {
    const name = String(req.body.name).trim();
    if (name.length < 1 || name.length > 60) {
      return res.status(400).json({ error: 'Nom de catégorie invalide.' });
    }
    updates.push('name = ?');
    params.push(name);
  }

  if (req.body.icon !== undefined) {
    updates.push('icon = ?');
    params.push(String(req.body.icon).trim().slice(0, 16));
  }

  if (req.body.color !== undefined) {
    const color = parseColor(req.body.color);
    if (color === null) {
      return res.status(400).json({ error: 'Couleur invalide (format #rrggbb).' });
    }
    updates.push('color = ?');
    params.push(color);
  }

  if (req.body.min_age !== undefined) {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Seul un administrateur peut définir l’âge minimum.' });
    }
    const minAge = parseMinAge(req.body.min_age);
    if (Number.isNaN(minAge)) {
      return res.status(400).json({ error: 'Âge minimum invalide (entier entre 0 et 99).' });
    }
    updates.push('min_age = ?');
    params.push(minAge);
  }

  if (req.body.is_shared !== undefined) {
    const nextShared = Boolean(req.body.is_shared);
    if (nextShared !== Boolean(existing.is_shared)) {
      if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Seul un administrateur peut changer le statut partagé.' });
      }
      updates.push('is_shared = ?');
      params.push(nextShared ? 1 : 0);

      if (nextShared) {
        updates.push('user_id = NULL');
      } else {
        const ownerId = Number(req.body.user_id || req.user.id);
        updates.push('user_id = ?');
        params.push(ownerId);
      }
    }
  }

  if (updates.length > 0) {
    params.push(categoryId);
    db.prepare(`UPDATE categories SET ${updates.join(', ')} WHERE id = ?`).run(...params);
  }

  const updated = db.prepare('SELECT * FROM categories WHERE id = ?').get(categoryId);
  const links = db
    .prepare('SELECT * FROM links WHERE category_id = ? ORDER BY position ASC, id ASC')
    .all(categoryId)
    .map(serializeLink);

  return res.json({ category: serializeCategory(updated, links) });
});

// DELETE /api/categories/:id - Supprimer une catégorie et ses liens
router.delete('/:id', (req, res) => {
  const categoryId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM categories WHERE id = ?').get(categoryId);
  if (!existing) {
    return res.status(404).json({ error: 'Catégorie introuvable.' });
  }

  if (!canEditCategory(req.user, existing)) {
    return res.status(403).json({ error: 'Vous n’avez pas la permission de supprimer cette catégorie.' });
  }

  db.prepare('DELETE FROM categories WHERE id = ?').run(categoryId);
  return res.json({ ok: true });
});

module.exports = router;