const express = require('express');
const { db, serializeCategory, serializeLink, serializeSite, getUserAge, isAllowed, parseMinAge, parseColor, ensureDefaultTab } = require('../db');
const { requireAuth, requireAdmin, canEditTargetUser, canEditCategory } = require('../middleware/auth');
const { deleteMediaFile } = require('../services/media');

const router = express.Router();

router.use(requireAuth);

// GET /api/categories?userId=X - Liste les catégories (partagées + personnelles du profil) avec leurs liens
router.get('/', (req, res) => {
  let targetUserId = req.user.id;

  if (req.query.userId !== undefined && req.user.role === 'admin') {
    const parsedId = Number(req.query.userId);
    if (!Number.isInteger(parsedId) || parsedId <= 0) {
      return res.status(400).json({ error: 'Invalid userId parameter.' });
    }
    const targetExists = db.prepare('SELECT id FROM users WHERE id = ?').get(parsedId);
    if (!targetExists) {
      return res.status(404).json({ error: 'Target profile not found.' });
    }
    targetUserId = parsedId;
  }

  const rawTabId = req.query.tabId !== undefined ? Number(req.query.tabId) : null;
  const tabId = rawTabId && Number.isInteger(rawTabId) && rawTabId > 0
    ? rawTabId
    : ensureDefaultTab(targetUserId).id;

  const categoryRows = db.prepare(`
    SELECT c.*
    FROM categories c
    LEFT JOIN user_added_categories uac ON uac.category_id = c.id AND uac.user_id = ? AND uac.tab_id = ?
    WHERE (c.user_id = ? AND c.tab_id = ?) OR (c.is_shared = 1 AND uac.user_id IS NOT NULL)
    ORDER BY c.position ASC, c.id ASC
  `).all(targetUserId, tabId, targetUserId, tabId);

  if (categoryRows.length === 0) {
    return res.json({ categories: [], targetUserId });
  }

  const categoryIds = categoryRows.map((c) => c.id);
  const placeholders = categoryIds.map(() => '?').join(',');

  // Préférences de taille, hauteur et nombre d'articles des tuiles pour l'utilisateur cible
  const tilePrefRows = db.prepare(`
    SELECT item_type, item_id, category_id, tile_size, height_mode, max_items
    FROM user_tile_preferences
    WHERE user_id = ?
  `).all(targetUserId);
  const tileSizeMap = new Map();
  const tileHeightMap = new Map();
  const tileMaxItemsMap = new Map();
  for (const pref of tilePrefRows) {
    const key = `${pref.item_type}:${pref.category_id}:${pref.item_id}`;
    tileSizeMap.set(key, pref.tile_size);
    if (pref.height_mode) tileHeightMap.set(key, pref.height_mode);
    if (pref.max_items !== null && pref.max_items !== undefined) tileMaxItemsMap.set(key, Number(pref.max_items));
  }

  // Liens via link_categories
  const linkRows = db.prepare(`
    SELECT l.*, lc.category_id AS join_category_id
    FROM link_categories lc
    JOIN links l ON l.id = lc.link_id
    WHERE lc.category_id IN (${placeholders})
    ORDER BY l.position ASC, l.id ASC
  `).all(...categoryIds);

  const uniqueLinkIds = [...new Set(linkRows.map((r) => r.id))];
  const linkCategoriesMap = new Map();
  if (uniqueLinkIds.length > 0) {
    const lPlaceholders = uniqueLinkIds.map(() => '?').join(',');
    const lcRows = db.prepare(`
      SELECT lc.link_id, lc.category_id, lc.is_primary, c.name, c.icon, c.color
      FROM link_categories lc
      JOIN categories c ON c.id = lc.category_id
      WHERE lc.link_id IN (${lPlaceholders})
      ORDER BY lc.is_primary DESC, c.position ASC, c.id ASC
    `).all(...uniqueLinkIds);
    for (const r of lcRows) {
      if (!linkCategoriesMap.has(r.link_id)) {
        linkCategoriesMap.set(r.link_id, { categories: [], primaryCategoryId: null });
      }
      const entry = linkCategoriesMap.get(r.link_id);
      entry.categories.push({
        id: r.category_id,
        name: r.name,
        icon: r.icon || '',
        color: r.color || '',
        is_primary: Boolean(r.is_primary)
      });
      if (r.is_primary) entry.primaryCategoryId = r.category_id;
    }
  }

  const linksByCategory = new Map();
  for (const row of linkRows) {
    const catId = row.join_category_id;
    if (!linksByCategory.has(catId)) {
      linksByCategory.set(catId, []);
    }
    const meta = linkCategoriesMap.get(row.id) || { categories: [], primaryCategoryId: null };
    linksByCategory.get(catId).push(
      serializeLink(row, {
        categories: meta.categories,
        primaryCategoryId: meta.primaryCategoryId,
        tileSize: tileSizeMap.get(`link:${catId}:${row.id}`) || 'normal'
      })
    );
  }

  const targetUser = db.prepare('SELECT * FROM users WHERE id = ?').get(targetUserId);
  const age = getUserAge(targetUser);

  // Sites du catalogue via site_categories
  const allSiteCategoryRows = db.prepare(`
    SELECT s.*, sc.category_id AS join_category_id, sc.is_primary AS join_is_primary
    FROM site_categories sc
    JOIN sites s ON s.id = sc.site_id
    ORDER BY s.name COLLATE NOCASE ASC
  `).all();

  const allSiteIds = [...new Set(allSiteCategoryRows.map((r) => r.id))];
  const siteCategoriesMap = new Map();
  if (allSiteIds.length > 0) {
    const scRows = db.prepare(`
      SELECT sc.site_id, sc.category_id, sc.is_primary, c.name, c.icon, c.color, c.min_age
      FROM site_categories sc
      JOIN categories c ON c.id = sc.category_id
      ORDER BY sc.is_primary DESC, c.position ASC, c.id ASC
    `).all();
    for (const r of scRows) {
      if (!siteCategoriesMap.has(r.site_id)) {
        siteCategoriesMap.set(r.site_id, { categories: [], primaryCategoryId: null, primaryMinAge: null });
      }
      const entry = siteCategoriesMap.get(r.site_id);
      entry.categories.push({
        id: r.category_id,
        name: r.name,
        icon: r.icon || '',
        color: r.color || '',
        is_primary: Boolean(r.is_primary)
      });
      if (r.is_primary) {
        entry.primaryCategoryId = r.category_id;
        entry.primaryMinAge = r.min_age;
      }
    }
  }

  const userSiteRows = db.prepare(`
    SELECT us.category_id AS join_category_id, us.site_id, us.position AS user_position, s.*
    FROM user_sites us
    JOIN sites s ON s.id = us.site_id
    WHERE us.user_id = ?
    ORDER BY us.position ASC, s.name COLLATE NOCASE ASC
  `).all(targetUserId);

  const hiddenCategoryIds = new Set(
    db.prepare('SELECT category_id FROM user_hidden_categories WHERE user_id = ?')
      .all(targetUserId)
      .map((r) => r.category_id)
  );

  const cardPrefRows = db.prepare(`
    SELECT card_id, col_span, tile_size, position, minimal_mode
    FROM user_card_preferences
    WHERE user_id = ? AND card_type = 'category' AND tab_id = ?
  `).all(targetUserId, tabId);
  const cardPrefMap = new Map(cardPrefRows.map((p) => [p.card_id, p]));

  const categoryById = new Map(categoryRows.map((c) => [c.id, c]));
  const selectedSitesByCategory = new Map();
  const selectableCategoryIds = new Set();

  for (const row of allSiteCategoryRows) {
    const cat = categoryById.get(row.join_category_id);
    if (!cat || !cat.is_shared) continue;
    if (!row.is_shared && Number(row.owner_user_id) !== targetUserId) continue;
    const meta = siteCategoriesMap.get(row.id) || { categories: [], primaryCategoryId: null, primaryMinAge: null };
    const defaultCatMinAge = meta.primaryMinAge !== null ? meta.primaryMinAge : cat.min_age;
    const minAge = row.min_age !== null ? row.min_age : defaultCatMinAge;
    if (!isAllowed(age, minAge)) continue;

    selectableCategoryIds.add(cat.id);
  }

  for (const row of userSiteRows) {
    const cat = categoryById.get(row.join_category_id);
    if (!cat) continue;
    if (!row.is_shared && Number(row.owner_user_id) !== targetUserId) continue;

    const meta = siteCategoriesMap.get(row.site_id) || { categories: [], primaryCategoryId: null, primaryMinAge: null };
    const defaultCatMinAge = meta.primaryMinAge !== null ? meta.primaryMinAge : cat.min_age;
    const minAge = row.min_age !== null ? row.min_age : defaultCatMinAge;
    if (!isAllowed(age, minAge)) continue;

    if (!selectedSitesByCategory.has(cat.id)) selectedSitesByCategory.set(cat.id, []);
    selectedSitesByCategory.get(cat.id).push({
      ...serializeSite(row, defaultCatMinAge, {
        categories: meta.categories,
        primaryCategoryId: meta.primaryCategoryId,
        tileSize: tileSizeMap.get(`site:${cat.id}:${row.site_id}`) || 'normal',
        heightMode: tileHeightMap.get(`site:${cat.id}:${row.site_id}`) || 'normal',
        maxItems: tileMaxItemsMap.get(`site:${cat.id}:${row.site_id}`) ?? null
      }),
      position: Number(row.user_position) || 0
    });
  }

  for (const list of selectedSitesByCategory.values()) {
    list.sort((a, b) => a.position - b.position || a.name.localeCompare(b.name, 'fr'));
  }

  const userTabRows = db.prepare(`
    SELECT uct.category_id AS join_category_id, uct.tab_id, uct.position AS user_position,
           t.id, t.user_id, t.name, t.icon, t.position AS tab_position, t.created_at
    FROM user_category_tabs uct
    JOIN user_tabs t ON t.id = uct.tab_id
    WHERE uct.user_id = ? AND uct.category_id IN (${placeholders})
    ORDER BY uct.position ASC, t.position ASC, t.id ASC
  `).all(targetUserId, ...categoryIds);

  const selectedTabsByCategory = new Map();
  for (const row of userTabRows) {
    if (!selectedTabsByCategory.has(row.join_category_id)) {
      selectedTabsByCategory.set(row.join_category_id, []);
    }
    selectedTabsByCategory.get(row.join_category_id).push({
      id: row.id,
      user_id: row.user_id,
      name: row.name,
      icon: row.icon || 'Home',
      position: Number(row.user_position) || 0,
      tile_size: tileSizeMap.get(`tab:${row.join_category_id}:${row.id}`) || 'normal',
      created_at: row.created_at
    });
  }

  const categories = [];
  for (const cat of categoryRows) {
    const restricted = !isAllowed(age, cat.min_age);
    // Catégorie interdite pour cet âge et sans site accessible : on la masque complètement
    if (restricted && !selectableCategoryIds.has(cat.id)) continue;
    const links = restricted ? [] : linksByCategory.get(cat.id) || [];
    const cardPref = cardPrefMap.get(cat.id);
    categories.push(
      serializeCategory(cat, links, selectedSitesByCategory.get(cat.id) || [], {
        isHidden: hiddenCategoryIds.has(cat.id),
        colSpan: cardPref?.col_span || 1,
        cardTileSize: cardPref?.tile_size || null,
        cardPosition: cardPref?.position ?? null,
        minimalMode: Boolean(cardPref?.minimal_mode),
        tabs: selectedTabsByCategory.get(cat.id) || []
      })
    );
  }

  return res.json({ categories, targetUserId });
});

