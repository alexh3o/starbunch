const express = require('express');
const { db, serializeTag, parseColor } = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);

// Résout l'utilisateur cible pour les étiquettes privées.
// Règle explicite : tous les membres (y compris is_locked et parental_control)
// peuvent gérer leurs propres étiquettes ; un admin peut aussi gérer celles d'un autre profil.
function resolveTagTargetUserId(req, rawUserId) {
  if (rawUserId === undefined || rawUserId === null || rawUserId === '') {
    return { userId: req.user.id };
  }
  const parsedId = Number(rawUserId);
  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    return { status: 400, error: 'Paramètre userId invalide.' };
  }
  if (parsedId !== req.user.id) {
    if (req.user.role !== 'admin') {
      return { status: 403, error: 'Vous ne pouvez gérer que vos propres étiquettes.' };
    }
    const exists = db.prepare('SELECT id FROM users WHERE id = ?').get(parsedId);
    if (!exists) {
      return { status: 404, error: 'Profil cible introuvable.' };
    }
  }
  return { userId: parsedId };
}

function parseTagName(rawName) {
  const name = String(rawName || '').trim();
  if (name.length < 1 || name.length > 40) return null;
  return name;
}

// GET /api/tags?userId=X - Liste les étiquettes privées de l'utilisateur avec leurs compteurs
router.get('/', (req, res) => {
  const target = resolveTagTargetUserId(req, req.query.userId);
  if (target.error) {
    return res.status(target.status).json({ error: target.error });
  }

  const rows = db.prepare(`
    SELECT ut.*,
      (SELECT COUNT(*) FROM user_tag_items uti WHERE uti.tag_id = ut.id AND uti.item_type = 'site') AS site_count,
      (SELECT COUNT(*) FROM user_tag_items uti WHERE uti.tag_id = ut.id AND uti.item_type = 'category') AS category_count
    FROM user_tags ut
    WHERE ut.user_id = ?
    ORDER BY ut.name COLLATE NOCASE ASC, ut.id ASC
  `).all(target.userId);

  return res.json({
    tags: rows.map((r) => ({
      ...serializeTag(r),
      site_count: Number(r.site_count) || 0,
      category_count: Number(r.category_count) || 0,
      item_count: (Number(r.site_count) || 0) + (Number(r.category_count) || 0)
    })),
    targetUserId: target.userId
  });
});

// POST /api/tags - Créer une étiquette privée
router.post('/', (req, res) => {
  const target = resolveTagTargetUserId(req, req.body?.user_id);
  if (target.error) {
    return res.status(target.status).json({ error: target.error });
  }

  const name = parseTagName(req.body?.name);
  if (!name) {
    return res.status(400).json({ error: 'Le nom de l’étiquette doit contenir entre 1 et 40 caractères.' });
  }

  const color = parseColor(req.body?.color);
  if (color === null) {
    return res.status(400).json({ error: 'Couleur invalide (format #rrggbb attendu).' });
  }

  const existing = db
    .prepare('SELECT * FROM user_tags WHERE user_id = ? AND name = ? COLLATE NOCASE')
    .get(target.userId, name);
  if (existing) {
    return res.status(409).json({ error: `L’étiquette « ${existing.name} » existe déjà.` });
  }

  const info = db
    .prepare('INSERT INTO user_tags (user_id, name, color) VALUES (?, ?, ?)')
    .run(target.userId, name, color || '');

  const created = db.prepare('SELECT * FROM user_tags WHERE id = ?').get(info.lastInsertRowid);
  return res.status(201).json({
    tag: {
      ...serializeTag(created),
      site_count: 0,
      category_count: 0,
      item_count: 0
    }
  });
});

// PATCH /api/tags/:id - Renommer ou changer la couleur d'une étiquette privée
router.patch('/:id', (req, res) => {
  const tagId = Number(req.params.id);
  if (!Number.isInteger(tagId) || tagId <= 0) {
    return res.status(400).json({ error: 'Identifiant d’étiquette invalide.' });
  }

  const existing = db.prepare('SELECT * FROM user_tags WHERE id = ?').get(tagId);
  if (!existing) {
    return res.status(404).json({ error: 'Étiquette introuvable.' });
  }
  if (Number(existing.user_id) !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Vous ne pouvez modifier que vos propres étiquettes.' });
  }

  const updates = [];
  const params = [];

  if (req.body?.name !== undefined) {
    const name = parseTagName(req.body.name);
    if (!name) {
      return res.status(400).json({ error: 'Le nom de l’étiquette doit contenir entre 1 et 40 caractères.' });
    }
    const conflict = db
      .prepare('SELECT id FROM user_tags WHERE user_id = ? AND name = ? COLLATE NOCASE AND id != ?')
      .get(existing.user_id, name, tagId);
    if (conflict) {
      return res.status(409).json({ error: `L’étiquette « ${name} » existe déjà.` });
    }
    updates.push('name = ?');
    params.push(name);
  }

  if (req.body?.color !== undefined) {
    const color = parseColor(req.body.color);
    if (color === null) {
      return res.status(400).json({ error: 'Couleur invalide (format #rrggbb attendu).' });
    }
    updates.push('color = ?');
    params.push(color || '');
  }

  if (updates.length > 0) {
    params.push(tagId);
    db.prepare(`UPDATE user_tags SET ${updates.join(', ')} WHERE id = ?`).run(...params);
  }

  const updated = db.prepare(`
    SELECT ut.*,
      (SELECT COUNT(*) FROM user_tag_items uti WHERE uti.tag_id = ut.id AND uti.item_type = 'site') AS site_count,
      (SELECT COUNT(*) FROM user_tag_items uti WHERE uti.tag_id = ut.id AND uti.item_type = 'category') AS category_count
    FROM user_tags ut
    WHERE ut.id = ?
  `).get(tagId);

  return res.json({
    tag: {
      ...serializeTag(updated),
      site_count: Number(updated.site_count) || 0,
      category_count: Number(updated.category_count) || 0,
      item_count: (Number(updated.site_count) || 0) + (Number(updated.category_count) || 0)
    }
  });
});

