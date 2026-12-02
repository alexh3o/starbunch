const express = require('express');
const bcrypt = require('bcryptjs');
const { db, serializeUser, parseBirthDate } = require('../db');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();
const ALLOWED_SEARCH_ENGINES = ['google', 'duckduckgo', 'qwant', 'ecosia', 'bing'];

router.use(requireAuth);

// PATCH /api/users/me/preferences - Préférences et changement de mot de passe de l'utilisateur courant
router.patch('/me/preferences', (req, res) => {
  if (req.user.role !== 'admin' && req.user.is_locked) {
    return res.status(403).json({ error: 'Ce profil est verrouillé par un administrateur.' });
  }

  const currentRow = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!currentRow) {
    return res.status(404).json({ error: 'Utilisateur introuvable.' });
  }

  const updates = [];
  const params = [];

  if (req.body.display_name !== undefined) {
    const displayName = String(req.body.display_name).trim();
    if (displayName.length < 1 || displayName.length > 60) {
      return res.status(400).json({ error: 'Nom affiché invalide.' });
    }
    updates.push('display_name = ?');
    params.push(displayName);
  }

  const boolFields = [
    'widgets_enabled',
    'weather_enabled',
    'clock_enabled',
    'search_enabled'
  ];
  for (const field of boolFields) {
    if (req.body[field] !== undefined) {
      updates.push(`${field} = ?`);
      params.push(req.body[field] ? 1 : 0);
    }
  }

  if (req.body.weather_city !== undefined) {
    const city = String(req.body.weather_city).trim();
    if (city.length < 1 || city.length > 80) {
      return res.status(400).json({ error: 'Nom de ville invalide.' });
    }
    updates.push('weather_city = ?');
    params.push(city);
  }

  if (req.body.search_engine !== undefined) {
    const engine = String(req.body.search_engine).toLowerCase();
    if (!ALLOWED_SEARCH_ENGINES.includes(engine)) {
      return res.status(400).json({ error: 'Moteur de recherche non supporté.' });
    }
    updates.push('search_engine = ?');
    params.push(engine);
  }

  if (req.body.new_password) {
    const currentPassword = String(req.body.current_password || '');
    const newPassword = String(req.body.new_password || '');
    if (!bcrypt.compareSync(currentPassword, currentRow.password_hash)) {
      return res.status(400).json({ error: 'Mot de passe actuel incorrect.' });
    }
    if (newPassword.length < 4) {
      return res.status(400).json({ error: 'Le nouveau mot de passe doit contenir au moins 4 caractères.' });
    }
    updates.push('password_hash = ?');
    params.push(bcrypt.hashSync(newPassword, 10));
  }

  if (updates.length > 0) {
    params.push(req.user.id);
    db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).run(...params);
  }

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  return res.json({ user: serializeUser(updated) });
});

// Toutes les routes ci-dessous sont réservées aux administrateurs
router.use(requireAdmin);

// GET /api/users - Liste de tous les profils
router.get('/', (req, res) => {
  const rows = db.prepare('SELECT * FROM users ORDER BY role ASC, display_name ASC').all();
  return res.json({ users: rows.map(serializeUser) });
});

