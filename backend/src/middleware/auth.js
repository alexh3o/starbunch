const crypto = require('crypto');
const { db, serializeUser } = require('../db');

const SESSION_COOKIE_NAME = 'startbunch_session';
const SESSION_DURATION_MS = 30 * 24 * 60 * 60 * 1000; // 30 jours

function getCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.COOKIE_SECURE === 'true',
    path: '/',
    maxAge: SESSION_DURATION_MS
  };
}

function createSession(userId) {
  // Nettoyage opportuniste des sessions expirées
  db.prepare(`DELETE FROM sessions WHERE expires_at <= datetime('now')`).run();

  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS)
    .toISOString()
    .replace('T', ' ')
    .slice(0, 19);

  db.prepare(`
    INSERT INTO sessions (token, user_id, expires_at)
    VALUES (?, ?, ?)
  `).run(token, userId, expiresAt);

  return token;
}

function deleteSession(token) {
  if (!token) return;
  db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
}

function getAuthenticatedUserFromRequest(req) {
  const token = req.cookies?.[SESSION_COOKIE_NAME];
  if (!token || typeof token !== 'string') return null;

  const row = db.prepare(`
    SELECT u.*, s.expires_at
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token = ?
  `).get(token);

  if (!row) return null;

  const expiresDate = new Date(row.expires_at.replace(' ', 'T') + 'Z');
  if (Number.isNaN(expiresDate.getTime()) || expiresDate.getTime() <= Date.now()) {
    deleteSession(token);
    return null;
  }

  return serializeUser(row);
}

function requireAuth(req, res, next) {
  const user = getAuthenticatedUserFromRequest(req);
  if (!user) {
    return res.status(401).json({ error: 'Authentification requise.' });
  }
  req.user = user;
  req.sessionToken = req.cookies[SESSION_COOKIE_NAME];
  return next();
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Accès réservé aux administrateurs.' });
  }
  return next();
}

function canEditTargetUser(reqUser, targetUserId) {
  if (!reqUser) return false;
  if (reqUser.role === 'admin') return true;
  if (reqUser.is_locked) return false;
  return Number(reqUser.id) === Number(targetUserId);
}

function canEditCategory(reqUser, categoryRow) {
  if (!reqUser || !categoryRow) return false;
  if (reqUser.role === 'admin') return true;
  if (reqUser.is_locked) return false;
  if (Boolean(categoryRow.is_shared)) return false;
  return Number(categoryRow.user_id) === Number(reqUser.id);
}

module.exports = {
  SESSION_COOKIE_NAME,
  getCookieOptions,
  createSession,
  deleteSession,
  getAuthenticatedUserFromRequest,
  requireAuth,
  requireAdmin,
  canEditTargetUser,
  canEditCategory
};