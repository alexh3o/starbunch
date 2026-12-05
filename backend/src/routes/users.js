const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const {
  db,
  LARGE_ICONS_DIR,
  SCREENSHOTS_DIR,
  serializeUser,
  parseBirthDate,
  parseMinAge,
  getUserAge,
  isAllowed,
  ALLOWED_THEMES,
  ALLOWED_TILE_SIZES,
  normalizeUiPreferences,
  normalizeUiLanguage,
  ensureDefaultTab
} = require('../db');
const { requireAuth, requireAdmin, canEditTargetUser } = require('../middleware/auth');
const { exportMemberSitesJson, importSitesBatch, validateCategoryName } = require('../services/siteImport');
const { saveBackgroundImageFromDataUrl, deleteMediaFile } = require('../services/media');

const router = express.Router();
const ALLOWED_SEARCH_ENGINES = ['google', 'duckduckgo', 'qwant', 'ecosia', 'bing'];
const ALLOWED_HEIGHT_MODES = ['normal', 'large', 'auto'];

router.use(requireAuth);

// PATCH /api/users/me/preferences - Préférences et changement de mot de passe de l'utilisateur courant
router.patch('/me/preferences', (req, res) => {
  const bodyKeys = Object.keys(req.body || {});
  const isSelfUiOnly = bodyKeys.length > 0 && bodyKeys.every((k) => k === 'theme' || k === 'language');

  let targetUserId = req.user.id;
  if (req.body?.user_id !== undefined && req.body?.user_id !== null) {
    const parsedTargetId = Number(req.body.user_id);
    if (parsedTargetId !== req.user.id) {
      if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Access denied.' });
      }
      if (!Number.isInteger(parsedTargetId) || parsedTargetId <= 0) {
        return res.status(400).json({ error: 'Invalid user.' });
      }
      targetUserId = parsedTargetId;
    }
  }

  if (req.user.role !== 'admin' && req.user.is_locked && !isSelfUiOnly) {
    return res.status(403).json({ error: 'This profile is locked by an administrator.' });
  }

  const currentRow = db.prepare('SELECT * FROM users WHERE id = ?').get(targetUserId);
  if (!currentRow) {
    return res.status(404).json({ error: 'User not found.' });
  }

  const updates = [];
  const params = [];

  if (req.body.theme !== undefined) {
    const theme = String(req.body.theme).trim().toLowerCase();
    if (!ALLOWED_THEMES.includes(theme)) {
      return res.status(400).json({ error: 'Invalid theme (dark or light).' });
    }
    updates.push('theme = ?');
    params.push(theme);
  }

  if (req.body.language !== undefined) {
    const language = normalizeUiLanguage(req.body.language);
    if (!language) {
      return res.status(400).json({ error: 'Invalid language code.' });
    }
    updates.push('language = ?');
    params.push(language);
  }

  if (req.body.display_name !== undefined) {
    const displayName = String(req.body.display_name).trim();
    if (displayName.length < 1 || displayName.length > 60) {
      return res.status(400).json({ error: 'Invalid display name.' });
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
      return res.status(400).json({ error: 'Invalid city name.' });
    }
    updates.push('weather_city = ?');
    params.push(city);
  }

  if (req.body.search_engine !== undefined) {
    const engine = String(req.body.search_engine).toLowerCase();
    if (!ALLOWED_SEARCH_ENGINES.includes(engine)) {
      return res.status(400).json({ error: 'Unsupported search engine.' });
    }
    updates.push('search_engine = ?');
    params.push(engine);
  }

  if (req.body.new_password) {
    const currentPassword = String(req.body.current_password || '');
    const newPassword = String(req.body.new_password || '');
    if (!bcrypt.compareSync(currentPassword, currentRow.password_hash)) {
      return res.status(400).json({ error: 'Current password is incorrect.' });
    }
    if (newPassword.length < 4) {
      return res.status(400).json({ error: 'New password must be at least 4 characters.' });
    }
    updates.push('password_hash = ?');
    params.push(bcrypt.hashSync(newPassword, 10));
  }

  if (req.body.ui_preferences !== undefined) {
    if (!req.body.ui_preferences || typeof req.body.ui_preferences !== 'object' || Array.isArray(req.body.ui_preferences)) {
      return res.status(400).json({ error: 'Invalid display options.' });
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
  const hasTileSize = req.body?.tile_size !== undefined;
  const tileSize = hasTileSize ? String(req.body.tile_size || '').trim().toLowerCase() : null;
  const hasHeightMode = req.body?.height_mode !== undefined;
  const heightMode = hasHeightMode
    ? (req.body.height_mode === null ? null : String(req.body.height_mode).trim().toLowerCase())
    : undefined;
  const hasMaxItems = req.body?.max_items !== undefined;
  const maxItems = hasMaxItems
    ? (req.body.max_items === null ? null : Number(req.body.max_items))
    : undefined;
  const requestedUserId = req.body?.user_id !== undefined && req.body?.user_id !== null
    ? Number(req.body.user_id)
    : req.user.id;

  if (requestedUserId !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Access denied.' });
  }
  if (req.user.is_locked && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'This profile is locked by an administrator.' });
  }
  if (!Number.isInteger(requestedUserId) || requestedUserId <= 0) {
    return res.status(400).json({ error: 'Invalid user.' });
  }
  if (itemType !== 'site' && itemType !== 'link' && itemType !== 'tab') {
    return res.status(400).json({ error: 'Invalid tile type.' });
  }
  if (!Number.isInteger(itemId) || itemId <= 0 || !Number.isInteger(categoryId) || categoryId <= 0) {
    return res.status(400).json({ error: 'Invalid identifier.' });
  }
  if (!hasTileSize && !hasHeightMode && !hasMaxItems) {
    return res.status(400).json({ error: 'No tile preference provided.' });
  }
  if (hasTileSize && !ALLOWED_TILE_SIZES.includes(tileSize)) {
    return res.status(400).json({ error: 'Invalid tile size.' });
  }
  if (hasHeightMode && heightMode !== null && !ALLOWED_HEIGHT_MODES.includes(heightMode)) {
    return res.status(400).json({ error: 'Invalid height mode.' });
  }
  if (hasMaxItems && maxItems !== null && (!Number.isInteger(maxItems) || maxItems < 1 || maxItems > 30)) {
    return res.status(400).json({ error: 'Number of items must be between 1 and 30.' });
  }

  const existing = db.prepare(`
    SELECT tile_size, height_mode, max_items FROM user_tile_preferences
    WHERE user_id = ? AND item_type = ? AND item_id = ? AND category_id = ?
  `).get(requestedUserId, itemType, itemId, categoryId);

  const nextTileSize = hasTileSize ? tileSize : (existing?.tile_size || 'normal');
  const nextHeightMode = hasHeightMode ? heightMode : (existing?.height_mode || null);
  const nextMaxItems = hasMaxItems ? maxItems : (existing?.max_items ?? null);

  db.prepare(`
    INSERT INTO user_tile_preferences (user_id, item_type, item_id, category_id, tile_size, height_mode, max_items)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id, item_type, item_id, category_id)
    DO UPDATE SET tile_size = excluded.tile_size, height_mode = excluded.height_mode, max_items = excluded.max_items
  `).run(requestedUserId, itemType, itemId, categoryId, nextTileSize, nextHeightMode, nextMaxItems);

  return res.json({
    ok: true,
    tile_size: nextTileSize,
    height_mode: nextHeightMode || 'normal',
    max_items: nextMaxItems
  });
});

