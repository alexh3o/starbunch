const express = require('express');
const { db, getUserAge, isAllowed } = require('../db');
const { requireAuth, canEditTargetUser } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);

function serializeSearchBox(row) {
  return {
    id: row.id,
    user_id: row.user_id,
    search_engine_id: row.search_engine_id,
    position: row.position,
    name: row.name,
    url_template: row.url_template,
    min_age: row.min_age === undefined ? null : row.min_age,
    favicon_url: row.favicon_file ? `/api/favicons/${row.favicon_file}` : null,
    created_at: row.created_at
  };
}

// GET /api/search-boxes?userId=X - Liste les boîtes de recherche d'un profil (filtrées par âge)
router.get('/', (req, res) => {
  let targetUserId = req.user.id;
  if (req.query.userId !== undefined && req.user.role === 'admin') {
    const parsedId = Number(req.query.userId);
    if (!Number.isInteger(parsedId) || parsedId <= 0) {
      return res.status(400).json({ error: 'Paramètre userId invalide.' });
    }
    targetUserId = parsedId;
  }

  const targetUser = db.prepare('SELECT * FROM users WHERE id = ?').get(targetUserId);
  if (!targetUser) {
    return res.status(404).json({ error: 'Profil cible introuvable.' });
  }

  const age = getUserAge(targetUser);
  const rows = db
    .prepare(
      `SELECT usb.id, usb.user_id, usb.search_engine_id, usb.position, usb.created_at,
              se.name, se.url_template, se.min_age, se.favicon_file
       FROM user_search_boxes usb
       JOIN search_engines se ON se.id = usb.search_engine_id
       WHERE usb.user_id = ?
       ORDER BY usb.position ASC, usb.id ASC`
    )
    .all(targetUserId);

  const visible = rows.filter((r) => isAllowed(age, r.min_age));
  return res.json({ searchBoxes: visible.map(serializeSearchBox) });
});

// POST /api/search-boxes - Ajouter une boîte de recherche sur la page d'un profil
router.post('/', (req, res) => {
  const searchEngineId = Number(req.body?.search_engine_id);
  const targetUserId =
    req.user.role === 'admin' && req.body?.user_id !== undefined && req.body?.user_id !== null
      ? Number(req.body.user_id)
      : req.user.id;

  if (!Number.isInteger(searchEngineId) || searchEngineId <= 0) {
    return res.status(400).json({ error: 'Moteur de recherche invalide.' });
  }
  if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
    return res.status(400).json({ error: 'Profil cible invalide.' });
  }
  if (!canEditTargetUser(req.user, targetUserId)) {
    return res.status(403).json({ error: 'Ce profil est verrouillé par un administrateur.' });
  }

  const targetUser = db.prepare('SELECT * FROM users WHERE id = ?').get(targetUserId);
  if (!targetUser) {
    return res.status(404).json({ error: 'Profil cible introuvable.' });
  }

  const engine = db.prepare('SELECT * FROM search_engines WHERE id = ?').get(searchEngineId);
  if (!engine) {
    return res.status(404).json({ error: 'Moteur de recherche introuvable.' });
  }

  const age = getUserAge(targetUser);
  if (!isAllowed(age, engine.min_age)) {
    return res.status(403).json({ error: 'Ce moteur de recherche n’est pas autorisé pour ce profil.' });
  }

  const maxPos = db
    .prepare('SELECT COALESCE(MAX(position), -1) AS max_pos FROM user_search_boxes WHERE user_id = ?')
    .get(targetUserId).max_pos;

  const result = db
    .prepare('INSERT INTO user_search_boxes (user_id, search_engine_id, position) VALUES (?, ?, ?)')
    .run(targetUserId, searchEngineId, maxPos + 1);

  const created = db
    .prepare(
      `SELECT usb.id, usb.user_id, usb.search_engine_id, usb.position, usb.created_at,
              se.name, se.url_template, se.min_age, se.favicon_file
       FROM user_search_boxes usb
       JOIN search_engines se ON se.id = usb.search_engine_id
       WHERE usb.id = ?`
    )
    .get(result.lastInsertRowid);

  return res.status(201).json({ searchBox: serializeSearchBox(created) });
});

// DELETE /api/search-boxes/:id - Supprimer une boîte de recherche d'un profil
router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Identifiant invalide.' });
  }

  const existing = db.prepare('SELECT * FROM user_search_boxes WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Boîte de recherche introuvable.' });
  }

  if (!canEditTargetUser(req.user, existing.user_id)) {
    return res.status(403).json({ error: 'Ce profil est verrouillé par un administrateur.' });
  }

  db.prepare('DELETE FROM user_search_boxes WHERE id = ?').run(id);
  return res.json({ deleted: true });
});

module.exports = router;
