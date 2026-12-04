const express = require('express');
const bcrypt = require('bcryptjs');
const { db, serializeUser, parseBirthDate, parseMinAge, ALLOWED_THEMES, ALLOWED_TILE_SIZES, normalizeUiPreferences, ensureDefaultTab } = require('../db');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { exportMemberSitesJson, importSitesBatch, validateCategoryName } = require('../services/siteImport');

const router = express.Router();
const ALLOWED_SEARCH_ENGINES = ['google', 'duckduckgo', 'qwant', 'ecosia', 'bing'];

router.use(requireAuth);

// PATCH /api/users/me/preferences - Préférences et changement de mot de passe de l'utilisateur courant
router.patch('/me/preferences', (req, res) => {
  const bodyKeys = Object.keys(req.body || {});
  const isThemeOnly = bodyKeys.length > 0 && bodyKeys.every((k) => k === 'theme');

  let targetUserId = req.user.id;
  if (req.body?.user_id !== undefined && req.body?.user_id !== null) {
    const parsedTargetId = Number(req.body.user_id);
    if (parsedTargetId !== req.user.id) {
      if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Accès refusé.' });
      }
      if (!Number.isInteger(parsedTargetId) || parsedTargetId <= 0) {
        return res.status(400).json({ error: 'Utilisateur invalide.' });
      }
      targetUserId = parsedTargetId;
    }
  }

  if (req.user.role !== 'admin' && req.user.is_locked && !isThemeOnly) {
    return res.status(403).json({ error: 'Ce profil est verrouillé par un administrateur.' });
  }

  const currentRow = db.prepare('SELECT * FROM users WHERE id = ?').get(targetUserId);
  if (!currentRow) {
    return res.status(404).json({ error: 'Utilisateur introuvable.' });
  }

  const updates = [];
  const params = [];

  if (req.body.theme !== undefined) {
    const theme = String(req.body.theme).trim().toLowerCase();
    if (!ALLOWED_THEMES.includes(theme)) {
      return res.status(400).json({ error: 'Thème invalide (dark ou light).' });
    }
    updates.push('theme = ?');
    params.push(theme);
  }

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

  if (req.body.ui_preferences !== undefined) {
    if (!req.body.ui_preferences || typeof req.body.ui_preferences !== 'object' || Array.isArray(req.body.ui_preferences)) {
      return res.status(400).json({ error: 'Options d’affichage invalides.' });
    }
    const existingUiPrefs = normalizeUiPreferences(currentRow.ui_preferences);
    const mergedUiPrefs = normalizeUiPreferences({
      ...existingUiPrefs,
      ...req.body.ui_preferences
    });
    updates.push('ui_preferences = ?');
    params.push(JSON.stringify(mergedUiPrefs));
  }

  if (updates.length > 0) {
    params.push(targetUserId);
    db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).run(...params);
  }

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(targetUserId);
  return res.json({ user: serializeUser(updated) });
});

// PUT /api/users/tile-size - Enregistrer la taille d'affichage d'une tuile pour l'utilisateur
router.put('/tile-size', (req, res) => {
  const itemType = req.body?.item_type;
  const itemId = Number(req.body?.item_id);
  const categoryId = Number(req.body?.category_id);
  const tileSize = String(req.body?.tile_size || '').trim().toLowerCase();
  const requestedUserId = req.body?.user_id !== undefined && req.body?.user_id !== null
    ? Number(req.body.user_id)
    : req.user.id;

  if (requestedUserId !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Accès refusé.' });
  }
  if (!Number.isInteger(requestedUserId) || requestedUserId <= 0) {
    return res.status(400).json({ error: 'Utilisateur invalide.' });
  }
  if (itemType !== 'site' && itemType !== 'link') {
    return res.status(400).json({ error: 'Type de tuile invalide.' });
  }
  if (!Number.isInteger(itemId) || itemId <= 0 || !Number.isInteger(categoryId) || categoryId <= 0) {
    return res.status(400).json({ error: 'Identifiant invalide.' });
  }
  if (!ALLOWED_TILE_SIZES.includes(tileSize)) {
    return res.status(400).json({ error: 'Taille de tuile invalide.' });
  }

  db.prepare(`
    INSERT INTO user_tile_preferences (user_id, item_type, item_id, category_id, tile_size)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(user_id, item_type, item_id, category_id)
    DO UPDATE SET tile_size = excluded.tile_size
  `).run(requestedUserId, itemType, itemId, categoryId, tileSize);

  return res.json({ ok: true, tile_size: tileSize });
});