// PUT /api/users/category-tile-size - Appliquer une taille à toutes les tuiles d'une catégorie
router.put('/category-tile-size', (req, res) => {
  const categoryId = Number(req.body?.category_id);
  const tileSize = String(req.body?.tile_size || '').trim().toLowerCase();
  const requestedUserId = req.body?.user_id !== undefined && req.body?.user_id !== null
    ? Number(req.body.user_id)
    : req.user.id;

  if (requestedUserId !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Access denied.' });
  }
  if (!Number.isInteger(requestedUserId) || requestedUserId <= 0) {
    return res.status(400).json({ error: 'Invalid user.' });
  }
  if (!Number.isInteger(categoryId) || categoryId <= 0) {
    return res.status(400).json({ error: 'Invalid category.' });
  }
  if (!ALLOWED_TILE_SIZES.includes(tileSize)) {
    return res.status(400).json({ error: 'Invalid tile size.' });
  }

  const upsertStmt = db.prepare(`
    INSERT INTO user_tile_preferences (user_id, item_type, item_id, category_id, tile_size)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(user_id, item_type, item_id, category_id)
    DO UPDATE SET tile_size = excluded.tile_size
  `);

  const linkIds = db.prepare('SELECT link_id FROM link_categories WHERE category_id = ?').all(categoryId).map((r) => r.link_id);
  const siteIds = db.prepare('SELECT site_id FROM user_sites WHERE user_id = ? AND category_id = ?').all(requestedUserId, categoryId).map((r) => r.site_id);
  const tabIds = db.prepare('SELECT tab_id FROM user_category_tabs WHERE user_id = ? AND category_id = ?').all(requestedUserId, categoryId).map((r) => r.tab_id);

  const tx = db.transaction(() => {
    for (const lid of linkIds) {
      upsertStmt.run(requestedUserId, 'link', lid, categoryId, tileSize);
    }
    for (const sid of siteIds) {
      upsertStmt.run(requestedUserId, 'site', sid, categoryId, tileSize);
    }
    for (const tid of tabIds) {
      upsertStmt.run(requestedUserId, 'tab', tid, categoryId, tileSize);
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
    return res.status(403).json({ error: 'Access denied.' });
  }
  if (req.user.is_locked && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'This profile is locked by an administrator.' });
  }
  if (!Number.isInteger(requestedUserId) || requestedUserId <= 0) {
    return res.status(400).json({ error: 'Invalid user.' });
  }
  if (!['category', 'rss', 'search_box', 'widget'].includes(cardType)) {
    return res.status(400).json({ error: 'Invalid card type.' });
  }
  if (!Number.isInteger(cardId) || cardId <= 0) {
    return res.status(400).json({ error: 'Invalid card identifier.' });
  }

  let colSpan;
  if (req.body?.col_span !== undefined) {
    colSpan = Number(req.body.col_span);
    if (!Number.isInteger(colSpan) || colSpan < 1 || colSpan > 3) {
      return res.status(400).json({ error: 'Invalid width (integer between 1 and 3).' });
    }
  }

  let tileSize;
  if (req.body?.tile_size !== undefined) {
    tileSize = req.body.tile_size === null ? null : String(req.body.tile_size).trim().toLowerCase();
    if (tileSize !== null && !ALLOWED_TILE_SIZES.includes(tileSize)) {
      return res.status(400).json({ error: 'Invalid tile size.' });
    }
  }

  let minimalMode;
  if (req.body?.minimal_mode !== undefined) {
    minimalMode = req.body.minimal_mode ? 1 : 0;
  }

  let heightMode;
  if (req.body?.height_mode !== undefined) {
    heightMode = req.body.height_mode === null ? null : String(req.body.height_mode).trim().toLowerCase();
    if (heightMode !== null && !ALLOWED_HEIGHT_MODES.includes(heightMode)) {
      return res.status(400).json({ error: 'Invalid height mode.' });
    }
  }

  const rawTabId = req.body?.tab_id !== undefined && req.body?.tab_id !== null ? Number(req.body.tab_id) : null;
  const tabId = rawTabId && Number.isInteger(rawTabId) && rawTabId > 0
    ? rawTabId
    : ensureDefaultTab(requestedUserId).id;

  const existing = db.prepare(`
    SELECT col_span, tile_size, minimal_mode, height_mode FROM user_card_preferences
    WHERE user_id = ? AND card_type = ? AND card_id = ? AND tab_id = ?
  `).get(requestedUserId, cardType, cardId, tabId);

  const nextColSpan = colSpan !== undefined ? colSpan : (existing?.col_span || 1);
  const nextTileSize = tileSize !== undefined ? tileSize : (existing?.tile_size || null);
  const nextMinimalMode = minimalMode !== undefined ? minimalMode : (existing?.minimal_mode ? 1 : 0);
  const nextHeightMode = heightMode !== undefined ? heightMode : (existing?.height_mode || null);

  db.prepare(`
    INSERT INTO user_card_preferences (user_id, card_type, card_id, tab_id, col_span, tile_size, minimal_mode, height_mode)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id, card_type, card_id, tab_id)
    DO UPDATE SET col_span = excluded.col_span, tile_size = excluded.tile_size, minimal_mode = excluded.minimal_mode, height_mode = excluded.height_mode
  `).run(requestedUserId, cardType, cardId, tabId, nextColSpan, nextTileSize, nextMinimalMode, nextHeightMode);

  return res.json({
    ok: true,
    col_span: nextColSpan,
    tile_size: nextTileSize,
    minimal_mode: Boolean(nextMinimalMode),
    height_mode: nextHeightMode || 'normal'
  });
});

