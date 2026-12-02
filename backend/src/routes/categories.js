const express = require('express');
const { db, serializeCategory, serializeLink } = require('../db');
const { requireAuth, canEditTargetUser, canEditCategory } = require('../middleware/auth');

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

  const categories = categoryRows.map((cat) =>
    serializeCategory(cat, linksByCategory.get(cat.id) || [])
  );

  return res.json({ categories, targetUserId });
});

// POST /api/categories - Créer une catégorie personnelle ou partagée
router.post('/', (req, res) => {
  const name = String(req.body?.name || '').trim();
  const icon = String(req.body?.icon || '').trim().slice(0, 16);
  const isShared = Boolean(req.body?.is_shared);

  if (name.length < 1 || name.length > 60) {
    return res.status(400).json({ error: 'Le nom de la catégorie doit contenir entre 1 et 60 caractères.' });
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
    INSERT INTO categories (user_id, name, icon, is_shared, position)
    VALUES (?, ?, ?, ?, ?)
  `).run(ownerUserId, name, icon, isShared ? 1 : 0, nextPosition);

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