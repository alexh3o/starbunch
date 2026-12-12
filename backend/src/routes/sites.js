const express = require('express');
const {
  db,
  serializeSite,
  loadUserTagsMap,
  getUserAge,
  isAllowed,
  parseMinAge,
  parseLanguages,
  parseDescription,
  ensureDefaultTab
} = require('../db');
const { requireAuth, requireAdmin, canEditTargetUser } = require('../middleware/auth');
const { fetchAndCacheFavicon } = require('../services/favicon');
const { saveLargeIcon, saveSmallIcon, saveScreenshotFromDataUrl, deleteMediaFile } = require('../services/media');
const {
  normalizeAndValidateUrl,
  findOrCreateSharedCategory,
  validateCategoryName,
  resolveSiteCategoriesInput,
  importSitesBatch
} = require('../services/siteImport');

async function resolveSiteIconUpload(body, prefix, saveFn) {
  if (body?.[`${prefix}_data`]) {
    return saveFn({ dataUrl: body[`${prefix}_data`] });
  }
  if (body?.[`${prefix}_url`]) {
    return saveFn({ url: body[`${prefix}_url`] });
  }
  return null;
}

async function applySiteIconPatch(body, prefix, column, existingFile, saveFn, updates, params, filesToDeleteAfterCommit) {
  if (body?.[`${prefix}_data`] || body?.[`${prefix}_url`]) {
    const newFile = await resolveSiteIconUpload(body, prefix, saveFn);
    updates.push(`${column} = ?`);
    params.push(newFile);
    if (existingFile) filesToDeleteAfterCommit.push(['icon', existingFile]);
    return newFile;
  }
  if (body?.[`remove_${prefix}`]) {
    updates.push(`${column} = ?`);
    params.push(null);
    if (existingFile) filesToDeleteAfterCommit.push(['icon', existingFile]);
  }
  return undefined;
}

const router = express.Router();

router.use(requireAuth);

function loadSiteCategoriesMap(siteIds = null) {
  const map = new Map();
  if (Array.isArray(siteIds) && siteIds.length === 0) return map;

  let rows;
  if (Array.isArray(siteIds)) {
    const placeholders = siteIds.map(() => '?').join(',');
    rows = db.prepare(`
      SELECT sc.site_id, sc.category_id, sc.is_primary, c.name, c.icon, c.color, c.min_age
      FROM site_categories sc
      JOIN categories c ON c.id = sc.category_id
      WHERE sc.site_id IN (${placeholders})
      ORDER BY sc.is_primary DESC, c.position ASC, c.id ASC
    `).all(...siteIds);
  } else {
    rows = db.prepare(`
      SELECT sc.site_id, sc.category_id, sc.is_primary, c.name, c.icon, c.color, c.min_age
      FROM site_categories sc
      JOIN categories c ON c.id = sc.category_id
      ORDER BY sc.is_primary DESC, c.position ASC, c.id ASC
    `).all();
  }

  for (const r of rows) {
    if (!map.has(r.site_id)) {
      map.set(r.site_id, { categories: [], primaryCategoryId: null, primaryCategory: null });
    }
    const entry = map.get(r.site_id);
    const catObj = {
      id: r.category_id,
      name: r.name,
      icon: r.icon || '',
      color: r.color || '',
      min_age: r.min_age,
      is_primary: Boolean(r.is_primary)
    };
    entry.categories.push(catObj);
    if (r.is_primary) {
      entry.primaryCategoryId = r.category_id;
      entry.primaryCategory = catObj;
    }
  }

  return map;
}

function serializeAdminSiteRow(siteRow, meta) {
  const categories = meta?.categories || [];
  const primaryCat = meta?.primaryCategory || categories[0] || null;
  const fallbackMinAge = primaryCat ? primaryCat.min_age : null;
  return {
    ...serializeSite(siteRow, fallbackMinAge, {
      categories: categories.map(({ min_age, ...rest }) => rest),
      primaryCategoryId: meta?.primaryCategoryId ?? null
    }),
    category_id: primaryCat ? primaryCat.id : siteRow.category_id,
    category_name: primaryCat ? primaryCat.name : ''
  };
}

function loadAdminSite(siteId) {
  const siteRow = db.prepare('SELECT * FROM sites WHERE id = ?').get(siteId);
  if (!siteRow) return null;
  const metaMap = loadSiteCategoriesMap([siteId]);
  return serializeAdminSiteRow(siteRow, metaMap.get(siteId));
}

function resolveSiteCategoriesFromRequest(reqUser, body, targetUserId) {
  const rawIds = Array.isArray(body?.category_ids) ? [...new Set(body.category_ids.map(Number))] : [];
  if (rawIds.some((id) => !Number.isInteger(id) || id <= 0)) {
    return { status: 400, error: 'Invalid category IDs.' };
  }
  if (rawIds.length > 50) {
    return { status: 400, error: 'Please select between 1 and 50 categories.' };
  }

  const selectCatStmt = db.prepare('SELECT * FROM categories WHERE id = ?');
  const existingCategories = [];
  for (const catId of rawIds) {
    const cat = selectCatStmt.get(catId);
    if (!cat) {
      return { status: 404, error: 'Category not found.' };
    }
    if (!cat.is_shared && reqUser.role !== 'admin' && Number(cat.user_id) !== Number(reqUser.id)) {
      return { status: 403, error: 'You do not have permission to use this category.' };
    }
    existingCategories.push(cat);
  }

  const catResolution = resolveSiteCategoriesInput(body, { allowEmpty: true });
  if (catResolution.error) {
    return { status: 400, error: catResolution.error };
  }

  let primaryId = null;
  if (body?.primary_category_id !== undefined && body?.primary_category_id !== null && body?.primary_category_id !== '') {
    const parsedPrimary = Number(body.primary_category_id);
    if (!Number.isInteger(parsedPrimary) || parsedPrimary <= 0) {
      return { status: 400, error: 'Invalid primary category.' };
    }
    primaryId = parsedPrimary;
  }

  return {
    existingCategories,
    extraNames: catResolution.names,
    primaryName: catResolution.primaryName,
    primaryId
  };
}

