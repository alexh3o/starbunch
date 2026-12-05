const express = require('express');
const { db, getUserAge, isAllowed, ensureDefaultTab } = require('../db');
const { requireAuth, canEditTargetUser } = require('../middleware/auth');
const { fetchRssFeed } = require('../services/rss');

const router = express.Router();

router.use(requireAuth);

function getSiteEffectiveMinAge(siteRow) {
  if (siteRow.min_age !== null && siteRow.min_age !== undefined) {
    return siteRow.min_age;
  }
  const primaryCat = db
    .prepare(
      `SELECT c.min_age
       FROM site_categories sc
       JOIN categories c ON c.id = sc.category_id
       WHERE sc.site_id = ?
       ORDER BY sc.is_primary DESC, c.position ASC, c.id ASC
       LIMIT 1`
    )
    .get(siteRow.site_id || siteRow.id);
  return primaryCat ? primaryCat.min_age : null;
}

function serializeRssCard(row) {
  return {
    id: row.id,
    user_id: row.user_id,
    site_id: row.site_id,
    position: row.position,
    max_items: Number(row.max_items) || 15,
    col_span: Number(row.col_span) || 1,
    height_mode: row.height_mode || 'normal',
    card_position: row.card_position ?? null,
    name: row.name,
    url: row.url || null,
    lan_url: row.lan_url || null,
    min_age: row.min_age === undefined ? null : row.min_age,
    favicon_url: row.favicon_file ? `/api/favicons/${row.favicon_file}` : null,
    is_shared: row.is_shared === undefined ? true : Boolean(row.is_shared),
    created_at: row.created_at
  };
}

// GET /api/rss-cards?userId=X - Liste les cartes RSS d'un profil (filtrées par âge et partage)
router.get('/', (req, res) => {
  let targetUserId = req.user.id;
  if (req.query.userId !== undefined && req.user.role === 'admin') {
    const parsedId = Number(req.query.userId);
    if (!Number.isInteger(parsedId) || parsedId <= 0) {
      return res.status(400).json({ error: 'Invalid userId parameter.' });
    }
    targetUserId = parsedId;
  }

  const targetUser = db.prepare('SELECT * FROM users WHERE id = ?').get(targetUserId);
  if (!targetUser) {
    return res.status(404).json({ error: 'Target profile not found.' });
  }

  const rawTabId = req.query.tabId !== undefined ? Number(req.query.tabId) : null;
  const tabId = rawTabId && Number.isInteger(rawTabId) && rawTabId > 0
    ? rawTabId
    : ensureDefaultTab(targetUserId).id;

  const age = getUserAge(targetUser);
  const rows = db
    .prepare(
      `SELECT urc.id, urc.user_id, urc.site_id, urc.position, urc.max_items, urc.created_at,
              COALESCE(ucp.col_span, 1) AS col_span,
              COALESCE(ucp.height_mode, 'normal') AS height_mode,
              ucp.position AS card_position,
              s.name, s.url, s.lan_url, s.min_age, s.favicon_file, s.is_shared, s.owner_user_id, s.is_rss
       FROM user_rss_cards urc
       JOIN sites s ON s.id = urc.site_id
       LEFT JOIN user_card_preferences ucp
         ON ucp.user_id = urc.user_id AND ucp.card_type = 'rss' AND ucp.card_id = urc.id AND ucp.tab_id = urc.tab_id AND ucp.tab_id = ?
       WHERE urc.user_id = ? AND urc.tab_id = ? AND s.is_rss = 1
         AND (s.is_shared = 1 OR s.owner_user_id = ?)
       ORDER BY urc.position ASC, urc.id ASC`
    )
    .all(tabId, targetUserId, tabId, targetUserId);

  const visible = rows.filter((r) => isAllowed(age, getSiteEffectiveMinAge(r)));
  return res.json({ rssCards: visible.map(serializeRssCard) });
});