// PUT /api/users/cards-reorder - Enregistrer l'ordre unifié des cartes (catégories, RSS, recherche) pour un utilisateur
router.put('/cards-reorder', (req, res) => {
  const items = req.body?.items;
  const requestedUserId = req.body?.user_id !== undefined && req.body?.user_id !== null
    ? Number(req.body.user_id)
    : req.user.id;

  if (requestedUserId !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Access denied.' });
  }
  if (req.user.is_locked && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'This profile is locked by an administrator.' });
  }
  if (!Number.isInteger(requestedUserId) || requestedUserId <= 0) {
    return res.status(400).json({ error: 'Invalid user.' });
  }
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Invalid items list.' });
  }

  for (const item of items) {
    if (
      !['category', 'rss', 'search_box', 'widget'].includes(String(item?.card_type || '')) ||
      !Number.isInteger(Number(item?.card_id)) ||
      Number(item.card_id) <= 0 ||
      !Number.isInteger(Number(item?.position)) ||
      Number(item.position) < 0
    ) {
      return res.status(400).json({ error: 'Invalid item format.' });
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

function cloneMediaFile(dir, filename) {
  if (!filename) return null;
  const ext = path.extname(filename);
  const src = path.join(dir, filename);
  if (!fs.existsSync(src)) return null;
  const nextName = `${crypto.randomBytes(16).toString('hex')}${ext}`;
  fs.copyFileSync(src, path.join(dir, nextName));
  return nextName;
}

function copyCardPreferences(userId, cardType, srcCardId, destCardId, tabId) {
  const pref = db.prepare(`
    SELECT col_span, tile_size, minimal_mode, height_mode FROM user_card_preferences
    WHERE user_id = ? AND card_type = ? AND card_id = ? AND tab_id = ?
  `).get(userId, cardType, srcCardId, tabId);
  if (!pref) return;
  db.prepare(`
    INSERT INTO user_card_preferences (user_id, card_type, card_id, tab_id, col_span, tile_size, position, minimal_mode, height_mode)
    VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?)
    ON CONFLICT(user_id, card_type, card_id, tab_id)
    DO UPDATE SET col_span = excluded.col_span, tile_size = excluded.tile_size, minimal_mode = excluded.minimal_mode, height_mode = excluded.height_mode
  `).run(userId, cardType, destCardId, tabId, pref.col_span || 1, pref.tile_size || null, pref.minimal_mode ? 1 : 0, pref.height_mode || null);
}

function moveCardPreferences(userId, cardType, cardId, sourceTabId, targetTabId) {
  const pref = db.prepare(`
    SELECT col_span, tile_size, minimal_mode, height_mode FROM user_card_preferences
    WHERE user_id = ? AND card_type = ? AND card_id = ? AND tab_id = ?
  `).get(userId, cardType, cardId, sourceTabId);
  db.prepare(`
    DELETE FROM user_card_preferences
    WHERE user_id = ? AND card_type = ? AND card_id = ? AND tab_id = ?
  `).run(userId, cardType, cardId, sourceTabId);
  if (!pref) return;
  db.prepare(`
    INSERT INTO user_card_preferences (user_id, card_type, card_id, tab_id, col_span, tile_size, position, minimal_mode, height_mode)
    VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?)
    ON CONFLICT(user_id, card_type, card_id, tab_id)
    DO UPDATE SET col_span = excluded.col_span, tile_size = excluded.tile_size, minimal_mode = excluded.minimal_mode, height_mode = excluded.height_mode, position = NULL
  `).run(userId, cardType, cardId, targetTabId, pref.col_span || 1, pref.tile_size || null, pref.minimal_mode ? 1 : 0, pref.height_mode || null);
}

// POST /api/users/cards-duplicate - Dupliquer une carte dans le même onglet
router.post('/cards-duplicate', (req, res) => {
  const cardType = String(req.body?.card_type || '').trim();
  const cardId = Number(req.body?.card_id);
  const requestedUserId = req.body?.user_id !== undefined && req.body?.user_id !== null
    ? Number(req.body.user_id)
    : req.user.id;

  if (!Number.isInteger(requestedUserId) || requestedUserId <= 0) {
    return res.status(400).json({ error: 'Invalid user.' });
  }
  if (!canEditTargetUser(req.user, requestedUserId)) {
    return res.status(403).json({ error: 'This profile is locked by an administrator.' });
  }
  if (!['category', 'rss', 'search_box', 'widget'].includes(cardType)) {
    return res.status(400).json({ error: 'Invalid card type.' });
  }
  if (!Number.isInteger(cardId) || cardId <= 0) {
    return res.status(400).json({ error: 'Invalid card identifier.' });
  }

  const targetUser = db.prepare('SELECT * FROM users WHERE id = ?').get(requestedUserId);
  if (!targetUser) {
    return res.status(404).json({ error: 'Target profile not found.' });
  }

  const rawTabId = req.body?.tab_id !== undefined && req.body?.tab_id !== null ? Number(req.body.tab_id) : null;
  const tabId = rawTabId && Number.isInteger(rawTabId) && rawTabId > 0
    ? rawTabId
    : ensureDefaultTab(requestedUserId).id;

  const tab = db.prepare('SELECT id FROM user_tabs WHERE id = ? AND user_id = ?').get(tabId, requestedUserId);
  if (!tab) {
    return res.status(404).json({ error: 'Tab not found.' });
  }

  let newCardId = null;

  try {
    db.transaction(() => {
      if (cardType === 'search_box') {
        const src = db.prepare('SELECT * FROM user_search_boxes WHERE id = ? AND user_id = ?').get(cardId, requestedUserId);
        if (!src) {
          throw Object.assign(new Error('Search box not found.'), { status: 404 });
        }
        const { max_pos } = db.prepare(
          'SELECT COALESCE(MAX(position), -1) AS max_pos FROM user_search_boxes WHERE user_id = ? AND tab_id = ?'
        ).get(requestedUserId, tabId);
        const info = db.prepare(
          'INSERT INTO user_search_boxes (user_id, search_engine_id, tab_id, position) VALUES (?, ?, ?, ?)'
        ).run(requestedUserId, src.search_engine_id, tabId, Number(max_pos) + 1);
        newCardId = Number(info.lastInsertRowid);
        copyCardPreferences(requestedUserId, 'search_box', cardId, newCardId, tabId);
      } else if (cardType === 'rss') {
        const src = db.prepare('SELECT * FROM user_rss_cards WHERE id = ? AND user_id = ?').get(cardId, requestedUserId);
        if (!src) {
          throw Object.assign(new Error('RSS card not found.'), { status: 404 });
        }
        const { max_pos } = db.prepare(
          'SELECT COALESCE(MAX(position), -1) AS max_pos FROM user_rss_cards WHERE user_id = ? AND tab_id = ?'
        ).get(requestedUserId, tabId);
        const info = db.prepare(
          'INSERT INTO user_rss_cards (user_id, site_id, tab_id, position, max_items) VALUES (?, ?, ?, ?, ?)'
        ).run(requestedUserId, src.site_id, tabId, Number(max_pos) + 1, Number(src.max_items) || 15);
        newCardId = Number(info.lastInsertRowid);
        copyCardPreferences(requestedUserId, 'rss', cardId, newCardId, tabId);
      } else if (cardType === 'widget') {
        const src = db.prepare('SELECT * FROM user_widgets WHERE id = ? AND user_id = ?').get(cardId, requestedUserId);
        if (!src) {
          throw Object.assign(new Error('Widget not found.'), { status: 404 });
        }
        const { max_pos } = db.prepare(
          'SELECT COALESCE(MAX(position), -1) AS max_pos FROM user_widgets WHERE user_id = ? AND tab_id = ?'
        ).get(requestedUserId, tabId);
        const nextTitle = src.title ? `${src.title} (copy)`.slice(0, 80) : '';
        const info = db.prepare(
          'INSERT INTO user_widgets (user_id, widget_type, title, config, tab_id, position) VALUES (?, ?, ?, ?, ?, ?)'
        ).run(requestedUserId, src.widget_type, nextTitle, src.config || '{}', tabId, Number(max_pos) + 1);
        newCardId = Number(info.lastInsertRowid);
        copyCardPreferences(requestedUserId, 'widget', cardId, newCardId, tabId);
      } else if (cardType === 'category') {
        const cat = db.prepare('SELECT * FROM categories WHERE id = ?').get(cardId);
        if (!cat) {
          throw Object.assign(new Error('Category not found.'), { status: 404 });
        }
        if (!cat.is_shared && Number(cat.user_id) !== requestedUserId) {
          throw Object.assign(new Error('You do not have permission to duplicate this card.'), { status: 403 });
        }

        const { max_pos } = db.prepare(
          'SELECT COALESCE(MAX(position), -1) AS max_pos FROM categories WHERE is_shared = 1 OR user_id = ?'
        ).get(requestedUserId);
        const nextName = `${cat.name} (copie)`.slice(0, 60);
        const info = db.prepare(`
          INSERT INTO categories (user_id, tab_id, name, icon, color, min_age, is_shared, position)
          VALUES (?, ?, ?, ?, ?, NULL, 0, ?)
        `).run(requestedUserId, tabId, nextName, cat.icon || '', cat.color || '', Number(max_pos) + 1);
        newCardId = Number(info.lastInsertRowid);

        const upsertTilePref = db.prepare(`
          INSERT INTO user_tile_preferences (user_id, item_type, item_id, category_id, tile_size)
          VALUES (?, ?, ?, ?, ?)
          ON CONFLICT(user_id, item_type, item_id, category_id)
          DO UPDATE SET tile_size = excluded.tile_size
        `);
        const getTilePref = db.prepare(`
          SELECT tile_size FROM user_tile_preferences
          WHERE user_id = ? AND item_type = ? AND item_id = ? AND category_id = ?
        `);

        const age = getUserAge(targetUser);
        if (isAllowed(age, cat.min_age)) {
          const linkRows = db.prepare(`
            SELECT l.*
            FROM link_categories lc
            JOIN links l ON l.id = lc.link_id
            WHERE lc.category_id = ?
            ORDER BY l.position ASC, l.id ASC
          `).all(cardId);

          const insertLink = db.prepare(`
            INSERT INTO links (category_id, title, url, favicon_file, position, languages, description, large_icon_file, screenshot_file)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          `);
          const insertLinkCat = db.prepare(
            'INSERT INTO link_categories (link_id, category_id, is_primary) VALUES (?, ?, 1)'
          );

          linkRows.forEach((lnk, idx) => {
            const clonedIcon = cloneMediaFile(LARGE_ICONS_DIR, lnk.large_icon_file);
            const clonedShot = cloneMediaFile(SCREENSHOTS_DIR, lnk.screenshot_file);
            const linkInfo = insertLink.run(
              newCardId,
              lnk.title,
              lnk.url,
              lnk.favicon_file,
              idx,
              lnk.languages || '[]',
              lnk.description || '',
              clonedIcon,
              clonedShot
            );
            const newLinkId = Number(linkInfo.lastInsertRowid);
            insertLinkCat.run(newLinkId, newCardId);
            const pref = getTilePref.get(requestedUserId, 'link', lnk.id, cardId);
            if (pref) {
              upsertTilePref.run(requestedUserId, 'link', newLinkId, newCardId, pref.tile_size);
            }
          });
        }

        const userSites = db.prepare(
          'SELECT site_id, position FROM user_sites WHERE user_id = ? AND category_id = ? ORDER BY position ASC'
        ).all(requestedUserId, cardId);
        const insertUserSite = db.prepare(
          'INSERT OR IGNORE INTO user_sites (user_id, site_id, category_id, position) VALUES (?, ?, ?, ?)'
        );
        for (const us of userSites) {
          insertUserSite.run(requestedUserId, us.site_id, newCardId, us.position);
          const pref = getTilePref.get(requestedUserId, 'site', us.site_id, cardId);
          if (pref) {
            upsertTilePref.run(requestedUserId, 'site', us.site_id, newCardId, pref.tile_size);
          }
        }

        const userTabs = db.prepare(
          'SELECT tab_id, position FROM user_category_tabs WHERE user_id = ? AND category_id = ? ORDER BY position ASC'
        ).all(requestedUserId, cardId);
        const insertUserTab = db.prepare(
          'INSERT OR IGNORE INTO user_category_tabs (user_id, tab_id, category_id, position) VALUES (?, ?, ?, ?)'
        );
        for (const ut of userTabs) {
          insertUserTab.run(requestedUserId, ut.tab_id, newCardId, ut.position);
          const pref = getTilePref.get(requestedUserId, 'tab', ut.tab_id, cardId);
          if (pref) {
            upsertTilePref.run(requestedUserId, 'tab', ut.tab_id, newCardId, pref.tile_size);
          }
        }

        copyCardPreferences(requestedUserId, 'category', cardId, newCardId, tabId);
      }
    })();
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message || 'Unable to duplicate card.' });
  }

  return res.status(201).json({ ok: true, id: newCardId });
});