// PUT /api/users/category-tile-size - Appliquer une taille à toutes les tuiles d'une catégorie
router.put('/category-tile-size', (req, res) => {
  const categoryId = Number(req.body?.category_id);
  const tileSize = String(req.body?.tile_size || '').trim().toLowerCase();
  const requestedUserId = req.body?.user_id !== undefined && req.body?.user_id !== null
    ? Number(req.body.user_id)
    : req.user.id;

  if (requestedUserId !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Accès refusé.' });
  }
  if (!Number.isInteger(requestedUserId) || requestedUserId <= 0) {
    return res.status(400).json({ error: 'Utilisateur invalide.' });
  }
  if (!Number.isInteger(categoryId) || categoryId <= 0) {
    return res.status(400).json({ error: 'Catégorie invalide.' });
  }
  if (!ALLOWED_TILE_SIZES.includes(tileSize)) {
    return res.status(400).json({ error: 'Taille de tuile invalide.' });
  }

  const upsertStmt = db.prepare(`
    INSERT INTO user_tile_preferences (user_id, item_type, item_id, category_id, tile_size)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(user_id, item_type, item_id, category_id)
    DO UPDATE SET tile_size = excluded.tile_size
  `);

  const linkIds = db.prepare('SELECT link_id FROM link_categories WHERE category_id = ?').all(categoryId).map((r) => r.link_id);
  const siteIds = db.prepare('SELECT site_id FROM user_sites WHERE user_id = ? AND category_id = ?').all(requestedUserId, categoryId).map((r) => r.site_id);

  const tx = db.transaction(() => {
    for (const lid of linkIds) {
      upsertStmt.run(requestedUserId, 'link', lid, categoryId, tileSize);
    }
    for (const sid of siteIds) {
      upsertStmt.run(requestedUserId, 'site', sid, categoryId, tileSize);
    }
  });
  tx();

  return res.json({ ok: true, tile_size: tileSize });
});