function buildSiteCategoryRecords(resolved) {
  const records = [];
  const seenIds = new Set();

  for (const cat of resolved.existingCategories) {
    if (seenIds.has(cat.id)) continue;
    seenIds.add(cat.id);
    records.push({ category: cat, isPrimary: false });
  }

  for (const catName of resolved.extraNames) {
    const alreadyMatched = records.some(
      (r) => r.category.is_shared && r.category.name.toLowerCase() === catName.toLowerCase()
    );
    if (alreadyMatched) continue;
    const cat = findOrCreateSharedCategory(catName);
    if (!seenIds.has(cat.id)) {
      seenIds.add(cat.id);
      records.push({ category: cat, isPrimary: false });
    }
  }

  if (records.length > 0) {
    let primaryIdx = -1;
    if (resolved.primaryId !== null) {
      primaryIdx = records.findIndex((r) => r.category.id === resolved.primaryId);
    } else if (resolved.primaryName) {
      primaryIdx = records.findIndex(
        (r) => r.category.name.toLowerCase() === resolved.primaryName.toLowerCase()
      );
    }
    if (primaryIdx === -1) primaryIdx = 0;
    records[primaryIdx].isPrimary = true;
  }

  return records;
}

// ---------------------------------------------------------------------------
// Routes utilisateur : sélection des sites visibles
// ---------------------------------------------------------------------------

// GET /api/sites/available?userId=X - Sites du catalogue accessibles au profil, groupés par catégorie
router.get('/available', (req, res) => {
  let targetUserId = req.user.id;

  if (req.query.userId !== undefined && Number(req.query.userId) !== req.user.id) {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Access denied.' });
    }
    targetUserId = Number(req.query.userId);
  }

  const targetUser = db.prepare('SELECT * FROM users WHERE id = ?').get(targetUserId);
  if (!targetUser) {
    return res.status(404).json({ error: 'Target profile not found.' });
  }

  const age = getUserAge(targetUser);
  const selectedPairs = new Set(
    db.prepare('SELECT category_id, site_id FROM user_sites WHERE user_id = ?')
      .all(targetUserId)
      .map((r) => `${r.category_id}:${r.site_id}`)
  );

  const rssOnly = req.query.rss === '1' ? 1 : req.query.rss === 'all' ? null : 0;
  const rssClause = rssOnly === null ? '' : 'AND s.is_rss = ?';
  const queryParams = rssOnly === null ? [targetUserId, targetUserId] : [targetUserId, targetUserId, rssOnly];

  const rows = db.prepare(`
    SELECT s.*, sc.category_id AS join_category_id,
           c.name AS category_name, c.icon AS category_icon, c.color AS category_color,
           c.min_age AS category_min_age, c.position AS category_position, c.is_shared AS category_is_shared
    FROM site_categories sc
    JOIN sites s ON s.id = sc.site_id
    JOIN categories c ON c.id = sc.category_id
    WHERE (c.is_shared = 1 OR c.user_id = ?) AND (s.is_shared = 1 OR s.owner_user_id = ?) ${rssClause}
    ORDER BY c.name COLLATE NOCASE ASC, c.id ASC, s.name COLLATE NOCASE ASC
  `).all(...queryParams);

  const metaMap = loadSiteCategoriesMap();
  const siteTagsMap = loadUserTagsMap(targetUserId, 'site');
  const categoryTagsMap = loadUserTagsMap(targetUserId, 'category');
  const byCategory = new Map();
  const allSitesMap = new Map();

  for (const row of rows) {
    const meta = metaMap.get(row.id) || { categories: [], primaryCategoryId: null, primaryCategory: null };
    const defaultCatMinAge = meta.primaryCategory ? meta.primaryCategory.min_age : row.category_min_age;
    const minAge = row.min_age !== null ? row.min_age : defaultCatMinAge;
    if (!isAllowed(age, minAge)) continue;

    const serialized = {
      ...serializeSite(row, defaultCatMinAge, {
        categories: meta.categories.map(({ min_age, ...rest }) => rest),
        primaryCategoryId: meta.primaryCategoryId
      }),
      tags: siteTagsMap.get(row.id) || []
    };

    if (!allSitesMap.has(row.id)) {
      allSitesMap.set(row.id, serialized);
    }

    if (!row.category_is_shared) continue;

    const catId = row.join_category_id;
    if (!byCategory.has(catId)) {
      byCategory.set(catId, {
        id: catId,
        name: row.category_name,
        icon: row.category_icon || '',
        color: row.category_color || '',
        tags: categoryTagsMap.get(catId) || [],
        sites: []
      });
    }

    byCategory.get(catId).sites.push({
      ...serialized,
      selected: selectedPairs.has(`${catId}:${row.id}`)
    });
  }

  // Inclure les sites sans catégorie (accessibles dans les cartes personnelles)
  const uncategorizedParams = rssOnly === null ? [targetUserId] : [targetUserId, rssOnly];
  const uncategorizedRows = db.prepare(`
    SELECT s.*
    FROM sites s
    LEFT JOIN site_categories sc ON sc.site_id = s.id
    WHERE sc.site_id IS NULL AND (s.is_shared = 1 OR s.owner_user_id = ?) ${rssClause}
    ORDER BY s.name COLLATE NOCASE ASC
  `).all(...uncategorizedParams);

  for (const row of uncategorizedRows) {
    if (!isAllowed(age, row.min_age)) continue;
    if (!allSitesMap.has(row.id)) {
      allSitesMap.set(
        row.id,
        {
          ...serializeSite(row, null, {
            categories: [],
            primaryCategoryId: null
          }),
          tags: siteTagsMap.get(row.id) || []
        }
      );
    }
  }

  const allSites = [...allSitesMap.values()].sort((a, b) => a.name.localeCompare(b.name, 'fr'));

  ensureDefaultTab(targetUserId);
  const tabs = db
    .prepare('SELECT id, user_id, name, icon, position, created_at FROM user_tabs WHERE user_id = ? ORDER BY position ASC, id ASC')
    .all(targetUserId)
    .map((t) => ({
      id: t.id,
      user_id: t.user_id,
      name: t.name,
      icon: t.icon || 'Home',
      position: t.position,
      created_at: t.created_at
    }));

  return res.json({
    categories: [...byCategory.values()].sort((a, b) => a.name.localeCompare(b.name, 'fr')),
    sites: allSites,
    tabs,
    targetUserId
  });
});

