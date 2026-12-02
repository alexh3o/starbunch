const express = require('express');
const bcrypt = require('bcryptjs');
const { db, serializeUser } = require('../db');
const {
  SESSION_COOKIE_NAME,
  getCookieOptions,
  createSession,
  deleteSession,
  getAuthenticatedUserFromRequest,
  requireAuth
} = require('../middleware/auth');

const router = express.Router();

// GET /api/auth/status - Savoir si le setup initial est requis et si l'utilisateur est connecté
router.get('/status', (req, res) => {
  const { count } = db.prepare('SELECT COUNT(*) AS count FROM users').get();
  const needsSetup = count === 0;
  const user = needsSetup ? null : getAuthenticatedUserFromRequest(req);

  res.json({
    needsSetup,
    authenticated: Boolean(user),
    user
  });
});

// POST /api/auth/setup - Création du premier compte administrateur (uniquement si 0 utilisateur)
router.post('/setup', (req, res) => {
  const { count } = db.prepare('SELECT COUNT(*) AS count FROM users').get();
  if (count > 0) {
    return res.status(403).json({ error: 'L’application est déjà initialisée.' });
  }

  const username = String(req.body?.username || '').trim();
  const displayName = String(req.body?.display_name || username).trim();
  const password = String(req.body?.password || '');

  if (username.length < 2 || username.length > 40) {
    return res.status(400).json({ error: 'L’identifiant doit contenir entre 2 et 40 caractères.' });
  }
  if (!/^[a-zA-Z0-9._-]+$/.test(username)) {
    return res.status(400).json({ error: 'L’identifiant ne doit contenir que des lettres, chiffres, points, tirets ou underscores.' });
  }
  if (password.length < 4) {
    return res.status(400).json({ error: 'Le mot de passe doit contenir au moins 4 caractères.' });
  }

  const passwordHash = bcrypt.hashSync(password, 10);

  const info = db.prepare(`
    INSERT INTO users (username, display_name, password_hash, role, is_locked)
    VALUES (?, ?, ?, 'admin', 0)
  `).run(username, displayName || username, passwordHash);

  // Créer une catégorie partagée d'accueil pour démarrer proprement
  db.prepare(`
    INSERT INTO categories (user_id, name, icon, is_shared, position)
    VALUES (NULL, 'Famille', '🏠', 1, 0)
  `).run();

  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
  const token = createSession(userRow.id);
  res.cookie(SESSION_COOKIE_NAME, token, getCookieOptions());

  return res.status(201).json({ user: serializeUser(userRow) });
});

// POST /api/auth/login - Connexion utilisateur
router.post('/login', (req, res) => {
  const username = String(req.body?.username || '').trim();
  const password = String(req.body?.password || '');

  if (!username || !password) {
    return res.status(400).json({ error: 'Identifiant et mot de passe requis.' });
  }

  const userRow = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!userRow || !bcrypt.compareSync(password, userRow.password_hash)) {
    return res.status(401).json({ error: 'Identifiant ou mot de passe incorrect.' });
  }

  const token = createSession(userRow.id);
  res.cookie(SESSION_COOKIE_NAME, token, getCookieOptions());

  return res.json({ user: serializeUser(userRow) });
});

// POST /api/auth/logout - Déconnexion
router.post('/logout', (req, res) => {
  const token = req.cookies?.[SESSION_COOKIE_NAME];
  if (token) {
    deleteSession(token);
  }
  res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
  return res.json({ ok: true });
});

// GET /api/auth/me - Profil courant
router.get('/me', requireAuth, (req, res) => {
  return res.json({ user: req.user });
});

module.exports = router;