// POST /api/rss-cards - Ajouter une carte RSS sur la page d'un profil
router.post('/', (req, res) => {
  const siteId = Number(req.body?.site_id);
  const targetUserId =
    req.user.role === 'admin' && req.body?.user_id !== undefined && req.body?.user_id !== null
      ? Number(req.body.user_id)
      : req.user.id;

  if (!Number.isInteger(siteId) || siteId <= 0) {
    return res.status(400).json({ error: 'Invalid RSS feed.' });
  }
  if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
    return res.status(400).json({ error: 'Invalid target profile.' });
  }
  if (!canEditTargetUser(req.user, targetUserId)) {
    return res.status(403).json({ error: 'This profile is locked by an administrator.' });
  }

  const targetUser = db.prepare('SELECT * FROM users WHERE id = ?').get(targetUserId);
  if (!targetUser) {
    return res.status(404).json({ error: 'Target profile not found.' });
  }

  const site = db.prepare('SELECT * FROM sites WHERE id = ? AND is_rss = 1').get(siteId);
  if (!site) {
    return res.status(404).json({ error: 'RSS feed not found.' });
  }

  if (!site.is_shared && Number(site.owner_user_id) !== targetUserId) {
    return res.status(403).json({ error: 'This RSS feed is private.' });
  }

  const age = getUserAge(targetUser);
  if (!isAllowed(age, getSiteEffectiveMinAge(site))) {
    return res.status(403).json({ error: 'This RSS feed is not allowed for this profile.' });
  }

  const rawTabId = req.body?.tab_id !== undefined && req.body?.tab_id !== null ? Number(req.body.tab_id) : null;
  const tabId = rawTabId && Number.isInteger(rawTabId) && rawTabId > 0
    ? rawTabId
    : ensureDefaultTab(targetUserId).id;

  const maxPos = db
    .prepare('SELECT COALESCE(MAX(position), -1) AS max_pos FROM user_rss_cards WHERE user_id = ? AND tab_id = ?')
    .get(targetUserId, tabId).max_pos;

  const result = db
    .prepare('INSERT INTO user_rss_cards (user_id, site_id, tab_id, position) VALUES (?, ?, ?, ?)')
    .run(targetUserId, siteId, tabId, maxPos + 1);

  const created = db
    .prepare(
      `SELECT urc.id, urc.user_id, urc.site_id, urc.position, urc.max_items, urc.created_at,
              1 AS col_span,
              'normal' AS height_mode,
              s.name, s.url, s.min_age, s.favicon_file, s.is_shared
       FROM user_rss_cards urc
       JOIN sites s ON s.id = urc.site_id
       WHERE urc.id = ?`
    )
    .get(result.lastInsertRowid);

  return res.status(201).json({ rssCard: serializeRssCard(created) });
});

// PATCH /api/rss-cards/:id - Mettre à jour les paramètres d'une carte RSS (ex: max_items)
router.patch('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid ID.' });
  }

  const existing = db.prepare('SELECT * FROM user_rss_cards WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'RSS card not found.' });
  }

  if (!canEditTargetUser(req.user, existing.user_id)) {
    return res.status(403).json({ error: 'This profile is locked by an administrator.' });
  }

  if (req.body?.max_items !== undefined) {
    const maxItems = Number(req.body.max_items);
    if (!Number.isInteger(maxItems) || maxItems < 1 || maxItems > 30) {
      return res.status(400).json({ error: 'Number of items must be between 1 and 30.' });
    }
    db.prepare('UPDATE user_rss_cards SET max_items = ? WHERE id = ?').run(maxItems, id);
  }

  const updated = db
    .prepare(
      `SELECT urc.id, urc.user_id, urc.site_id, urc.position, urc.max_items, urc.created_at,
              COALESCE(ucp.col_span, 1) AS col_span,
              COALESCE(ucp.height_mode, 'normal') AS height_mode,
              ucp.position AS card_position,
              s.name, s.url, s.min_age, s.favicon_file, s.is_shared
       FROM user_rss_cards urc
       JOIN sites s ON s.id = urc.site_id
       LEFT JOIN user_card_preferences ucp
         ON ucp.user_id = urc.user_id AND ucp.card_type = 'rss' AND ucp.card_id = urc.id AND ucp.tab_id = urc.tab_id
       WHERE urc.id = ?`
    )
    .get(id);

  return res.json({ rssCard: serializeRssCard(updated) });
});