// PUT /api/users/cards-move-tab - Déplacer une carte vers un autre onglet
router.put('/cards-move-tab', (req, res) => {
  const cardType = String(req.body?.card_type || '').trim();
  const cardId = Number(req.body?.card_id);
  const sourceTabId = Number(req.body?.source_tab_id);
  const targetTabId = Number(req.body?.target_tab_id);
  const requestedUserId = req.body?.user_id !== undefined && req.body?.user_id !== null
    ? Number(req.body.user_id)
    : req.user.id;

  if (!Number.isInteger(requestedUserId) || requestedUserId <= 0) {
    return res.status(400).json({ error: 'Invalid user.' });
  }
  if (!canEditTargetUser(req.user, requestedUserId)) {
    return res.status(403).json({ error: 'This profile is locked by an administrator.' });
  }
  if (!['category', 'rss', 'search_box', 'widget'].includes(cardType)) {
    return res.status(400).json({ error: 'Invalid card type.' });
  }
  if (!Number.isInteger(cardId) || cardId <= 0) {
    return res.status(400).json({ error: 'Invalid card identifier.' });
  }
  if (!Number.isInteger(sourceTabId) || sourceTabId <= 0 || !Number.isInteger(targetTabId) || targetTabId <= 0) {
    return res.status(400).json({ error: 'Invalid tab identifier.' });
  }
  if (sourceTabId === targetTabId) {
    return res.json({ ok: true });
  }

  const srcTab = db.prepare('SELECT id FROM user_tabs WHERE id = ? AND user_id = ?').get(sourceTabId, requestedUserId);
  const dstTab = db.prepare('SELECT id FROM user_tabs WHERE id = ? AND user_id = ?').get(targetTabId, requestedUserId);
  if (!srcTab || !dstTab) {
    return res.status(404).json({ error: 'Tab not found.' });
  }

  try {
    db.transaction(() => {
      if (cardType === 'search_box') {
        const src = db.prepare('SELECT id FROM user_search_boxes WHERE id = ? AND user_id = ?').get(cardId, requestedUserId);
        if (!src) throw Object.assign(new Error('Search box not found.'), { status: 404 });
        const { max_pos } = db.prepare(
          'SELECT COALESCE(MAX(position), -1) AS max_pos FROM user_search_boxes WHERE user_id = ? AND tab_id = ?'
        ).get(requestedUserId, targetTabId);
        db.prepare('UPDATE user_search_boxes SET tab_id = ?, position = ? WHERE id = ?')
          .run(targetTabId, Number(max_pos) + 1, cardId);
        moveCardPreferences(requestedUserId, 'search_box', cardId, sourceTabId, targetTabId);
      } else if (cardType === 'rss') {
        const src = db.prepare('SELECT id FROM user_rss_cards WHERE id = ? AND user_id = ?').get(cardId, requestedUserId);
        if (!src) throw Object.assign(new Error('RSS card not found.'), { status: 404 });
        const { max_pos } = db.prepare(
          'SELECT COALESCE(MAX(position), -1) AS max_pos FROM user_rss_cards WHERE user_id = ? AND tab_id = ?'
        ).get(requestedUserId, targetTabId);
        db.prepare('UPDATE user_rss_cards SET tab_id = ?, position = ? WHERE id = ?')
          .run(targetTabId, Number(max_pos) + 1, cardId);
        moveCardPreferences(requestedUserId, 'rss', cardId, sourceTabId, targetTabId);
      } else if (cardType === 'widget') {
        const src = db.prepare('SELECT id FROM user_widgets WHERE id = ? AND user_id = ?').get(cardId, requestedUserId);
        if (!src) throw Object.assign(new Error('Widget not found.'), { status: 404 });
        const { max_pos } = db.prepare(
          'SELECT COALESCE(MAX(position), -1) AS max_pos FROM user_widgets WHERE user_id = ? AND tab_id = ?'
        ).get(requestedUserId, targetTabId);
        db.prepare('UPDATE user_widgets SET tab_id = ?, position = ? WHERE id = ?')
          .run(targetTabId, Number(max_pos) + 1, cardId);
        moveCardPreferences(requestedUserId, 'widget', cardId, sourceTabId, targetTabId);
      } else if (cardType === 'category') {
        const cat = db.prepare('SELECT * FROM categories WHERE id = ?').get(cardId);
        if (!cat) throw Object.assign(new Error('Category not found.'), { status: 404 });
        if (cat.is_shared) {
          db.prepare('DELETE FROM user_added_categories WHERE user_id = ? AND category_id = ? AND tab_id = ?')
            .run(requestedUserId, cardId, sourceTabId);
          db.prepare('INSERT OR IGNORE INTO user_added_categories (user_id, category_id, tab_id, position) VALUES (?, ?, ?, ?)')
            .run(requestedUserId, cardId, targetTabId, cat.position || 0);
        } else {
          if (Number(cat.user_id) !== requestedUserId) {
            throw Object.assign(new Error('You do not have permission to move this card.'), { status: 403 });
          }
          db.prepare('UPDATE categories SET tab_id = ? WHERE id = ?').run(targetTabId, cardId);
        }
        moveCardPreferences(requestedUserId, 'category', cardId, sourceTabId, targetTabId);
      }
    })();
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message || 'Unable to move card.' });
  }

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
  const language = normalizeUiLanguage(req.body?.language) || req.user.language || 'en';

  if (birthDate === undefined) {
    return res.status(400).json({ error: 'Invalid birth date (YYYY-MM-DD format, in the past).' });
  }

  if (username.length < 2 || username.length > 40) {
    return res.status(400).json({ error: 'Username must be between 2 and 40 characters.' });
  }
  if (!/^[a-zA-Z0-9._-]+$/.test(username)) {
    return res.status(400).json({ error: 'Username contains invalid characters.' });
  }
  if (password.length < 4) {
    return res.status(400).json({ error: 'Password must be at least 4 characters.' });
  }

  const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
  if (existing) {
    return res.status(409).json({ error: 'This username already exists.' });
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  const info = db.prepare(`
    INSERT INTO users (username, display_name, password_hash, role, is_locked, parental_control, weather_city, birth_date, language)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(username, displayName || username, passwordHash, role, isLocked, parentalControl, weatherCity, birthDate, language);

  const created = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
  return res.status(201).json({ user: serializeUser(created) });
});

// PATCH /api/users/:id - Mise à jour d'un utilisateur par l'admin
router.patch('/:id', (req, res) => {
  const targetId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(targetId);
  if (!existing) {
    return res.status(404).json({ error: 'User not found.' });
  }

  const updates = [];
  const params = [];

  if (req.body.username !== undefined) {
    const username = String(req.body.username).trim();
    if (username.length < 2 || username.length > 40 || !/^[a-zA-Z0-9._-]+$/.test(username)) {
      return res.status(400).json({ error: 'Invalid username.' });
    }
    const conflict = db.prepare('SELECT id FROM users WHERE username = ? AND id != ?').get(username, targetId);
    if (conflict) {
      return res.status(409).json({ error: 'This username is already taken.' });
    }
    updates.push('username = ?');
    params.push(username);
  }

  if (req.body.display_name !== undefined) {
    const displayName = String(req.body.display_name).trim();
    if (displayName.length < 1 || displayName.length > 60) {
      return res.status(400).json({ error: 'Invalid display name.' });
    }
    updates.push('display_name = ?');
    params.push(displayName);
  }

  if (req.body.role !== undefined) {
    const role = req.body.role === 'admin' ? 'admin' : 'user';
    if (existing.role === 'admin' && role !== 'admin') {
      const { count } = db.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'admin' AND id != ?").get(targetId);
      if (count === 0) {
        return res.status(400).json({ error: 'Cannot remove admin role from the last administrator.' });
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
      return res.status(400).json({ error: 'Invalid birth date (YYYY-MM-DD format, in the past).' });
    }
    updates.push('birth_date = ?');
    params.push(birthDate);
  }

  if (req.body.password) {
    const password = String(req.body.password);
    if (password.length < 4) {
      return res.status(400).json({ error: 'Password must be at least 4 characters.' });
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

  if (req.body.language !== undefined) {
    const language = normalizeUiLanguage(req.body.language);
    if (language) {
      updates.push('language = ?');
      params.push(language);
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
    return res.status(400).json({ error: 'You cannot delete your own account.' });
  }

  const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(targetId);
  if (!existing) {
    return res.status(404).json({ error: 'User not found.' });
  }

  if (existing.role === 'admin') {
    const { count } = db.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'admin' AND id != ?").get(targetId);
    if (count === 0) {
      return res.status(400).json({ error: 'Cannot delete the last administrator.' });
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
    return res.status(404).json({ error: 'User not found.' });
  }

  const payload = exportMemberSitesJson(existing);
  return res.json(payload);
});

// POST /api/users/:id/import - Importer des sites et flux RSS pour un membre depuis un JSON
router.post('/:id/import', (req, res) => {
  const targetId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(targetId);
  if (!existing) {
    return res.status(404).json({ error: 'User not found.' });
  }

  const rawSites = Array.isArray(req.body?.sites) ? req.body.sites : [];
  const importLayout = Boolean(req.body?.import_layout);
  const layout = req.body?.layout && typeof req.body.layout === 'object' ? req.body.layout : null;

  if (rawSites.length === 0 && !(importLayout && layout)) {
    return res.status(400).json({
      error: 'The sites list must contain at least one entry (or a layout to import).'
    });
  }
  if (rawSites.length > 1000) {
    return res.status(400).json({
      error: 'The sites list cannot exceed 1000 entries.'
    });
  }

  const defaultMinAge = parseMinAge(req.body?.default_min_age);
  if (Number.isNaN(defaultMinAge)) {
    return res.status(400).json({ error: 'Invalid default minimum age (integer between 0 and 99).' });
  }

  const rawDefaultCategory = req.body?.default_category;
  const hasDefaultCategory =
    rawDefaultCategory !== undefined &&
    rawDefaultCategory !== null &&
    String(rawDefaultCategory).trim() !== '';
  const defaultCategory = hasDefaultCategory ? validateCategoryName(rawDefaultCategory) : null;
  if (hasDefaultCategory && !defaultCategory) {
    return res.status(400).json({ error: 'Default category must be between 1 and 60 characters.' });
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

// ---------------------------------------------------------------------------
// Images de fond tileables (15 dernières par utilisateur)
// ---------------------------------------------------------------------------

const MAX_USER_BG_IMAGES = 15;

function serializeBgImage(row) {
  return {
    id: row.id,
    filename: row.filename,
    url: `/api/media/backgrounds/${row.filename}`,
    original_name: row.original_name || '',
    created_at: row.created_at
  };
}

function resolveBgTargetUser(req, rawUserId) {
  if (rawUserId === undefined || rawUserId === null || rawUserId === '') {
    return { userId: req.user.id };
  }
  const parsedId = Number(rawUserId);
  if (parsedId === req.user.id) {
    return { userId: req.user.id };
  }
  if (req.user.role !== 'admin') {
    return { errorStatus: 403, error: 'Access denied.' };
  }
  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    return { errorStatus: 400, error: 'Invalid user.' };
  }
  return { userId: parsedId };
}

function clearRemovedBgFromPrefs(userId, removedFilenames) {
  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!userRow) return null;
  if (!removedFilenames.length) return serializeUser(userRow);

  const prefs = normalizeUiPreferences(userRow.ui_preferences);
  let changed = false;
  if (prefs.light_bg_image && removedFilenames.includes(prefs.light_bg_image)) {
    prefs.light_bg_image = null;
    changed = true;
  }
  if (prefs.dark_bg_image && removedFilenames.includes(prefs.dark_bg_image)) {
    prefs.dark_bg_image = null;
    changed = true;
  }
  if (changed) {
    db.prepare('UPDATE users SET ui_preferences = ? WHERE id = ?').run(JSON.stringify(prefs), userId);
    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    return serializeUser(updated);
  }
  return serializeUser(userRow);
}

function deleteUnreferencedBgFiles(filenames) {
  const countStmt = db.prepare('SELECT COUNT(*) AS count FROM user_bg_images WHERE filename = ?');
  for (const filename of filenames) {
    const { count } = countStmt.get(filename);
    if (count === 0) {
      deleteMediaFile('background', filename);
    }
  }
}

// GET /api/users/bg-images - Liste des 15 dernières images de fond d'un utilisateur
router.get('/bg-images', (req, res) => {
  const resolved = resolveBgTargetUser(req, req.query?.userId);
  if (resolved.error) {
    return res.status(resolved.errorStatus).json({ error: resolved.error });
  }
  const rows = db
    .prepare('SELECT * FROM user_bg_images WHERE user_id = ? ORDER BY id DESC LIMIT ?')
    .all(resolved.userId, MAX_USER_BG_IMAGES);
  return res.json({ images: rows.map(serializeBgImage) });
});

// POST /api/users/bg-images - Charge une nouvelle image de fond et conserve les 15 plus récentes
router.post('/bg-images', (req, res) => {
  const resolved = resolveBgTargetUser(req, req.body?.user_id);
  if (resolved.error) {
    return res.status(resolved.errorStatus).json({ error: resolved.error });
  }
  if (req.user.role !== 'admin' && req.user.is_locked) {
    return res.status(403).json({ error: 'This profile is locked by an administrator.' });
  }
  const targetUser = db.prepare('SELECT id FROM users WHERE id = ?').get(resolved.userId);
  if (!targetUser) {
    return res.status(404).json({ error: 'User not found.' });
  }

  const dataUrl = typeof req.body?.data_url === 'string' ? req.body.data_url : '';
  if (!dataUrl) {
    return res.status(400).json({ error: 'No image provided.' });
  }
  const originalName = String(req.body?.original_name || '').trim().slice(0, 120);

  let filename;
  try {
    filename = saveBackgroundImageFromDataUrl(dataUrl);
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message || 'Invalid image.' });
  }

  let result;
  try {
    result = db.transaction(() => {
      const insertInfo = db
        .prepare('INSERT INTO user_bg_images (user_id, filename, original_name) VALUES (?, ?, ?)')
        .run(resolved.userId, filename, originalName);

      const allRows = db
        .prepare('SELECT * FROM user_bg_images WHERE user_id = ? ORDER BY id DESC')
        .all(resolved.userId);

      const keptRows = allRows.slice(0, MAX_USER_BG_IMAGES);
      const removedRows = allRows.slice(MAX_USER_BG_IMAGES);
      const removedFilenames = removedRows.map((r) => r.filename);

      if (removedRows.length > 0) {
        const delStmt = db.prepare('DELETE FROM user_bg_images WHERE id = ?');
        for (const row of removedRows) {
          delStmt.run(row.id);
        }
      }

      const updatedUser = clearRemovedBgFromPrefs(resolved.userId, removedFilenames);
      const createdRow = keptRows.find((r) => r.id === Number(insertInfo.lastInsertRowid)) || keptRows[0];

      return {
        image: serializeBgImage(createdRow),
        images: keptRows.map(serializeBgImage),
        removedFilenames,
        user: updatedUser
      };
    })();
  } catch (err) {
    deleteMediaFile('background', filename);
    throw err;
  }

  deleteUnreferencedBgFiles(result.removedFilenames);
  return res.status(201).json({
    image: result.image,
    images: result.images,
    user: result.user
  });
});

// DELETE /api/users/bg-images/:id - Supprime une image de fond de l'historique utilisateur
router.delete('/bg-images/:id', (req, res) => {
  const imageId = Number(req.params.id);
  if (!Number.isInteger(imageId) || imageId <= 0) {
    return res.status(400).json({ error: 'Invalid image.' });
  }

  const resolved = resolveBgTargetUser(req, req.query?.userId);
  if (resolved.error) {
    return res.status(resolved.errorStatus).json({ error: resolved.error });
  }
  if (req.user.role !== 'admin' && req.user.is_locked) {
    return res.status(403).json({ error: 'This profile is locked by an administrator.' });
  }

  const existing = db
    .prepare('SELECT * FROM user_bg_images WHERE id = ? AND user_id = ?')
    .get(imageId, resolved.userId);
  if (!existing) {
    return res.status(404).json({ error: 'Image not found.' });
  }

  const result = db.transaction(() => {
    db.prepare('DELETE FROM user_bg_images WHERE id = ?').run(imageId);
    const updatedUser = clearRemovedBgFromPrefs(resolved.userId, [existing.filename]);
    const remaining = db
      .prepare('SELECT * FROM user_bg_images WHERE user_id = ? ORDER BY id DESC LIMIT ?')
      .all(resolved.userId, MAX_USER_BG_IMAGES);
    return {
      images: remaining.map(serializeBgImage),
      user: updatedUser
    };
  })();

  deleteUnreferencedBgFiles([existing.filename]);
  return res.json(result);
});

module.exports = router;