// DELETE /api/tags/:id - Supprimer une étiquette privée (et ses associations)
router.delete('/:id', (req, res) => {
  const tagId = Number(req.params.id);
  if (!Number.isInteger(tagId) || tagId <= 0) {
    return res.status(400).json({ error: 'Identifiant d’étiquette invalide.' });
  }

  const existing = db.prepare('SELECT id, user_id FROM user_tags WHERE id = ?').get(tagId);
  if (!existing) {
    return res.status(404).json({ error: 'Étiquette introuvable.' });
  }
  if (Number(existing.user_id) !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Vous ne pouvez supprimer que vos propres étiquettes.' });
  }

  db.prepare('DELETE FROM user_tags WHERE id = ?').run(tagId);
  return res.json({ ok: true });
});

// PUT /api/tags/items - Définit la liste exacte des étiquettes privées d'un élément ('site' ou 'category')
router.put('/items', (req, res) => {
  const target = resolveTagTargetUserId(req, req.body?.user_id);
  if (target.error) {
    return res.status(target.status).json({ error: target.error });
  }

  const itemType = req.body?.item_type;
  const itemId = Number(req.body?.item_id);
  const rawTagIds = req.body?.tag_ids;

  if (itemType !== 'site' && itemType !== 'category') {
    return res.status(400).json({ error: 'Type d’élément invalide (site ou category attendu).' });
  }
  if (!Number.isInteger(itemId) || itemId <= 0) {
    return res.status(400).json({ error: 'Identifiant d’élément invalide.' });
  }
  if (!Array.isArray(rawTagIds)) {
    return res.status(400).json({ error: 'Liste d’étiquettes invalide.' });
  }

  // Vérifier l'existence et l'accessibilité de l'élément
  if (itemType === 'site') {
    const site = db.prepare('SELECT id, is_shared, owner_user_id FROM sites WHERE id = ?').get(itemId);
    if (!site) {
      return res.status(404).json({ error: 'Élément introuvable.' });
    }
    if (!site.is_shared && Number(site.owner_user_id) !== target.userId && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Accès refusé à cet élément.' });
    }
  } else {
    const category = db.prepare('SELECT id, is_shared, user_id FROM categories WHERE id = ?').get(itemId);
    if (!category) {
      return res.status(404).json({ error: 'Catégorie introuvable.' });
    }
    if (!category.is_shared && Number(category.user_id) !== target.userId && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Accès refusé à cette catégorie.' });
    }
  }

  const tagIds = [...new Set(rawTagIds.map(Number))];
  if (tagIds.some((id) => !Number.isInteger(id) || id <= 0)) {
    return res.status(400).json({ error: 'Un ou plusieurs identifiants d’étiquettes sont invalides.' });
  }

  // Valider que toutes les étiquettes appartiennent bien à l'utilisateur cible
  if (tagIds.length > 0) {
    const placeholders = tagIds.map(() => '?').join(',');
    const owned = db
      .prepare(`SELECT id FROM user_tags WHERE user_id = ? AND id IN (${placeholders})`)
      .all(target.userId, ...tagIds);
    if (owned.length !== tagIds.length) {
      return res.status(403).json({ error: 'Une ou plusieurs étiquettes ne vous appartiennent pas.' });
    }
  }

  db.transaction(() => {
    db.prepare(`
      DELETE FROM user_tag_items
      WHERE item_type = ? AND item_id = ? AND tag_id IN (SELECT id FROM user_tags WHERE user_id = ?)
    `).run(itemType, itemId, target.userId);

    const insertStmt = db.prepare(
      'INSERT OR IGNORE INTO user_tag_items (tag_id, item_type, item_id) VALUES (?, ?, ?)'
    );
    for (const tagId of tagIds) {
      insertStmt.run(tagId, itemType, itemId);
    }
  })();

  const assigned = db.prepare(`
    SELECT ut.id, ut.name, ut.color
    FROM user_tag_items uti
    JOIN user_tags ut ON ut.id = uti.tag_id
    WHERE ut.user_id = ? AND uti.item_type = ? AND uti.item_id = ?
    ORDER BY ut.name COLLATE NOCASE ASC, ut.id ASC
  `).all(target.userId, itemType, itemId);

  return res.json({
    tags: assigned.map((r) => ({ id: r.id, name: r.name, color: r.color || '' }))
  });
});

module.exports = router;