// PUT /api/sites/selection - Définit les sites visibles d'une catégorie pour un profil
router.put('/selection', (req, res) => {
  const categoryId = Number(req.body?.category_id);
  const siteIds = req.body?.site_ids;
  const tabIds = req.body?.tab_ids;
  const targetUserId =
    req.body?.user_id !== undefined && req.body?.user_id !== null
      ? Number(req.body.user_id)
      : req.user.id;

  if (!Number.isInteger(categoryId) || categoryId <= 0) {
    return res.status(400).json({ error: 'Invalid category.' });
  }
  if (!Array.isArray(siteIds) || siteIds.some((id) => !Number.isInteger(Number(id)))) {
    return res.status(400).json({ error: 'Invalid site list.' });
  }
  if (tabIds !== undefined && (!Array.isArray(tabIds) || tabIds.some((id) => !Number.isInteger(Number(id)) || Number(id) <= 0))) {
    return res.status(400).json({ error: 'Invalid tab list.' });
  }
  if (!canEditTargetUser(req.user, targetUserId)) {
    return res.status(403).json({ error: 'You do not have permission to edit this profile.' });
  }

  const targetUser = db.prepare('SELECT * FROM users WHERE id = ?').get(targetUserId);
  if (!targetUser) {
    return res.status(404).json({ error: 'Target profile not found.' });
  }

  const category = db.prepare('SELECT * FROM categories WHERE id = ?').get(categoryId);
  if (!category) {
    return res.status(404).json({ error: 'Category not found.' });
  }
  if (!category.is_shared && Number(category.user_id) !== targetUserId) {
    return res.status(403).json({ error: 'This card does not belong to this profile.' });
  }

  const age = getUserAge(targetUser);
  const candidateSites = category.is_shared
    ? db.prepare(`
        SELECT s.*
        FROM site_categories sc
        JOIN sites s ON s.id = sc.site_id
        WHERE sc.category_id = ? AND (s.is_shared = 1 OR s.owner_user_id = ?)
      `).all(categoryId, targetUserId)
    : db.prepare(`
        SELECT s.*
        FROM sites s
        WHERE s.is_shared = 1 OR s.owner_user_id = ?
      `).all(targetUserId);

  const metaMap = loadSiteCategoriesMap(candidateSites.map((s) => s.id));
  const allowedIds = new Set(
    candidateSites
      .filter((s) => {
        const meta = metaMap.get(s.id);
        const defaultCatMinAge = meta?.primaryCategory ? meta.primaryCategory.min_age : category.min_age;
        return isAllowed(age, s.min_age !== null ? s.min_age : defaultCatMinAge);
      })
      .map((s) => s.id)
  );

  const wanted = [...new Set(siteIds.map(Number))];
  if (wanted.some((id) => !allowedIds.has(id))) {
    return res.status(400).json({ error: 'One or more sites are not available for this profile.' });
  }

  let wantedTabs = null;
  if (tabIds !== undefined) {
    const allowedTabIds = new Set(
      db.prepare('SELECT id FROM user_tabs WHERE user_id = ?').all(targetUserId).map((r) => r.id)
    );
    wantedTabs = [...new Set(tabIds.map(Number))];
    if (wantedTabs.some((id) => !allowedTabIds.has(id))) {
      return res.status(400).json({ error: 'One or more tabs are not available for this profile.' });
    }
  }

  const existingPositions = new Map(
    db.prepare('SELECT site_id, position FROM user_sites WHERE user_id = ? AND category_id = ?')
      .all(targetUserId, categoryId)
      .map((r) => [r.site_id, Number(r.position) || 0])
  );
  let maxPos = -1;
  for (const pos of existingPositions.values()) {
    if (pos > maxPos) maxPos = pos;
  }

  const deleteCatStmt = db.prepare('DELETE FROM user_sites WHERE user_id = ? AND category_id = ?');
  const insertStmt = db.prepare(
    'INSERT OR IGNORE INTO user_sites (user_id, site_id, category_id, position) VALUES (?, ?, ?, ?)'
  );

  const existingTabPositions = new Map(
    db.prepare('SELECT tab_id, position FROM user_category_tabs WHERE user_id = ? AND category_id = ?')
      .all(targetUserId, categoryId)
      .map((r) => [r.tab_id, Number(r.position) || 0])
  );
  let maxTabPos = -1;
  for (const pos of existingTabPositions.values()) {
    if (pos > maxTabPos) maxTabPos = pos;
  }

  const deleteTabCatStmt = db.prepare('DELETE FROM user_category_tabs WHERE user_id = ? AND category_id = ?');
  const insertTabStmt = db.prepare(
    'INSERT OR IGNORE INTO user_category_tabs (user_id, tab_id, category_id, position) VALUES (?, ?, ?, ?)'
  );

  const saveTx = db.transaction(() => {
    deleteCatStmt.run(targetUserId, categoryId);
    for (const id of wanted) {
      let pos = existingPositions.get(id);
      if (pos === undefined) {
        maxPos += 1;
        pos = maxPos;
      }
      insertStmt.run(targetUserId, id, categoryId, pos);
    }

    if (wantedTabs !== null) {
      deleteTabCatStmt.run(targetUserId, categoryId);
      for (const id of wantedTabs) {
        let pos = existingTabPositions.get(id);
        if (pos === undefined) {
          maxTabPos += 1;
          pos = maxTabPos;
        }
        insertTabStmt.run(targetUserId, id, categoryId, pos);
      }
    }
  });
  saveTx();

  return res.json({ ok: true });
});

// PUT /api/sites/reorder-tabs - Réordonner les onglets d'une catégorie pour un profil
router.put('/reorder-tabs', (req, res) => {
  const categoryId = Number(req.body?.category_id);
  const orderedIds = req.body?.ordered_tab_ids;
  const targetUserId =
    req.body?.user_id !== undefined && req.body?.user_id !== null
      ? Number(req.body.user_id)
      : req.user.id;

  if (!Number.isInteger(categoryId) || categoryId <= 0) {
    return res.status(400).json({ error: 'Invalid category.' });
  }
  if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
    return res.status(400).json({ error: 'Invalid ordered_tab_ids list.' });
  }
  const tabIds = orderedIds.map(Number);
  if (tabIds.some((id) => !Number.isInteger(id) || id <= 0)) {
    return res.status(400).json({ error: 'Invalid tab IDs.' });
  }
  if (!canEditTargetUser(req.user, targetUserId)) {
    return res.status(403).json({ error: 'You do not have permission to edit this profile.' });
  }

  const updateStmt = db.prepare(
    'UPDATE user_category_tabs SET position = ? WHERE user_id = ? AND category_id = ? AND tab_id = ?'
  );

  const reorderTx = db.transaction((ids) => {
    ids.forEach((tabId, idx) => {
      updateStmt.run(idx, targetUserId, categoryId, tabId);
    });
  });
  reorderTx(tabIds);

  return res.json({ ok: true });
});