// POST /api/users - Création d'un nouvel utilisateur
router.post('/', (req, res) => {
  const username = String(req.body?.username || '').trim();
  const displayName = String(req.body?.display_name || username).trim();
  const password = String(req.body?.password || '');
  const role = req.body?.role === 'admin' ? 'admin' : 'user';
  const isLocked = req.body?.is_locked ? 1 : 0;
  const weatherCity = String(req.body?.weather_city || 'Paris').trim() || 'Paris';
  const birthDate = parseBirthDate(req.body?.birth_date);

  if (birthDate === undefined) {
    return res.status(400).json({ error: 'Date de naissance invalide (format AAAA-MM-JJ, dans le passé).' });
  }

  if (username.length < 2 || username.length > 40) {
    return res.status(400).json({ error: 'L’identifiant doit contenir entre 2 et 40 caractères.' });
  }
  if (!/^[a-zA-Z0-9._-]+$/.test(username)) {
    return res.status(400).json({ error: 'L’identifiant contient des caractères non autorisés.' });
  }
  if (password.length < 4) {
    return res.status(400).json({ error: 'Le mot de passe doit contenir au moins 4 caractères.' });
  }

  const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
  if (existing) {
    return res.status(409).json({ error: 'Cet identifiant existe déjà.' });
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  const info = db.prepare(`
    INSERT INTO users (username, display_name, password_hash, role, is_locked, weather_city, birth_date)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(username, displayName || username, passwordHash, role, isLocked, weatherCity, birthDate);

  const created = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
  return res.status(201).json({ user: serializeUser(created) });
});

// PATCH /api/users/:id - Mise à jour d'un utilisateur par l'admin
router.patch('/:id', (req, res) => {
  const targetId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(targetId);
  if (!existing) {
    return res.status(404).json({ error: 'Utilisateur introuvable.' });
  }

  const updates = [];
  const params = [];

  if (req.body.username !== undefined) {
    const username = String(req.body.username).trim();
    if (username.length < 2 || username.length > 40 || !/^[a-zA-Z0-9._-]+$/.test(username)) {
      return res.status(400).json({ error: 'Identifiant invalide.' });
    }
    const conflict = db.prepare('SELECT id FROM users WHERE username = ? AND id != ?').get(username, targetId);
    if (conflict) {
      return res.status(409).json({ error: 'Cet identifiant est déjà utilisé.' });
    }
    updates.push('username = ?');
    params.push(username);
  }

  if (req.body.display_name !== undefined) {
    const displayName = String(req.body.display_name).trim();
    if (displayName.length < 1 || displayName.length > 60) {
      return res.status(400).json({ error: 'Nom affiché invalide.' });
    }
    updates.push('display_name = ?');
    params.push(displayName);
  }

  if (req.body.role !== undefined) {
    const role = req.body.role === 'admin' ? 'admin' : 'user';
    if (existing.role === 'admin' && role !== 'admin') {
      const { count } = db.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'admin' AND id != ?").get(targetId);
      if (count === 0) {
        return res.status(400).json({ error: 'Impossible de retirer le rôle admin au dernier administrateur.' });
      }
    }
    updates.push('role = ?');
    params.push(role);
  }

  if (req.body.is_locked !== undefined) {
    updates.push('is_locked = ?');
    params.push(req.body.is_locked ? 1 : 0);
  }

  if (req.body.birth_date !== undefined) {
    const birthDate = parseBirthDate(req.body.birth_date);
    if (birthDate === undefined) {
      return res.status(400).json({ error: 'Date de naissance invalide (format AAAA-MM-JJ, dans le passé).' });
    }
    updates.push('birth_date = ?');
    params.push(birthDate);
  }

  if (req.body.password) {
    const password = String(req.body.password);
    if (password.length < 4) {
      return res.status(400).json({ error: 'Le mot de passe doit contenir au moins 4 caractères.' });
    }
    updates.push('password_hash = ?');
    params.push(bcrypt.hashSync(password, 10));
  }

  const boolFields = [
    'widgets_enabled',
    'weather_enabled',
    'clock_enabled',
    'search_enabled'
  ];
  for (const field of boolFields) {
    if (req.body[field] !== undefined) {
      updates.push(`${field} = ?`);
      params.push(req.body[field] ? 1 : 0);
    }
  }

  if (req.body.weather_city !== undefined) {
    const city = String(req.body.weather_city).trim();
    if (city.length >= 1 && city.length <= 80) {
      updates.push('weather_city = ?');
      params.push(city);
    }
  }

  if (req.body.search_engine !== undefined) {
    const engine = String(req.body.search_engine).toLowerCase();
    if (ALLOWED_SEARCH_ENGINES.includes(engine)) {
      updates.push('search_engine = ?');
      params.push(engine);
    }
  }

  if (updates.length > 0) {
    params.push(targetId);
    db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).run(...params);
  }

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(targetId);
  return res.json({ user: serializeUser(updated) });
});

// DELETE /api/users/:id - Suppression d'un utilisateur
router.delete('/:id', (req, res) => {
  const targetId = Number(req.params.id);
  if (targetId === req.user.id) {
    return res.status(400).json({ error: 'Vous ne pouvez pas supprimer votre propre compte.' });
  }

  const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(targetId);
  if (!existing) {
    return res.status(404).json({ error: 'Utilisateur introuvable.' });
  }

  if (existing.role === 'admin') {
    const { count } = db.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'admin' AND id != ?").get(targetId);
    if (count === 0) {
      return res.status(400).json({ error: 'Impossible de supprimer le dernier administrateur.' });
    }
  }

  db.prepare('DELETE FROM users WHERE id = ?').run(targetId);
  return res.json({ ok: true });
});

module.exports = router;