// PUT /api/users/card-preferences - Enregistrer la largeur (1-3) et/ou la taille d'affichage d'une carte pour un utilisateur
router.put('/card-preferences', (req, res) => {
  const cardType = String(req.body?.card_type || '').trim();
  const cardId = Number(req.body?.card_id);
  const requestedUserId = req.body?.user_id !== undefined && req.body?.user_id !== null
    ? Number(req.body.user_id)
    : req.user.id;

  if (requestedUserId !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Accès refusé.' });
  }
  if (req.user.is_locked && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Ce profil est verrouillé par un administrateur.' });
  }
  if (!Number.isInteger(requestedUserId) || requestedUserId <= 0) {
    return res.status(400).json({ error: 'Utilisateur invalide.' });
  }
  if (!['category', 'rss', 'search_box', 'widget'].includes(cardType)) {
    return res.status(400).json({ error: 'Type de carte invalide.' });
  }
  if (!Number.isInteger(cardId) || cardId <= 0) {
    return res.status(400).json({ error: 'Identifiant de carte invalide.' });
  }

  let colSpan;
  if (req.body?.col_span !== undefined) {
    colSpan = Number(req.body.col_span);
    if (!Number.isInteger(colSpan) || colSpan < 1 || colSpan > 3) {
      return res.status(400).json({ error: 'Largeur invalide (entier entre 1 et 3).' });
    }
  }

  let tileSize;
  if (req.body?.tile_size !== undefined) {
    tileSize = req.body.tile_size === null ? null : String(req.body.tile_size).trim().toLowerCase();
    if (tileSize !== null && !ALLOWED_TILE_SIZES.includes(tileSize)) {
      return res.status(400).json({ error: 'Taille de tuile invalide.' });
    }
  }

  let minimalMode;
  if (req.body?.minimal_mode !== undefined) {
    minimalMode = req.body.minimal_mode ? 1 : 0;
  }

  const rawTabId = req.body?.tab_id !== undefined && req.body?.tab_id !== null ? Number(req.body.tab_id) : null;
  const tabId = rawTabId && Number.isInteger(rawTabId) && rawTabId > 0
    ? rawTabId
    : ensureDefaultTab(requestedUserId).id;

  const existing = db.prepare(`
    SELECT col_span, tile_size, minimal_mode FROM user_card_preferences
    WHERE user_id = ? AND card_type = ? AND card_id = ? AND tab_id = ?
  `).get(requestedUserId, cardType, cardId, tabId);

  const nextColSpan = colSpan !== undefined ? colSpan : (existing?.col_span || 1);
  const nextTileSize = tileSize !== undefined ? tileSize : (existing?.tile_size || null);
  const nextMinimalMode = minimalMode !== undefined ? minimalMode : (existing?.minimal_mode ? 1 : 0);

  db.prepare(`
    INSERT INTO user_card_preferences (user_id, card_type, card_id, tab_id, col_span, tile_size, minimal_mode)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id, card_type, card_id, tab_id)
    DO UPDATE SET col_span = excluded.col_span, tile_size = excluded.tile_size, minimal_mode = excluded.minimal_mode
  `).run(requestedUserId, cardType, cardId, tabId, nextColSpan, nextTileSize, nextMinimalMode);

  return res.json({ ok: true, col_span: nextColSpan, tile_size: nextTileSize, minimal_mode: Boolean(nextMinimalMode) });
});