// DELETE /api/rss-cards/:id - Supprimer une carte RSS d'un profil
router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid ID.' });
  }

  const existing = db.prepare('SELECT * FROM user_rss_cards WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'RSS card not found.' });
  }

  if (!canEditTargetUser(req.user, existing.user_id)) {
    return res.status(403).json({ error: 'This profile is locked by an administrator.' });
  }

  db.prepare('DELETE FROM user_rss_cards WHERE id = ?').run(id);
  return res.json({ deleted: true });
});

// GET /api/rss-cards/site/:siteId/items - Récupérer les articles d'un flux RSS du catalogue (pour tuile dans une catégorie)
router.get('/site/:siteId/items', async (req, res) => {
  const siteId = Number(req.params.siteId);
  if (!Number.isInteger(siteId) || siteId <= 0) {
    return res.status(400).json({ error: 'Invalid RSS feed ID.' });
  }

  let targetUserId = req.user.id;
  if (req.query.userId !== undefined && req.user.role === 'admin') {
    const parsedId = Number(req.query.userId);
    if (!Number.isInteger(parsedId) || parsedId <= 0) {
      return res.status(400).json({ error: 'Invalid userId parameter.' });
    }
    targetUserId = parsedId;
  }

  const targetUser = db.prepare('SELECT * FROM users WHERE id = ?').get(targetUserId);
  if (!targetUser) {
    return res.status(404).json({ error: 'Target profile not found.' });
  }

  const site = db.prepare('SELECT * FROM sites WHERE id = ? AND is_rss = 1').get(siteId);
  if (!site) {
    return res.status(404).json({ error: 'RSS feed not found.' });
  }

  if (!site.is_shared && Number(site.owner_user_id) !== Number(targetUserId)) {
    return res.status(403).json({ error: 'This RSS feed is private.' });
  }

  const age = getUserAge(targetUser);
  if (!isAllowed(age, getSiteEffectiveMinAge(site))) {
    return res.status(403).json({ error: 'This RSS feed is not allowed for this profile.' });
  }

  const rawMax = Number(req.query.maxItems);
  const maxItems = Number.isInteger(rawMax) && rawMax >= 1 && rawMax <= 30 ? rawMax : 5;

  try {
    const forceRefresh = req.query.refresh === '1';
    const feed = await fetchRssFeed(site.url || site.lan_url, { forceRefresh, maxItems });
    return res.json(feed);
  } catch (err) {
    return res.status(502).json({ error: err.message || 'Unable to load RSS feed.' });
  }
});

// GET /api/rss-cards/:id/items - Récupérer les articles d'une carte RSS
router.get('/:id/items', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid ID.' });
  }

  const row = db
    .prepare(
      `SELECT urc.id, urc.user_id, urc.site_id, urc.max_items,
              s.name, s.url, s.lan_url, s.min_age, s.is_shared, s.owner_user_id, s.is_rss
       FROM user_rss_cards urc
       JOIN sites s ON s.id = urc.site_id
       WHERE urc.id = ? AND s.is_rss = 1`
    )
    .get(id);

  if (!row) {
    return res.status(404).json({ error: 'RSS card not found.' });
  }

  if (req.user.role !== 'admin' && Number(row.user_id) !== Number(req.user.id)) {
    return res.status(403).json({ error: 'Access denied.' });
  }

  if (!row.is_shared && Number(row.owner_user_id) !== Number(row.user_id)) {
    return res.status(403).json({ error: 'This RSS feed is private.' });
  }

  const ownerUser = db.prepare('SELECT * FROM users WHERE id = ?').get(row.user_id);
  const age = getUserAge(ownerUser);
  if (!isAllowed(age, getSiteEffectiveMinAge(row))) {
    return res.status(403).json({ error: 'This RSS feed is not allowed for this profile.' });
  }

  try {
    const forceRefresh = req.query.refresh === '1';
    const feed = await fetchRssFeed(row.url || row.lan_url, {
      forceRefresh,
      maxItems: Number(row.max_items) || 15
    });
    return res.json(feed);
  } catch (err) {
    return res.status(502).json({ error: err.message || 'Unable to load RSS feed.' });
  }
});

module.exports = router;