// PUT /api/sites/reorder - Réordonner les sites d'une catégorie pour un profil
router.put('/reorder', (req, res) => {
  const categoryId = Number(req.body?.category_id);
  const orderedIds = req.body?.ordered_site_ids;
  const targetUserId =
    req.body?.user_id !== undefined && req.body?.user_id !== null
      ? Number(req.body.user_id)
      : req.user.id;

  if (!Number.isInteger(categoryId) || categoryId <= 0) {
    return res.status(400).json({ error: 'Invalid category.' });
  }
  if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
    return res.status(400).json({ error: 'Invalid ordered_site_ids list.' });
  }
  const siteIds = orderedIds.map(Number);
  if (siteIds.some((id) => !Number.isInteger(id) || id <= 0)) {
    return res.status(400).json({ error: 'Invalid site IDs.' });
  }
  if (!canEditTargetUser(req.user, targetUserId)) {
    return res.status(403).json({ error: 'You do not have permission to edit this profile.' });
  }

  const updateStmt = db.prepare(
    'UPDATE user_sites SET position = ? WHERE user_id = ? AND category_id = ? AND site_id = ?'
  );

  const reorderTx = db.transaction((ids) => {
    ids.forEach((siteId, idx) => {
      updateStmt.run(idx, targetUserId, categoryId, siteId);
    });
  });
  reorderTx(siteIds);

  return res.json({ ok: true });
});

