const express = require('express');
const { db, ensureDefaultTab } = require('../db');
const { requireAuth, canEditTargetUser } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);

function serializeTab(row) {
  return {
    id: row.id,
    user_id: row.user_id,
    name: row.name,
    icon: row.icon || 'Home',
    position: row.position,
    created_at: row.created_at
  };
}

// GET /api/tabs?userId=X - Liste les onglets d'un profil
router.get('/', (req, res) => {
  let targetUserId = req.user.id;
  if (req.query.userId !== undefined && req.user.role === 'admin') {
    const parsedId = Number(req.query.userId);
    if (!Number.isInteger(parsedId) || parsedId <= 0) {
      return res.status(400).json({ error: 'Paramètre userId invalide.' });
    }
    targetUserId = parsedId;
  }

  const targetUser = db.prepare('SELECT id FROM users WHERE id = ?').get(targetUserId);
  if (!targetUser) {
    return res.status(404).json({ error: 'Profil cible introuvable.' });
  }

  ensureDefaultTab(targetUserId);
  const rows = db
    .prepare('SELECT * FROM user_tabs WHERE user_id = ? ORDER BY position ASC, id ASC')
    .all(targetUserId);

  return res.json({ tabs: rows.map(serializeTab) });
});

// POST /api/tabs - Créer un nouvel onglet
router.post('/', (req, res) => {
  const name = String(req.body?.name || '').trim();
  const icon = String(req.body?.icon || 'Folder').trim().slice(0, 60) || 'Folder';
  const targetUserId =
    req.user.role === 'admin' && req.body?.user_id !== undefined && req.body?.user_id !== null
      ? Number(req.body.user_id)
      : req.user.id;

  if (name.length < 1 || name.length > 40) {
    return res.status(400).json({ error: "Le nom de l'onglet doit contenir entre 1 et 40 caractères." });
  }
  if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
    return res.status(400).json({ error: 'Profil cible invalide.' });
  }
  if (!canEditTargetUser(req.user, targetUserId)) {
    return res.status(403).json({ error: 'Ce profil est verrouillé par un administrateur.' });
  }

  const targetUser = db.prepare('SELECT id FROM users WHERE id = ?').get(targetUserId);
  if (!targetUser) {
    return res.status(404).json({ error: 'Profil cible introuvable.' });
  }

  const { max_pos } = db
    .prepare('SELECT COALESCE(MAX(position), -1) AS max_pos FROM user_tabs WHERE user_id = ?')
    .get(targetUserId);

  const info = db
    .prepare('INSERT INTO user_tabs (user_id, name, icon, position) VALUES (?, ?, ?, ?)')
    .run(targetUserId, name, icon, Number(max_pos) + 1);

  const created = db.prepare('SELECT * FROM user_tabs WHERE id = ?').get(info.lastInsertRowid);
  return res.status(201).json({ tab: serializeTab(created) });
});

// PUT /api/tabs/reorder - Réordonner les onglets d'un profil
router.put('/reorder', (req, res) => {
  const orderedIds = req.body?.orderedIds;
  const targetUserId =
    req.user.role === 'admin' && req.body?.user_id !== undefined && req.body?.user_id !== null
      ? Number(req.body.user_id)
      : req.user.id;

  if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
    return res.status(400).json({ error: 'Profil cible invalide.' });
  }
  if (!canEditTargetUser(req.user, targetUserId)) {
    return res.status(403).json({ error: 'Ce profil est verrouillé par un administrateur.' });
  }
  if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
    return res.status(400).json({ error: 'Liste orderedIds invalide.' });
  }

  const ids = orderedIds.map(Number);
  if (ids.some((id) => !Number.isInteger(id) || id <= 0)) {
    return res.status(400).json({ error: "Identifiants d'onglets invalides." });
  }

  const updateStmt = db.prepare('UPDATE user_tabs SET position = ? WHERE id = ? AND user_id = ?');
  const tx = db.transaction((list) => {
    list.forEach((id, idx) => {
      updateStmt.run(idx, id, targetUserId);
    });
  });
  tx(ids);

  return res.json({ ok: true });
});

// PATCH /api/tabs/:id - Renommer ou changer l'icône d'un onglet
router.patch('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Identifiant invalide.' });
  }

  const existing = db.prepare('SELECT * FROM user_tabs WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Onglet introuvable.' });
  }
  if (!canEditTargetUser(req.user, existing.user_id)) {
    return res.status(403).json({ error: 'Ce profil est verrouillé par un administrateur.' });
  }

  const updates = [];
  const params = [];

  if (req.body?.name !== undefined) {
    const name = String(req.body.name).trim();
    if (name.length < 1 || name.length > 40) {
      return res.status(400).json({ error: "Le nom de l'onglet doit contenir entre 1 et 40 caractères." });
    }
    updates.push('name = ?');
    params.push(name);
  }

  if (req.body?.icon !== undefined) {
    const icon = String(req.body.icon).trim().slice(0, 60) || 'Folder';
    updates.push('icon = ?');
    params.push(icon);
  }

  if (updates.length > 0) {
    params.push(id);
    db.prepare(`UPDATE user_tabs SET ${updates.join(', ')} WHERE id = ?`).run(...params);
  }

  const updated = db.prepare('SELECT * FROM user_tabs WHERE id = ?').get(id);
  return res.json({ tab: serializeTab(updated) });
});

// DELETE /api/tabs/:id - Supprimer un onglet et ses cartes
router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Identifiant invalide.' });
  }

  const existing = db.prepare('SELECT * FROM user_tabs WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Onglet introuvable.' });
  }
  if (!canEditTargetUser(req.user, existing.user_id)) {
    return res.status(403).json({ error: 'Ce profil est verrouillé par un administrateur.' });
  }

  const { count } = db
    .prepare('SELECT COUNT(*) AS count FROM user_tabs WHERE user_id = ?')
    .get(existing.user_id);

  if (Number(count) <= 1) {
    return res.status(400).json({ error: 'Vous devez conserver au moins un onglet.' });
  }

  const tx = db.transaction(() => {
    db.prepare('DELETE FROM user_added_categories WHERE user_id = ? AND tab_id = ?').run(existing.user_id, id);
    db.prepare('DELETE FROM user_card_preferences WHERE user_id = ? AND tab_id = ?').run(existing.user_id, id);
    db.prepare("DELETE FROM user_tile_preferences WHERE user_id = ? AND item_type = 'tab' AND item_id = ?").run(existing.user_id, id);
    db.prepare('DELETE FROM user_tabs WHERE id = ?').run(id);
  });
  tx();

  return res.json({ deleted: true });
});

module.exports = router;