// GET /api/categories/manage - Catégories partagées (admin) ou partagées + personnelles (membre sans contrôle parental)
router.get('/manage', (req, res) => {
  if (req.user.role !== 'admin' && req.user.parental_control) {
    return res.status(403).json({ error: 'Access denied.' });
  }

  const rows = req.user.role === 'admin'
    ? db.prepare(`
        SELECT c.*,
          (SELECT COUNT(DISTINCT sc.site_id) FROM site_categories sc WHERE sc.category_id = c.id) AS site_count,
          (SELECT COUNT(DISTINCT lc.link_id) FROM link_categories lc WHERE lc.category_id = c.id) AS link_count
        FROM categories c
        WHERE c.is_shared = 1
        ORDER BY c.name COLLATE NOCASE ASC, c.id ASC
      `).all()
    : db.prepare(`
        SELECT c.*,
          (SELECT COUNT(DISTINCT sc.site_id) FROM site_categories sc WHERE sc.category_id = c.id) AS site_count,
          (SELECT COUNT(DISTINCT lc.link_id) FROM link_categories lc WHERE lc.category_id = c.id) AS link_count
        FROM categories c
        WHERE c.is_shared = 1 OR c.user_id = ?
        ORDER BY c.is_shared ASC, c.name COLLATE NOCASE ASC, c.id ASC
      `).all(req.user.id);

  rows.sort((a, b) => a.name.localeCompare(b.name, 'fr'));

  return res.json({
    categories: rows.map((row) => ({
      ...serializeCategory(row),
      site_count: row.site_count,
      link_count: row.link_count,
      can_edit: canEditCategory(req.user, row)
    }))
  });
});