// PUT /api/users/cards-reorder - Enregistrer l'ordre unifié des cartes (catégories, RSS, recherche) pour un utilisateur
router.put('/cards-reorder', (req, res) => {
  const items = req.body?.items;
  const requestedUserId = req.body?.user_id !== undefined && req.body?.user_id !== null
    ? Number(req.body.user_id)
    : req.user.id;

  if (requestedUserId !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Accès refusé.' });
  }
  if (req.user.is_locked && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Ce profil est verrouillé par un administrateur.' });
  }
  if (!Number.isInteger(requestedUserId) || requestedUserId <= 0) {
    return res.status(400).json({ error: 'Utilisateur invalide.' });
  }
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Liste items invalide.' });
  }

  for (const item of items) {
    if (
      !['category', 'rss', 'search_box', 'widget'].includes(String(item?.card_type || '')) ||
      !Number.isInteger(Number(item?.card_id)) ||
      Number(item.card_id) <= 0 ||
      !Number.isInteger(Number(item?.position)) ||
      Number(item.position) < 0
    ) {
      return res.status(400).json({ error: 'Format d’élément invalide.' });
    }
  }

  const rawTabId = req.body?.tab_id !== undefined && req.body?.tab_id !== null ? Number(req.body.tab_id) : null;
  const tabId = rawTabId && Number.isInteger(rawTabId) && rawTabId > 0
    ? rawTabId
    : ensureDefaultTab(requestedUserId).id;

  const upsertStmt = db.prepare(`
    INSERT INTO user_card_preferences (user_id, card_type, card_id, tab_id, col_span, tile_size, position)
    VALUES (?, ?, ?, ?, 1, NULL, ?)
    ON CONFLICT(user_id, card_type, card_id, tab_id)
    DO UPDATE SET position = excluded.position
  `);

  const tx = db.transaction((list) => {
    for (const item of list) {
      upsertStmt.run(requestedUserId, item.card_type, Number(item.card_id), tabId, Number(item.position));
    }
  });
  tx(items);

  return res.json({ ok: true });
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
  const parentalControl = role === 'admin' ? 0 : (req.body?.parental_control ? 1 : 0);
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
    INSERT INTO users (username, display_name, password_hash, role, is_locked, parental_control, weather_city, birth_date)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(username, displayName || username, passwordHash, role, isLocked, parentalControl, weatherCity, birthDate);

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

  if (req.body.parental_control !== undefined) {
    const nextRole = req.body.role !== undefined ? (req.body.role === 'admin' ? 'admin' : 'user') : existing.role;
    updates.push('parental_control = ?');
    params.push(nextRole === 'admin' ? 0 : (req.body.parental_control ? 1 : 0));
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

  if (req.body.theme !== undefined) {
    const theme = String(req.body.theme).trim().toLowerCase();
    if (ALLOWED_THEMES.includes(theme)) {
      updates.push('theme = ?');
      params.push(theme);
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

// GET /api/users/:id/export - Exporter les sites, flux RSS et liens d'un membre en JSON
router.get('/:id/export', (req, res) => {
  const targetId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(targetId);
  if (!existing) {
    return res.status(404).json({ error: 'Utilisateur introuvable.' });
  }

  const payload = exportMemberSitesJson(existing);
  return res.json(payload);
});

// POST /api/users/:id/import - Importer des sites et flux RSS pour un membre depuis un JSON
router.post('/:id/import', (req, res) => {
  const targetId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(targetId);
  if (!existing) {
    return res.status(404).json({ error: 'Utilisateur introuvable.' });
  }

  const rawSites = Array.isArray(req.body?.sites) ? req.body.sites : [];
  const importLayout = Boolean(req.body?.import_layout);
  const layout = req.body?.layout && typeof req.body.layout === 'object' ? req.body.layout : null;

  if (rawSites.length === 0 && !(importLayout && layout)) {
    return res.status(400).json({
      error: 'La liste de sites doit contenir au moins une entrée (ou une mise en page à importer).'
    });
  }
  if (rawSites.length > 1000) {
    return res.status(400).json({
      error: 'La liste de sites ne peut pas dépasser 1000 entrées.'
    });
  }

  const defaultMinAge = parseMinAge(req.body?.default_min_age);
  if (Number.isNaN(defaultMinAge)) {
    return res.status(400).json({ error: 'Âge minimum par défaut invalide (entier entre 0 et 99).' });
  }

  const rawDefaultCategory = req.body?.default_category;
  const hasDefaultCategory =
    rawDefaultCategory !== undefined &&
    rawDefaultCategory !== null &&
    String(rawDefaultCategory).trim() !== '';
  const defaultCategory = hasDefaultCategory ? validateCategoryName(rawDefaultCategory) : null;
  if (hasDefaultCategory && !defaultCategory) {
    return res.status(400).json({ error: 'La catégorie par défaut doit contenir entre 1 et 60 caractères.' });
  }

  const duplicateMode = req.body?.duplicate_mode === 'skip' ? 'skip' : 'merge';

  const result = importSitesBatch({
    rawSites,
    defaultCategory,
    defaultMinAge,
    defaultIsShared: false,
    duplicateMode,
    targetUserId: targetId,
    activateForUser: true,
    layout,
    importLayout
  });

  if (result.error) {
    return res.status(400).json({ error: result.error, errors: result.errors });
  }

  return res.status(201).json({
    created_count: result.createdCount,
    updated_count: result.updatedCount,
    skipped_count: result.skippedCount,
    layout_imported: Boolean(importLayout && layout),
    error_count: result.errors.length,
    errors: result.errors
  });
});

module.exports = router;