// POST /api/sites - Ajouter un site au catalogue (admin ou membre sans contrôle parental)
router.post('/', async (req, res) => {
  if (req.user.role !== 'admin' && req.user.parental_control) {
    return res.status(403).json({
      error: 'Your profile has parental controls enabled and cannot create sites.'
    });
  }

  const name = String(req.body?.name || '').trim();
  const hasUrl = req.body?.url !== undefined && req.body?.url !== null && String(req.body.url).trim() !== '';
  const hasLanUrl = req.body?.lan_url !== undefined && req.body?.lan_url !== null && String(req.body.lan_url).trim() !== '';
  const normalizedUrl = hasUrl ? normalizeAndValidateUrl(req.body.url) : '';
  const normalizedLanUrl = hasLanUrl ? normalizeAndValidateUrl(req.body.lan_url) : null;
  const minAge = parseMinAge(req.body?.min_age);
  const languages = parseLanguages(req.body?.languages);
  const description = parseDescription(req.body?.description);
  const isShared = req.user.role === 'admin'
    ? (req.body?.is_shared === undefined ? true : Boolean(req.body.is_shared))
    : false;
  const isRss = Boolean(req.body?.is_rss);
  const targetUserId =
    req.user.role === 'admin' && req.body?.user_id !== undefined && req.body?.user_id !== null
      ? Number(req.body.user_id)
      : req.user.id;
  const ownerUserId = isShared ? null : targetUserId;

  if (!isShared && (!Number.isInteger(ownerUserId) || ownerUserId <= 0)) {
    return res.status(400).json({ error: 'Invalid target profile.' });
  }
  if (name.length < 1 || name.length > 100) {
    return res.status(400).json({ error: 'Site name must be between 1 and 100 characters.' });
  }
  if (hasUrl && !normalizedUrl) {
    return res.status(400).json({ error: 'Invalid URL (http:// or https:// required).' });
  }
  if (hasLanUrl && !normalizedLanUrl) {
    return res.status(400).json({ error: 'Invalid LAN URL (http:// or https:// required).' });
  }
  if (!normalizedUrl && !normalizedLanUrl) {
    return res.status(400).json({ error: 'At least one URL (main or LAN) is required.' });
  }
  if (Number.isNaN(minAge)) {
    return res.status(400).json({ error: 'Invalid minimum age (integer between 0 and 99).' });
  }
  if (languages === null) {
    return res.status(400).json({ error: 'Invalid language list (ISO codes, e.g. fr, en).' });
  }
  if (description === null) {
    return res.status(400).json({ error: 'Description cannot exceed 4000 characters.' });
  }

  const resolvedCats = resolveSiteCategoriesFromRequest(req.user, req.body, targetUserId);
  if (resolvedCats.error) {
    return res.status(resolvedCats.status || 400).json({ error: resolvedCats.error });
  }

  let attachCatId = null;
  let attachTargetUserId = req.user.id;
  if (req.body?.attach_to_category_id !== undefined && req.body?.attach_to_category_id !== null && req.body?.attach_to_category_id !== '') {
    attachCatId = Number(req.body.attach_to_category_id);
    if (!Number.isInteger(attachCatId) || attachCatId <= 0) {
      return res.status(400).json({ error: 'Invalid target category.' });
    }
    attachTargetUserId =
      req.user.role === 'admin' && req.body?.user_id !== undefined && req.body?.user_id !== null
        ? Number(req.body.user_id)
        : req.user.id;
    if (!canEditTargetUser(req.user, attachTargetUserId)) {
      return res.status(403).json({ error: 'You do not have permission to edit this profile.' });
    }
    const attachCat = db.prepare('SELECT * FROM categories WHERE id = ?').get(attachCatId);
    if (!attachCat) {
      return res.status(404).json({ error: 'Category not found.' });
    }
    if (!attachCat.is_shared && Number(attachCat.user_id) !== attachTargetUserId) {
      return res.status(403).json({ error: 'You do not have permission to add a site to this category.' });
    }
  }

  let largeIconFile = null;
  let smallIconFile = null;
  let screenshotFile = null;

  try {
    largeIconFile = await resolveSiteIconUpload(req.body, 'large_icon', saveLargeIcon);
    smallIconFile = await resolveSiteIconUpload(req.body, 'small_icon', saveSmallIcon);

    if (req.body?.screenshot_data) {
      screenshotFile = saveScreenshotFromDataUrl(req.body.screenshot_data);
    }
  } catch (err) {
    deleteMediaFile('icon', largeIconFile);
    deleteMediaFile('icon', smallIconFile);
    deleteMediaFile('screenshot', screenshotFile);
    return res.status(err.status || 400).json({ error: err.message });
  }

  const faviconFile = await fetchAndCacheFavicon(normalizedUrl || normalizedLanUrl);

  try {
    const siteId = db.transaction(() => {
      const catRecords = buildSiteCategoryRecords(resolvedCats);

      const primaryCat = catRecords.length > 0
        ? (catRecords.find((r) => r.isPrimary)?.category || catRecords[0].category)
        : null;

      const info = db.prepare(`
        INSERT INTO sites (category_id, name, url, lan_url, min_age, favicon_file, languages, description, large_icon_file, small_icon_file, screenshot_file, is_shared, is_rss, owner_user_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        primaryCat ? primaryCat.id : null,
        name,
        normalizedUrl || '',
        normalizedLanUrl || null,
        minAge === undefined ? null : minAge,
        faviconFile,
        JSON.stringify(languages || []),
        description || '',
        largeIconFile,
        smallIconFile,
        screenshotFile,
        isShared ? 1 : 0,
        isRss ? 1 : 0,
        ownerUserId
      );

      const insertJoin = db.prepare(`
        INSERT INTO site_categories (site_id, category_id, is_primary)
        VALUES (?, ?, ?)
      `);
      for (const rec of catRecords) {
        insertJoin.run(info.lastInsertRowid, rec.category.id, rec.isPrimary ? 1 : 0);
      }

      if (attachCatId) {
        const { maxPos } = db.prepare(
          'SELECT COALESCE(MAX(position), -1) AS maxPos FROM user_sites WHERE user_id = ? AND category_id = ?'
        ).get(attachTargetUserId, attachCatId);
        db.prepare(`
          INSERT OR IGNORE INTO user_sites (user_id, site_id, category_id, position)
          VALUES (?, ?, ?, ?)
        `).run(attachTargetUserId, Number(info.lastInsertRowid), attachCatId, Number(maxPos) + 1);
      }

      return Number(info.lastInsertRowid);
    })();

    return res.status(201).json({ site: loadAdminSite(siteId) });
  } catch (err) {
    deleteMediaFile('icon', largeIconFile);
    deleteMediaFile('icon', smallIconFile);
    deleteMediaFile('screenshot', screenshotFile);
    throw err;
  }
});

// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// Routes gestion du catalogue (admin ou membre sans contrôle parental)
// ---------------------------------------------------------------------------

// GET /api/sites - Catalogue (admin: tous, membre: partagés + personnels, contrôle parental: lecture seule filtrée par âge)
router.get('/', (req, res) => {
  let targetUserId = req.user.id;
  if (req.query.userId !== undefined && req.user.role === 'admin') {
    const parsedId = Number(req.query.userId);
    if (Number.isInteger(parsedId) && parsedId > 0) {
      const exists = db.prepare('SELECT id FROM users WHERE id = ?').get(parsedId);
      if (exists) targetUserId = parsedId;
    }
  }

  const isParentalReadonly = req.user.role !== 'admin' && Boolean(req.user.parental_control);
  const age = isParentalReadonly ? getUserAge(req.user) : null;

  const siteRows = req.user.role === 'admin'
    ? db.prepare('SELECT * FROM sites ORDER BY name COLLATE NOCASE ASC').all()
    : db.prepare('SELECT * FROM sites WHERE is_shared = 1 OR owner_user_id = ? ORDER BY name COLLATE NOCASE ASC').all(req.user.id);
  const metaMap = loadSiteCategoriesMap();
  const siteTagsMap = loadUserTagsMap(targetUserId, 'site');
  const categoryTagsMap = loadUserTagsMap(targetUserId, 'category');

  const categoryRows = req.user.role === 'admin'
    ? db.prepare(`
        SELECT c.id, c.name, c.icon, c.color, c.min_age, c.is_shared,
               (SELECT COUNT(DISTINCT sc.site_id) FROM site_categories sc WHERE sc.category_id = c.id) AS site_count
        FROM categories c
        WHERE c.is_shared = 1 OR EXISTS (SELECT 1 FROM site_categories sc WHERE sc.category_id = c.id)
        ORDER BY c.name COLLATE NOCASE ASC
      `).all()
    : isParentalReadonly
      ? db.prepare(`
          SELECT c.id, c.name, c.icon, c.color, c.min_age, c.is_shared,
                 (SELECT COUNT(DISTINCT sc.site_id) FROM site_categories sc WHERE sc.category_id = c.id) AS site_count
          FROM categories c
          WHERE c.is_shared = 1
          ORDER BY c.name COLLATE NOCASE ASC
        `).all()
      : db.prepare(`
          SELECT c.id, c.name, c.icon, c.color, c.min_age, c.is_shared,
                 (SELECT COUNT(DISTINCT sc.site_id) FROM site_categories sc WHERE sc.category_id = c.id) AS site_count
          FROM categories c
          WHERE c.is_shared = 1 OR c.user_id = ?
          ORDER BY c.name COLLATE NOCASE ASC
        `).all(req.user.id);

  const visibleCategories = isParentalReadonly
    ? categoryRows.filter((c) => isAllowed(age, c.min_age))
    : categoryRows;
  visibleCategories.sort((a, b) => a.name.localeCompare(b.name, 'fr'));

  const serializedSites = siteRows
    .map((row) => ({
      ...serializeAdminSiteRow(row, metaMap.get(row.id)),
      tags: siteTagsMap.get(row.id) || []
    }))
    .filter((site) => !isParentalReadonly || isAllowed(age, site.effective_min_age))
    .sort((a, b) => a.category_name.localeCompare(b.category_name, 'fr') || a.name.localeCompare(b.name, 'fr'));

  return res.json({
    sites: serializedSites,
    categories: visibleCategories.map((c) => ({
      id: c.id,
      name: c.name,
      icon: c.icon || '',
      color: c.color || '',
      min_age: c.min_age,
      is_shared: Boolean(c.is_shared),
      site_count: c.site_count,
      tags: categoryTagsMap.get(c.id) || []
    })),
    readonly: isParentalReadonly
  });
});

// POST /api/sites/bulk - Importer un lot de sites depuis un fichier JSON
router.post('/bulk', requireAdmin, (req, res) => {
  const rawSites = req.body?.sites;
  if (!Array.isArray(rawSites) || rawSites.length === 0 || rawSites.length > 1000) {
    return res.status(400).json({
      error: 'Site list must contain between 1 and 1000 entries.'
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

  const duplicateMode = req.body?.duplicate_mode === 'skip'
    ? 'skip'
    : req.body?.duplicate_mode === 'merge'
      ? 'merge'
      : req.body?.skip_duplicates === false
        ? 'merge'
        : 'merge';

  const result = importSitesBatch({
    rawSites,
    defaultCategory,
    defaultMinAge,
    defaultIsShared: true,
    duplicateMode,
    targetUserId: null,
    activateForUser: false
  });

  if (result.error) {
    return res.status(400).json({ error: result.error, errors: result.errors });
  }

  return res.status(201).json({
    created: result.insertedIds.map((id) => loadAdminSite(id)),
    updated: result.updatedIds.map((id) => loadAdminSite(id)),
    created_count: result.createdCount,
    updated_count: result.updatedCount,
    skipped_count: result.skippedCount,
    error_count: result.errors.length,
    errors: result.errors
  });
});

// PATCH /api/sites/bulk-age - Attribuer un âge minimum par lot à plusieurs sites
router.patch('/bulk-age', requireAdmin, (req, res) => {
  const siteIds = req.body?.site_ids;
  if (!Array.isArray(siteIds) || siteIds.length === 0) {
    return res.status(400).json({ error: 'Please select at least one site.' });
  }

  const parsedIds = siteIds.map(Number);
  if (parsedIds.some((id) => !Number.isInteger(id) || id <= 0)) {
    return res.status(400).json({ error: 'Invalid site IDs.' });
  }
  const uniqueIds = [...new Set(parsedIds)];

  if (req.body?.min_age === undefined) {
    return res.status(400).json({ error: 'Minimum age required (null or integer between 0 and 99).' });
  }
  const minAge = parseMinAge(req.body.min_age);
  if (Number.isNaN(minAge)) {
    return res.status(400).json({ error: 'Invalid minimum age (integer between 0 and 99).' });
  }

  const updateStmt = db.prepare('UPDATE sites SET min_age = ? WHERE id = ?');
  let updatedCount = 0;

  const runUpdate = db.transaction(() => {
    for (const id of uniqueIds) {
      const info = updateStmt.run(minAge, id);
      updatedCount += info.changes;
    }
  });
  runUpdate();

  return res.json({
    ok: true,
    updated_count: updatedCount,
    min_age: minAge
  });
});

// PATCH /api/sites/bulk - Actions par lot sur sites, flux RSS et moteurs de recherche
router.patch('/bulk', requireAdmin, (req, res) => {
  const rawSiteIds = Array.isArray(req.body?.site_ids) ? req.body.site_ids : [];
  const rawSearchIds = Array.isArray(req.body?.search_engine_ids) ? req.body.search_engine_ids : [];

  const siteIds = [...new Set(rawSiteIds.map(Number))];
  const searchIds = [...new Set(rawSearchIds.map(Number))];

  if (siteIds.some((id) => !Number.isInteger(id) || id <= 0) || searchIds.some((id) => !Number.isInteger(id) || id <= 0)) {
    return res.status(400).json({ error: 'Invalid selected IDs.' });
  }
  if (siteIds.length === 0 && searchIds.length === 0) {
    return res.status(400).json({ error: 'Please select at least one item.' });
  }

  let hasMinAge = req.body?.min_age !== undefined;
  let minAgeValue = null;
  if (hasMinAge) {
    if (req.body.min_age === 0 || req.body.min_age === '0' || req.body.min_age === null || req.body.min_age === '') {
      minAgeValue = null;
    } else {
      minAgeValue = parseMinAge(req.body.min_age);
      if (Number.isNaN(minAgeValue)) {
        return res.status(400).json({ error: 'Invalid minimum age (integer between 0 and 99).' });
      }
    }
  }

  const hasIsShared = req.body?.is_shared !== undefined;
  const isSharedValue = req.body?.is_shared ? 1 : 0;

  const addCatIds = [...new Set((Array.isArray(req.body?.add_category_ids) ? req.body.add_category_ids : []).map(Number))]
    .filter((id) => Number.isInteger(id) && id > 0);
  const removeCatIds = [...new Set((Array.isArray(req.body?.remove_category_ids) ? req.body.remove_category_ids : []).map(Number))]
    .filter((id) => Number.isInteger(id) && id > 0);

  const rawAddLangs = Array.isArray(req.body?.add_languages) ? req.body.add_languages : [];
  const rawRemoveLangs = Array.isArray(req.body?.remove_languages) ? req.body.remove_languages : [];
  const addLangs = rawAddLangs.length > 0 ? parseLanguages(rawAddLangs) : [];
  const removeLangs = rawRemoveLangs.length > 0 ? parseLanguages(rawRemoveLangs) : [];
  if (addLangs === null || removeLangs === null) {
    return res.status(400).json({ error: 'Invalid language code (2 letters expected, e.g. fr).' });
  }

  if (!hasMinAge && !hasIsShared && addCatIds.length === 0 && removeCatIds.length === 0 && addLangs.length === 0 && removeLangs.length === 0) {
    return res.status(400).json({ error: 'No changes to apply.' });
  }

  let updatedSites = 0;
  let updatedSearchEngines = 0;

  const runBulk = db.transaction(() => {
    // 1. Moteurs de recherche (âge min + visibilité uniquement)
    if (searchIds.length > 0 && (hasMinAge || hasIsShared)) {
      const seUpdates = [];
      const seParams = [];
      if (hasMinAge) {
        seUpdates.push('min_age = ?');
        seParams.push(minAgeValue);
      }
      if (hasIsShared) {
        seUpdates.push('is_shared = ?');
        seParams.push(isSharedValue);
      }
      const stmt = db.prepare(`UPDATE search_engines SET ${seUpdates.join(', ')} WHERE id = ?`);
      for (const id of searchIds) {
        updatedSearchEngines += stmt.run(...seParams, id).changes;
      }
    }

    // 2. Sites & flux RSS
    if (siteIds.length > 0) {
      const validAddCatIds = addCatIds.filter((cid) => db.prepare('SELECT id FROM categories WHERE id = ?').get(cid));
      const removeSet = new Set(removeCatIds);
      const getSiteStmt = db.prepare('SELECT id, category_id, languages FROM sites WHERE id = ?');
      const getSiteCatsStmt = db.prepare('SELECT category_id, is_primary FROM site_categories WHERE site_id = ? ORDER BY is_primary DESC, category_id ASC');
      const insertJoinStmt = db.prepare('INSERT OR IGNORE INTO site_categories (site_id, category_id, is_primary) VALUES (?, ?, ?)');
      const deleteJoinStmt = db.prepare('DELETE FROM site_categories WHERE site_id = ? AND category_id = ?');
      const deleteUserSitesStmt = db.prepare('DELETE FROM user_sites WHERE site_id = ? AND category_id = ?');
      const deleteTilePrefStmt = db.prepare("DELETE FROM user_tile_preferences WHERE item_type = 'site' AND item_id = ? AND category_id = ?");
      const promoteCatStmt = db.prepare('UPDATE site_categories SET is_primary = 1 WHERE site_id = ? AND category_id = ?');

      for (const siteId of siteIds) {
        const site = getSiteStmt.get(siteId);
        if (!site) continue;

        const siteUpdates = [];
        const siteParams = [];
        if (hasMinAge) {
          siteUpdates.push('min_age = ?');
          siteParams.push(minAgeValue);
        }
        if (hasIsShared) {
          siteUpdates.push('is_shared = ?');
          siteParams.push(isSharedValue);
        }

        if (addLangs.length > 0 || removeLangs.length > 0) {
          let currentLangs = [];
          try {
            currentLangs = JSON.parse(site.languages || '[]');
            if (!Array.isArray(currentLangs)) currentLangs = [];
          } catch {
            currentLangs = [];
          }
          const langSet = new Set(currentLangs.map((l) => String(l).toLowerCase()));
          for (const l of removeLangs) langSet.delete(l);
          for (const l of addLangs) langSet.add(l);
          siteUpdates.push('languages = ?');
          siteParams.push(JSON.stringify([...langSet]));
        }

        if (validAddCatIds.length > 0 || removeCatIds.length > 0) {
          for (const cid of removeCatIds) {
            deleteJoinStmt.run(siteId, cid);
            deleteUserSitesStmt.run(siteId, cid);
            deleteTilePrefStmt.run(siteId, cid);
          }

          let remaining = getSiteCatsStmt.all(siteId);
          for (const cid of validAddCatIds) {
            if (!removeSet.has(cid) && !remaining.some((r) => r.category_id === cid)) {
              const makePrimary = remaining.length === 0 ? 1 : 0;
              insertJoinStmt.run(siteId, cid, makePrimary);
              remaining.push({ category_id: cid, is_primary: makePrimary });
            }
          }

          remaining = getSiteCatsStmt.all(siteId);
          let nextPrimary = remaining.find((r) => r.is_primary)?.category_id ?? null;
          if (!nextPrimary && remaining.length > 0) {
            nextPrimary = remaining[0].category_id;
            promoteCatStmt.run(siteId, nextPrimary);
          }
          siteUpdates.push('category_id = ?');
          siteParams.push(nextPrimary);
        }

        if (siteUpdates.length > 0) {
          siteParams.push(siteId);
          db.prepare(`UPDATE sites SET ${siteUpdates.join(', ')} WHERE id = ?`).run(...siteParams);
          updatedSites += 1;
        }
      }
    }
  });

  runBulk();

  return res.json({
    ok: true,
    updated_sites: updatedSites,
    updated_search_engines: updatedSearchEngines
  });
});

// PATCH /api/sites/:id - Modifier un site
router.patch('/:id', async (req, res) => {
  const siteId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM sites WHERE id = ?').get(siteId);
  if (!existing) {
    return res.status(404).json({ error: 'Site not found.' });
  }
  const canEditSite =
    req.user.role === 'admin' ||
    (!req.user.parental_control && !existing.is_shared && Number(existing.owner_user_id) === req.user.id);
  if (!canEditSite) {
    return res.status(403).json({ error: 'You do not have permission to edit this site.' });
  }

  const updates = [];
  const params = [];

  if (req.body.name !== undefined) {
    const name = String(req.body.name).trim();
    if (name.length < 1 || name.length > 100) {
      return res.status(400).json({ error: 'Invalid site name.' });
    }
    updates.push('name = ?');
    params.push(name);
  }

  let effectiveUrl = existing.url || '';
  let effectiveLanUrl = existing.lan_url || null;
  let urlChanged = false;
  if (req.body.url !== undefined) {
    const hasUrl = req.body.url !== null && String(req.body.url).trim() !== '';
    const normalizedUrl = hasUrl ? normalizeAndValidateUrl(req.body.url) : '';
    if (hasUrl && !normalizedUrl) {
      return res.status(400).json({ error: 'Invalid URL (http:// or https:// required).' });
    }
    if (normalizedUrl !== (existing.url || '')) {
      effectiveUrl = normalizedUrl;
      urlChanged = true;
      updates.push('url = ?');
      params.push(normalizedUrl);
    }
  }

  if (req.body.lan_url !== undefined) {
    const hasLanUrl = req.body.lan_url !== null && String(req.body.lan_url).trim() !== '';
    const normalizedLanUrl = hasLanUrl ? normalizeAndValidateUrl(req.body.lan_url) : null;
    if (hasLanUrl && !normalizedLanUrl) {
      return res.status(400).json({ error: 'Invalid LAN URL (http:// or https:// required).' });
    }
    if (normalizedLanUrl !== (existing.lan_url || null)) {
      effectiveLanUrl = normalizedLanUrl;
      urlChanged = true;
      updates.push('lan_url = ?');
      params.push(normalizedLanUrl);
    }
  }

  if (!effectiveUrl && !effectiveLanUrl) {
    return res.status(400).json({ error: 'At least one URL (main or LAN) is required.' });
  }

  if (req.body.min_age !== undefined) {
    const minAge = parseMinAge(req.body.min_age);
    if (Number.isNaN(minAge)) {
      return res.status(400).json({ error: 'Invalid minimum age (integer between 0 and 99).' });
    }
    updates.push('min_age = ?');
    params.push(minAge);
  }

  if (req.body.languages !== undefined) {
    const languages = parseLanguages(req.body.languages);
    if (languages === null) {
      return res.status(400).json({ error: 'Invalid language list (ISO codes, e.g. fr, en).' });
    }
    updates.push('languages = ?');
    params.push(JSON.stringify(languages));
  }

  if (req.body.description !== undefined) {
    const description = parseDescription(req.body.description);
    if (description === null) {
      return res.status(400).json({ error: 'Description cannot exceed 4000 characters.' });
    }
    updates.push('description = ?');
    params.push(description);
  }

  if (req.body.is_shared !== undefined && req.user.role === 'admin') {
    const isShared = Boolean(req.body.is_shared);
    updates.push('is_shared = ?');
    params.push(isShared ? 1 : 0);
    updates.push('owner_user_id = ?');
    params.push(isShared ? null : (existing.owner_user_id || req.user.id));
  }

  if (req.body.is_rss !== undefined) {
    updates.push('is_rss = ?');
    params.push(req.body.is_rss ? 1 : 0);
  }

  const hasCategoryUpdate =
    req.body.category_ids !== undefined ||
    req.body.categories !== undefined ||
    req.body.category !== undefined;
  let resolvedCats = null;
  if (hasCategoryUpdate) {
    resolvedCats = resolveSiteCategoriesFromRequest(req.user, req.body, existing.owner_user_id || req.user.id);
    if (resolvedCats.error) {
      return res.status(resolvedCats.status || 400).json({ error: resolvedCats.error });
    }
  }

  let newLargeIconFile;
  let newSmallIconFile;
  let newScreenshotFile;
  const filesToDeleteAfterCommit = [];

  try {
    newLargeIconFile = await applySiteIconPatch(
      req.body, 'large_icon', 'large_icon_file', existing.large_icon_file,
      saveLargeIcon, updates, params, filesToDeleteAfterCommit
    );
    newSmallIconFile = await applySiteIconPatch(
      req.body, 'small_icon', 'small_icon_file', existing.small_icon_file,
      saveSmallIcon, updates, params, filesToDeleteAfterCommit
    );

    if (req.body.screenshot_data) {
      newScreenshotFile = saveScreenshotFromDataUrl(req.body.screenshot_data);
      updates.push('screenshot_file = ?');
      params.push(newScreenshotFile);
      if (existing.screenshot_file) filesToDeleteAfterCommit.push(['screenshot', existing.screenshot_file]);
    } else if (req.body.remove_screenshot) {
      updates.push('screenshot_file = ?');
      params.push(null);
      if (existing.screenshot_file) filesToDeleteAfterCommit.push(['screenshot', existing.screenshot_file]);
    }
  } catch (err) {
    deleteMediaFile('icon', newLargeIconFile);
    deleteMediaFile('icon', newSmallIconFile);
    deleteMediaFile('screenshot', newScreenshotFile);
    return res.status(err.status || 400).json({ error: err.message });
  }

  if (urlChanged || req.body.refresh_favicon) {
    const faviconFile = await fetchAndCacheFavicon(effectiveUrl || effectiveLanUrl, {
      forceRefresh: Boolean(req.body.refresh_favicon)
    });
    updates.push('favicon_file = ?');
    params.push(faviconFile);
  }

  try {
    const updateTx = db.transaction(() => {
      if (resolvedCats) {
        const oldRows = db.prepare('SELECT category_id, is_primary FROM site_categories WHERE site_id = ?').all(siteId);
        const oldPrimaryId = oldRows.find((r) => r.is_primary)?.category_id ?? existing.category_id;

        const catRecords = buildSiteCategoryRecords(resolvedCats);

        const nextPrimaryCat = catRecords.length > 0
          ? (catRecords.find((r) => r.isPrimary)?.category || catRecords[0].category)
          : null;
        const nextIdsSet = new Set(catRecords.map((r) => r.category.id));

        if (nextPrimaryCat && oldPrimaryId && !nextIdsSet.has(oldPrimaryId)) {
          db.prepare('UPDATE OR IGNORE user_sites SET category_id = ? WHERE site_id = ? AND category_id = ?')
            .run(nextPrimaryCat.id, siteId, oldPrimaryId);
        }

        for (const old of oldRows) {
          if (!nextIdsSet.has(old.category_id)) {
            db.prepare('DELETE FROM user_sites WHERE site_id = ? AND category_id = ?').run(siteId, old.category_id);
            db.prepare("DELETE FROM user_tile_preferences WHERE item_type = 'site' AND item_id = ? AND category_id = ?")
              .run(siteId, old.category_id);
          }
        }

        db.prepare('DELETE FROM site_categories WHERE site_id = ?').run(siteId);
        if (catRecords.length > 0) {
          const insertJoin = db.prepare('INSERT INTO site_categories (site_id, category_id, is_primary) VALUES (?, ?, ?)');
          for (const rec of catRecords) {
            insertJoin.run(siteId, rec.category.id, rec.isPrimary ? 1 : 0);
          }
        }

        updates.push('category_id = ?');
        params.push(nextPrimaryCat ? nextPrimaryCat.id : null);
      }

      if (updates.length > 0) {
        params.push(siteId);
        db.prepare(`UPDATE sites SET ${updates.join(', ')} WHERE id = ?`).run(...params);
      }
    });

    updateTx();

    for (const [type, file] of filesToDeleteAfterCommit) {
      deleteMediaFile(type, file);
    }
  } catch (err) {
    deleteMediaFile('icon', newLargeIconFile);
    deleteMediaFile('icon', newSmallIconFile);
    deleteMediaFile('screenshot', newScreenshotFile);
    throw err;
  }

  return res.json({ site: loadAdminSite(siteId) });
});

// DELETE /api/sites/:id - Supprimer un site (retiré aussi des sélections des utilisateurs)
router.delete('/:id', (req, res) => {
  const siteId = Number(req.params.id);
  const existing = db.prepare('SELECT id, is_shared, owner_user_id, large_icon_file, small_icon_file, screenshot_file FROM sites WHERE id = ?').get(siteId);
  if (!existing) {
    return res.status(404).json({ error: 'Site not found.' });
  }
  const canDeleteSite =
    req.user.role === 'admin' ||
    (!req.user.parental_control && !existing.is_shared && Number(existing.owner_user_id) === req.user.id);
  if (!canDeleteSite) {
    return res.status(403).json({ error: 'You do not have permission to delete this site.' });
  }

  db.transaction(() => {
    db.prepare("DELETE FROM user_tile_preferences WHERE item_type = 'site' AND item_id = ?").run(siteId);
    db.prepare('DELETE FROM sites WHERE id = ?').run(siteId);
  })();

  deleteMediaFile('icon', existing.large_icon_file);
  deleteMediaFile('icon', existing.small_icon_file);
  deleteMediaFile('screenshot', existing.screenshot_file);

  return res.json({ ok: true });
});

module.exports = router;