// POST /api/categories - Créer une catégorie personnelle ou partagée
router.post('/', (req, res) => {
  const name = String(req.body?.name || '').trim();
  const icon = String(req.body?.icon || '').trim().slice(0, 60);
  const isShared = Boolean(req.body?.is_shared);

  if (name.length < 1 || name.length > 60) {
    return res.status(400).json({ error: 'Category name must be between 1 and 60 characters.' });
  }

  const color = parseColor(req.body?.color);
  if (color === null) {
    return res.status(400).json({ error: 'Invalid color (expected #rrggbb format).' });
  }

  // L'âge minimum n'est modifiable que par un administrateur
  let minAge = null;
  if (req.user.role === 'admin') {
    const parsed = parseMinAge(req.body?.min_age);
    if (Number.isNaN(parsed)) {
      return res.status(400).json({ error: 'Invalid minimum age (integer between 0 and 99).' });
    }
    minAge = parsed === undefined ? null : parsed;
  }

  let ownerUserId = null;

  if (isShared) {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Only an administrator can create a shared category.' });
    }
  } else {
    ownerUserId =
      req.user.role === 'admin' && req.body?.user_id
        ? Number(req.body.user_id)
        : req.user.id;

    if (!canEditTargetUser(req.user, ownerUserId)) {
      return res.status(403).json({ error: 'You do not have permission to edit this profile.' });
    }

    const userExists = db.prepare('SELECT id FROM users WHERE id = ?').get(ownerUserId);
    if (!userExists) {
      return res.status(404).json({ error: 'Target profile not found.' });
    }
  }

  const posRow = isShared
    ? db.prepare('SELECT COALESCE(MAX(position), -1) AS maxPos FROM categories WHERE is_shared = 1').get()
    : db.prepare('SELECT COALESCE(MAX(position), -1) AS maxPos FROM categories WHERE is_shared = 1 OR user_id = ?').get(ownerUserId);

  const nextPosition = Number(posRow.maxPos) + 1;

  const targetTabId = isShared
    ? null
    : (req.body?.tab_id && Number.isInteger(Number(req.body.tab_id)) && Number(req.body.tab_id) > 0
        ? Number(req.body.tab_id)
        : ensureDefaultTab(ownerUserId).id);

  const info = db.prepare(`
    INSERT INTO categories (user_id, tab_id, name, icon, color, min_age, is_shared, position)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(ownerUserId, targetTabId, name, icon, color || '', minAge, isShared ? 1 : 0, nextPosition);

  const created = db.prepare('SELECT * FROM categories WHERE id = ?').get(info.lastInsertRowid);
  return res.status(201).json({ category: serializeCategory(created, []) });
});

// PUT /api/categories/reorder - Réordonner les catégories par glisser-déposer
router.put('/reorder', (req, res) => {
  const orderedIds = req.body?.orderedIds;
  if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
    return res.status(400).json({ error: 'Invalid orderedIds list.' });
  }

  const ids = orderedIds.map(Number);
  if (ids.some((id) => !Number.isInteger(id) || id <= 0)) {
    return res.status(400).json({ error: 'Invalid category IDs.' });
  }

  const selectStmt = db.prepare('SELECT * FROM categories WHERE id = ?');
  const updateStmt = db.prepare('UPDATE categories SET position = ? WHERE id = ?');

  for (const id of ids) {
    const cat = selectStmt.get(id);
    if (!cat) {
      return res.status(404).json({ error: `Category ${id} not found.` });
    }
    if (!canEditCategory(req.user, cat)) {
      return res.status(403).json({ error: 'Insufficient permission to reorder one or more categories.' });
    }
  }

  const reorderTx = db.transaction((list) => {
    list.forEach((id, index) => {
      updateStmt.run(index, id);
    });
  });

  reorderTx(ids);
  return res.json({ ok: true });
});

// PUT /api/categories/:id/visibility - Masquer ou afficher une catégorie pour un profil
router.put('/:id/visibility', (req, res) => {
  const categoryId = Number(req.params.id);
  const hidden = Boolean(req.body?.hidden);
  const targetUserId =
    req.body?.user_id !== undefined && req.body?.user_id !== null
      ? Number(req.body.user_id)
      : req.user.id;

  if (!Number.isInteger(categoryId) || categoryId <= 0) {
    return res.status(400).json({ error: 'Invalid category.' });
  }
  if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
    return res.status(400).json({ error: 'Invalid target profile.' });
  }
  if (!canEditTargetUser(req.user, targetUserId)) {
    return res.status(403).json({ error: 'You do not have permission to edit this profile.' });
  }

  const category = db.prepare('SELECT * FROM categories WHERE id = ?').get(categoryId);
  if (!category) {
    return res.status(404).json({ error: 'Category not found.' });
  }
  if (!category.is_shared && Number(category.user_id) !== targetUserId) {
    return res.status(403).json({ error: 'This category does not belong to this profile.' });
  }

  if (hidden) {
    db.prepare(`
      INSERT OR IGNORE INTO user_hidden_categories (user_id, category_id)
      VALUES (?, ?)
    `).run(targetUserId, categoryId);
  } else {
    db.prepare('DELETE FROM user_hidden_categories WHERE user_id = ? AND category_id = ?')
      .run(targetUserId, categoryId);
  }

  return res.json({ ok: true, hidden });
});

// POST /api/categories/:id/add-to-page - Ajouter une catégorie partagée à la page d'un profil
router.post('/:id/add-to-page', (req, res) => {
  const categoryId = Number(req.params.id);
  const targetUserId =
    req.body?.user_id !== undefined && req.body?.user_id !== null
      ? Number(req.body.user_id)
      : req.user.id;

  if (!Number.isInteger(categoryId) || categoryId <= 0) {
    return res.status(400).json({ error: 'Invalid category.' });
  }
  if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
    return res.status(400).json({ error: 'Invalid target profile.' });
  }
  if (!canEditTargetUser(req.user, targetUserId)) {
    return res.status(403).json({ error: 'You do not have permission to edit this profile.' });
  }

  const category = db.prepare('SELECT * FROM categories WHERE id = ? AND is_shared = 1').get(categoryId);
  if (!category) {
    return res.status(404).json({ error: 'Shared category not found.' });
  }

  const targetUser = db.prepare('SELECT * FROM users WHERE id = ?').get(targetUserId);
  if (!targetUser) {
    return res.status(404).json({ error: 'Target profile not found.' });
  }

  const rawTabId = req.body?.tab_id !== undefined && req.body?.tab_id !== null ? Number(req.body.tab_id) : null;
  const tabId = rawTabId && Number.isInteger(rawTabId) && rawTabId > 0
    ? rawTabId
    : ensureDefaultTab(targetUserId).id;

  db.transaction(() => {
    db.prepare(`
      INSERT OR IGNORE INTO user_added_categories (user_id, category_id, tab_id, position)
      VALUES (?, ?, ?, ?)
    `).run(targetUserId, categoryId, tabId, category.position || 0);

    db.prepare('DELETE FROM user_hidden_categories WHERE user_id = ? AND category_id = ?')
      .run(targetUserId, categoryId);
  })();

  return res.json({ ok: true });
});

// DELETE /api/categories/:id/from-page - Retirer une catégorie partagée de la page d'un profil
router.delete('/:id/from-page', (req, res) => {
  const categoryId = Number(req.params.id);
  const targetUserId =
    req.query?.userId !== undefined && req.query?.userId !== null
      ? Number(req.query.userId)
      : req.user.id;

  if (!Number.isInteger(categoryId) || categoryId <= 0) {
    return res.status(400).json({ error: 'Invalid category.' });
  }
  if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
    return res.status(400).json({ error: 'Invalid target profile.' });
  }
  if (!canEditTargetUser(req.user, targetUserId)) {
    return res.status(403).json({ error: 'You do not have permission to edit this profile.' });
  }

  const category = db.prepare('SELECT id, is_shared FROM categories WHERE id = ?').get(categoryId);
  if (!category) {
    return res.status(404).json({ error: 'Category not found.' });
  }

  const rawTabId = req.query?.tabId !== undefined && req.query?.tabId !== null ? Number(req.query.tabId) : null;
  const tabId = rawTabId && Number.isInteger(rawTabId) && rawTabId > 0
    ? rawTabId
    : ensureDefaultTab(targetUserId).id;

  if (category.is_shared) {
    db.prepare('DELETE FROM user_added_categories WHERE user_id = ? AND category_id = ? AND tab_id = ?')
      .run(targetUserId, categoryId, tabId);
  } else {
    db.prepare('INSERT OR IGNORE INTO user_hidden_categories (user_id, category_id) VALUES (?, ?)')
      .run(targetUserId, categoryId);
  }

  return res.json({ ok: true });
});

// PATCH /api/categories/:id - Modifier une catégorie
router.patch('/:id', (req, res) => {
  const categoryId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM categories WHERE id = ?').get(categoryId);
  if (!existing) {
    return res.status(404).json({ error: 'Category not found.' });
  }

  if (!canEditCategory(req.user, existing)) {
    return res.status(403).json({ error: 'You do not have permission to edit this category.' });
  }

  const updates = [];
  const params = [];

  if (req.body.name !== undefined) {
    const name = String(req.body.name).trim();
    if (name.length < 1 || name.length > 60) {
      return res.status(400).json({ error: 'Invalid category name.' });
    }
    updates.push('name = ?');
    params.push(name);
  }

  if (req.body.icon !== undefined) {
    updates.push('icon = ?');
    params.push(String(req.body.icon).trim().slice(0, 60));
  }

  if (req.body.color !== undefined) {
    const color = parseColor(req.body.color);
    if (color === null) {
      return res.status(400).json({ error: 'Invalid color (expected #rrggbb format).' });
    }
    updates.push('color = ?');
    params.push(color);
  }

  if (req.body.min_age !== undefined) {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Only an administrator can set the minimum age.' });
    }
    const minAge = parseMinAge(req.body.min_age);
    if (Number.isNaN(minAge)) {
      return res.status(400).json({ error: 'Invalid minimum age (integer between 0 and 99).' });
    }
    updates.push('min_age = ?');
    params.push(minAge);
  }

  if (req.body.is_shared !== undefined) {
    const nextShared = Boolean(req.body.is_shared);
    if (nextShared !== Boolean(existing.is_shared)) {
      if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Only an administrator can change the shared status.' });
      }
      updates.push('is_shared = ?');
      params.push(nextShared ? 1 : 0);

      if (nextShared) {
        updates.push('user_id = NULL');
      } else {
        const ownerId = Number(req.body.user_id || req.user.id);
        updates.push('user_id = ?');
        params.push(ownerId);
      }
    }
  }

  if (updates.length > 0) {
    params.push(categoryId);
    db.prepare(`UPDATE categories SET ${updates.join(', ')} WHERE id = ?`).run(...params);
  }

  const updated = db.prepare('SELECT * FROM categories WHERE id = ?').get(categoryId);
  const links = db
    .prepare('SELECT * FROM links WHERE category_id = ? ORDER BY position ASC, id ASC')
    .all(categoryId)
    .map(serializeLink);

  return res.json({ category: serializeCategory(updated, links) });
});

// DELETE /api/categories/:id - Supprimer une catégorie et ses liens
router.delete('/:id', (req, res) => {
  const categoryId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM categories WHERE id = ?').get(categoryId);
  if (!existing) {
    return res.status(404).json({ error: 'Category not found.' });
  }

  if (!canEditCategory(req.user, existing)) {
    return res.status(403).json({ error: 'You do not have permission to delete this category.' });
  }

  const orphanIcons = [];
  const orphanScreenshots = [];

  const deleteTx = db.transaction(() => {
    // Réassigner les sites ayant cette catégorie comme category_id (vers une autre catégorie, sinon Sans catégorie)
    const affectedSites = db.prepare('SELECT id FROM sites WHERE category_id = ?').all(categoryId);
    const findOtherSiteCat = db.prepare(`
      SELECT category_id FROM site_categories
      WHERE site_id = ? AND category_id != ?
      ORDER BY is_primary DESC, category_id ASC
      LIMIT 1
    `);
    const updateSiteCat = db.prepare('UPDATE sites SET category_id = ? WHERE id = ?');
    const promoteSiteCat = db.prepare('UPDATE site_categories SET is_primary = 1 WHERE site_id = ? AND category_id = ?');

    for (const site of affectedSites) {
      const other = findOtherSiteCat.get(site.id, categoryId);
      if (other) {
        updateSiteCat.run(other.category_id, site.id);
        promoteSiteCat.run(site.id, other.category_id);
      } else {
        updateSiteCat.run(null, site.id);
      }
    }

    // Réassigner les liens ayant cette catégorie comme category_id mais présents dans d'autres catégories
    const affectedLinks = db.prepare('SELECT id, large_icon_file, screenshot_file FROM links WHERE category_id = ?').all(categoryId);
    const findOtherLinkCat = db.prepare(`
      SELECT category_id FROM link_categories
      WHERE link_id = ? AND category_id != ?
      ORDER BY is_primary DESC, category_id ASC
      LIMIT 1
    `);
    const updateLinkCat = db.prepare('UPDATE links SET category_id = ? WHERE id = ?');

    for (const link of affectedLinks) {
      const other = findOtherLinkCat.get(link.id, categoryId);
      if (other) {
        updateLinkCat.run(other.category_id, link.id);
      } else {
        if (link.large_icon_file) orphanIcons.push(link.large_icon_file);
        if (link.screenshot_file) orphanScreenshots.push(link.screenshot_file);
      }
    }

    db.prepare('DELETE FROM categories WHERE id = ?').run(categoryId);
  });

  deleteTx();

  for (const f of orphanIcons) deleteMediaFile('icon', f);
  for (const f of orphanScreenshots) deleteMediaFile('screenshot', f);

  return res.json({ ok: true });
});

module.exports = router;