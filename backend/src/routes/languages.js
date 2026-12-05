const express = require('express');
const { db } = require('../db');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);

// GET /api/languages - Liste les étiquettes de langues configurées
router.get('/', (req, res) => {
  const languages = db
    .prepare('SELECT code, name FROM language_tags ORDER BY code ASC')
    .all();
  return res.json({ languages });
});

// POST /api/languages - Créer une étiquette de langue (admin)
router.post('/', requireAdmin, (req, res) => {
  const code = String(req.body?.code || '').trim().toLowerCase();
  const name = String(req.body?.name || '').trim();

  if (!/^[a-z]{2}$/.test(code)) {
    return res.status(400).json({ error: 'Language code must be exactly 2 letters (e.g. fr, en, de).' });
  }
  if (name.length < 1 || name.length > 50) {
    return res.status(400).json({ error: 'Language name must be between 1 and 50 characters.' });
  }

  const existing = db.prepare('SELECT code FROM language_tags WHERE code = ?').get(code);
  if (existing) {
    return res.status(409).json({ error: `Tag "${code.toUpperCase()}" already exists.` });
  }

  db.prepare('INSERT INTO language_tags (code, name) VALUES (?, ?)').run(code, name);
  return res.status(201).json({ language: { code, name } });
});

// DELETE /api/languages/:code - Supprimer une étiquette de langue (admin)
router.delete('/:code', requireAdmin, (req, res) => {
  const code = String(req.params.code || '').trim().toLowerCase();
  if (!code) {
    return res.status(400).json({ error: 'Invalid language code.' });
  }

  const result = db.prepare('DELETE FROM language_tags WHERE code = ?').run(code);
  if (result.changes === 0) {
    return res.status(404).json({ error: 'Language tag not found.' });
  }
  return res.json({ deleted: true });
});

module.exports = router;
