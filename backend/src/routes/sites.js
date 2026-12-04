const express = require('express');
const {
  db,
  serializeSite,
  getUserAge,
  isAllowed,
  parseMinAge,
  parseLanguages,
  parseDescription
} = require('../db');
const { requireAuth, requireAdmin, canEditTargetUser } = require('../middleware/auth');
const { fetchAndCacheFavicon } = require('../services/favicon');
const { saveLargeIcon, saveScreenshotFromDataUrl, deleteMediaFile } = require('../services/media');

const router = express.Router();

router.use(requireAuth);

function normalizeAndValidateUrl(rawUrl) {
  let trimmed = String(rawUrl || '').trim();
  if (!trimmed) return null;

  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed)) {
    trimmed = `https://${trimmed}`;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function normalizeUrlKey(normalizedUrl) {
  return String(normalizedUrl || '').replace(/\/+$/, '').toLowerCase();
}

function fetchFaviconsInBackground(insertedSites) {
  if (!Array.isArray(insertedSites) || insertedSites.length === 0) return;

  const CONCURRENCY = 5;
  let nextIndex = 0;
  const updateStmt = db.prepare('UPDATE sites SET favicon_file = ? WHERE id = ?');

  async function worker() {
    while (nextIndex < insertedSites.length) {
      const idx = nextIndex;
      nextIndex += 1;
      const item = insertedSites[idx];
      try {
        const faviconFile = await fetchAndCacheFavicon(item.url);
        if (faviconFile) {
          updateStmt.run(faviconFile, item.id);
        }
      } catch {
        // Ignorer les erreurs réseau en arrière-plan
      }
    }
  }

  const workerCount = Math.min(CONCURRENCY, insertedSites.length);
  for (let i = 0; i < workerCount; i += 1) {
    worker();
  }
}

function findOrCreateSharedCategory(rawName) {
  const name = String(rawName || '').trim();
  const existing = db
    .prepare('SELECT * FROM categories WHERE is_shared = 1 AND name = ? COLLATE NOCASE')
    .get(name);
  if (existing) return existing;

  const { maxPos } = db
    .prepare('SELECT COALESCE(MAX(position), -1) AS maxPos FROM categories WHERE is_shared = 1')
    .get();

  const info = db.prepare(`
    INSERT INTO categories (user_id, name, icon, is_shared, position)
    VALUES (NULL, ?, '', 1, ?)
  `).run(name, Number(maxPos) + 1);

  return db.prepare('SELECT * FROM categories WHERE id = ?').get(info.lastInsertRowid);
}

function validateCategoryName(rawName) {
  const name = String(rawName || '').trim();
  return name.length >= 1 && name.length <= 60 ? name : null;
}

function resolveSiteCategoriesInput(body) {
  let rawNames = [];
  if (Array.isArray(body?.categories)) {
    rawNames = body.categories;
  } else if (typeof body?.categories === 'string') {
    rawNames = body.categories.split(',').map((s) => s.trim()).filter(Boolean);
  } else if (body?.category !== undefined) {
    rawNames = [body.category];
  }

  const seen = new Set();
  const names = [];
  for (const raw of rawNames) {
    const valid = validateCategoryName(raw);
    if (!valid) {
      return { error: 'Chaque catégorie doit contenir entre 1 et 60 caractères.' };
    }
    const key = valid.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      names.push(valid);
    }
  }

  if (names.length === 0 || names.length > 20) {
    return { error: 'Veuillez sélectionner entre 1 et 20 catégories.' };
  }

  let primaryName = null;
  if (body?.primary_category === null) {
    primaryName = null;
  } else if (body?.primary_category !== undefined && String(body.primary_category).trim() !== '') {
    const validPrimary = validateCategoryName(body.primary_category);
    if (!validPrimary) {
      return { error: 'La catégorie principale est invalide.' };
    }
    const existingMatch = names.find((n) => n.toLowerCase() === validPrimary.toLowerCase());
    if (existingMatch) {
      primaryName = existingMatch;
    } else {
      names.unshift(validPrimary);
      primaryName = validPrimary;
    }
  } else {
    primaryName = names[0];
  }

  return { names, primaryName };
}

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

// ---------------------------------------------------------------------------
// Routes utilisateur : sélection des sites visibles
// ---------------------------------------------------------------------------

// GET /api/sites/available?userId=X - Sites du catalogue accessibles au profil, groupés par catégorie
router.get('/available', (req, res) => {
  let targetUserId = req.user.id;

  if (req.query.userId !== undefined && Number(req.query.userId) !== req.user.id) {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Accès refusé.' });
    }
    targetUserId = Number(req.query.userId);
  }

  const targetUser = db.prepare('SELECT * FROM users WHERE id = ?').get(targetUserId);
  if (!targetUser) {
    return res.status(404).json({ error: 'Profil cible introuvable.' });
  }

  const age = getUserAge(targetUser);
  const selectedPairs = new Set(
    db.prepare('SELECT category_id, site_id FROM user_sites WHERE user_id = ?')
      .all(targetUserId)
      .map((r) => `${r.category_id}:${r.site_id}`)
  );

  const rssOnly = req.query.rss === '1' ? 1 : req.query.rss === 'all' ? null : 0;
  const rssClause = rssOnly === null ? '' : 'AND s.is_rss = ?';
  const queryParams = rssOnly === null ? [targetUserId] : [targetUserId, rssOnly];

  const rows = db.prepare(`
    SELECT s.*, sc.category_id AS join_category_id,
           c.name AS category_name, c.icon AS category_icon, c.color AS category_color,
           c.min_age AS category_min_age, c.position AS category_position
    FROM site_categories sc
    JOIN sites s ON s.id = sc.site_id
    JOIN categories c ON c.id = sc.category_id
    WHERE c.is_shared = 1 AND (s.is_shared = 1 OR s.owner_user_id = ?) ${rssClause}
    ORDER BY c.position ASC, c.id ASC, s.name COLLATE NOCASE ASC
  `).all(...queryParams);

  const metaMap = loadSiteCategoriesMap();
  const byCategory = new Map();
  const allSitesMap = new Map();

  for (const row of rows) {
    const meta = metaMap.get(row.id) || { categories: [], primaryCategoryId: null, primaryCategory: null };
    const defaultCatMinAge = meta.primaryCategory ? meta.primaryCategory.min_age : row.category_min_age;
    const minAge = row.min_age !== null ? row.min_age : defaultCatMinAge;
    if (!isAllowed(age, minAge)) continue;

    const serialized = serializeSite(row, defaultCatMinAge, {
      categories: meta.categories.map(({ min_age, ...rest }) => rest),
      primaryCategoryId: meta.primaryCategoryId
    });

    if (!allSitesMap.has(row.id)) {
      allSitesMap.set(row.id, serialized);
    }

    const catId = row.join_category_id;
    if (!byCategory.has(catId)) {
      byCategory.set(catId, {
        id: catId,
        name: row.category_name,
        icon: row.category_icon || '',
        color: row.category_color || '',
        sites: []
      });
    }

    byCategory.get(catId).sites.push({
      ...serialized,
      selected: selectedPairs.has(`${catId}:${row.id}`)
    });
  }

  const allSites = [...allSitesMap.values()].sort((a, b) => a.name.localeCompare(b.name, 'fr'));

  return res.json({ categories: [...byCategory.values()], sites: allSites, targetUserId });
});

// PUT /api/sites/selection - Définit les sites visibles d'une catégorie pour un profil
router.put('/selection', (req, res) => {
  const categoryId = Number(req.body?.category_id);
  const siteIds = req.body?.site_ids;
  const targetUserId =
    req.body?.user_id !== undefined && req.body?.user_id !== null
      ? Number(req.body.user_id)
      : req.user.id;

  if (!Number.isInteger(categoryId) || categoryId <= 0) {
    return res.status(400).json({ error: 'Catégorie invalide.' });
  }
  if (!Array.isArray(siteIds) || siteIds.some((id) => !Number.isInteger(Number(id)))) {
    return res.status(400).json({ error: 'Liste de sites invalide.' });
  }
  if (!canEditTargetUser(req.user, targetUserId)) {
    return res.status(403).json({ error: 'Vous n’avez pas la permission de modifier ce profil.' });
  }

  const targetUser = db.prepare('SELECT * FROM users WHERE id = ?').get(targetUserId);
  if (!targetUser) {
    return res.status(404).json({ error: 'Profil cible introuvable.' });
  }

  const category = db.prepare('SELECT * FROM categories WHERE id = ?').get(categoryId);
  if (!category) {
    return res.status(404).json({ error: 'Catégorie introuvable.' });
  }
  if (!category.is_shared && Number(category.user_id) !== targetUserId) {
    return res.status(403).json({ error: 'Cette carte n’appartient pas à ce profil.' });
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
    return res.status(400).json({ error: 'Un ou plusieurs sites ne sont pas disponibles pour ce profil.' });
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
  });
  saveTx();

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
    return res.status(400).json({ error: 'Catégorie invalide.' });
  }
  if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
    return res.status(400).json({ error: 'Liste ordered_site_ids invalide.' });
  }
  const siteIds = orderedIds.map(Number);
  if (siteIds.some((id) => !Number.isInteger(id) || id <= 0)) {
    return res.status(400).json({ error: 'Identifiants de sites invalides.' });
  }
  if (!canEditTargetUser(req.user, targetUserId)) {
    return res.status(403).json({ error: 'Vous n’avez pas la permission de modifier ce profil.' });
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
      error: 'Votre profil est soumis au contrôle parental et ne peut pas créer de sites.'
    });
  }

  const name = String(req.body?.name || '').trim();
  const normalizedUrl = normalizeAndValidateUrl(req.body?.url);
  const minAge = parseMinAge(req.body?.min_age);
  const languages = parseLanguages(req.body?.languages);
  const description = parseDescription(req.body?.description);
  const isShared = req.body?.is_shared === undefined ? true : Boolean(req.body.is_shared);
  const isRss = Boolean(req.body?.is_rss);
  const targetUserId =
    req.user.role === 'admin' && req.body?.user_id !== undefined && req.body?.user_id !== null
      ? Number(req.body.user_id)
      : req.user.id;
  const ownerUserId = isShared ? null : targetUserId;

  if (!isShared && (!Number.isInteger(ownerUserId) || ownerUserId <= 0)) {
    return res.status(400).json({ error: 'Profil cible invalide.' });
  }
  if (name.length < 1 || name.length > 100) {
    return res.status(400).json({ error: 'Le nom du site doit contenir entre 1 et 100 caractères.' });
  }
  if (!normalizedUrl) {
    return res.status(400).json({ error: 'URL invalide (http:// ou https:// requis).' });
  }
  if (Number.isNaN(minAge)) {
    return res.status(400).json({ error: 'Âge minimum invalide (entier entre 0 et 99).' });
  }
  if (languages === null) {
    return res.status(400).json({ error: 'Liste de langues invalide (codes ISO ex: fr, en).' });
  }
  if (description === null) {
    return res.status(400).json({ error: 'La description ne peut pas dépasser 4000 caractères.' });
  }

  const catResolution = resolveSiteCategoriesInput(req.body);
  if (catResolution.error) {
    return res.status(400).json({ error: catResolution.error });
  }

  let largeIconFile = null;
  let screenshotFile = null;

  try {
    if (req.body?.large_icon_data) {
      largeIconFile = await saveLargeIcon({ dataUrl: req.body.large_icon_data });
    } else if (req.body?.large_icon_url) {
      largeIconFile = await saveLargeIcon({ url: req.body.large_icon_url });
    }

    if (req.body?.screenshot_data) {
      screenshotFile = saveScreenshotFromDataUrl(req.body.screenshot_data);
    }
  } catch (err) {
    deleteMediaFile('icon', largeIconFile);
    deleteMediaFile('screenshot', screenshotFile);
    return res.status(err.status || 400).json({ error: err.message });
  }

  const faviconFile = await fetchAndCacheFavicon(normalizedUrl);

  try {
    const siteId = db.transaction(() => {
      const catRecords = catResolution.names.map((catName) => ({
        category: findOrCreateSharedCategory(catName),
        isPrimary:
          catResolution.primaryName !== null &&
          catName.toLowerCase() === catResolution.primaryName.toLowerCase()
      }));

      const primaryCat = catRecords.find((r) => r.isPrimary)?.category || catRecords[0].category;

      const info = db.prepare(`
        INSERT INTO sites (category_id, name, url, min_age, favicon_file, languages, description, large_icon_file, screenshot_file, is_shared, is_rss, owner_user_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        primaryCat.id,
        name,
        normalizedUrl,
        minAge === undefined ? null : minAge,
        faviconFile,
        JSON.stringify(languages || []),
        description || '',
        largeIconFile,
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

      return Number(info.lastInsertRowid);
    })();

    return res.status(201).json({ site: loadAdminSite(siteId) });
  } catch (err) {
    deleteMediaFile('icon', largeIconFile);
    deleteMediaFile('screenshot', screenshotFile);
    throw err;
  }
});

// ---------------------------------------------------------------------------
// Routes administrateur : gestion du catalogue
// ---------------------------------------------------------------------------
router.use(requireAdmin);

// GET /api/sites - Catalogue complet + catégories partagées triées par fréquence d'utilisation
router.get('/', (req, res) => {
  const siteRows = db.prepare('SELECT * FROM sites ORDER BY name COLLATE NOCASE ASC').all();
  const metaMap = loadSiteCategoriesMap();

  const categoryRows = db.prepare(`
    SELECT c.id, c.name, c.icon, c.color, c.min_age,
           (SELECT COUNT(DISTINCT sc.site_id) FROM site_categories sc WHERE sc.category_id = c.id) AS site_count
    FROM categories c
    WHERE c.is_shared = 1
    ORDER BY site_count DESC, c.name COLLATE NOCASE ASC
  `).all();

  const serializedSites = siteRows
    .map((row) => serializeAdminSiteRow(row, metaMap.get(row.id)))
    .sort((a, b) => a.category_name.localeCompare(b.category_name, 'fr') || a.name.localeCompare(b.name, 'fr'));

  return res.json({
    sites: serializedSites,
    categories: categoryRows.map((c) => ({
      id: c.id,
      name: c.name,
      icon: c.icon || '',
      color: c.color || '',
      min_age: c.min_age,
      site_count: c.site_count
    }))
  });
});

// POST /api/sites/bulk - Importer un lot de sites depuis un fichier JSON
router.post('/bulk', (req, res) => {
  const rawSites = req.body?.sites;
  if (!Array.isArray(rawSites) || rawSites.length === 0 || rawSites.length > 1000) {
    return res.status(400).json({
      error: 'La liste de sites doit contenir entre 1 et 1000 entrées.'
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

  const skipDuplicates = req.body?.skip_duplicates !== false;

  const existingKeys = new Set(
    db
      .prepare('SELECT url FROM sites')
      .all()
      .map((r) => normalizeUrlKey(normalizeAndValidateUrl(r.url) || r.url))
  );

  const validItems = [];
  const errors = [];
  let skippedCount = 0;

  rawSites.forEach((item, index) => {
    if (!item || typeof item !== 'object') {
      errors.push({ index, name: '', url: '', error: 'Entrée invalide.' });
      return;
    }

    const rawUrl = item.url ?? item.href ?? item.link ?? '';
    const normalizedUrl = normalizeAndValidateUrl(rawUrl);
    if (!normalizedUrl) {
      errors.push({
        index,
        name: String(item.name ?? item.nom ?? item.title ?? '').trim(),
        url: String(rawUrl),
        error: 'URL invalide (http:// ou https:// requis).'
      });
      return;
    }

    let name = String(item.name ?? item.nom ?? item.title ?? '').trim();
    if (!name) {
      name = new URL(normalizedUrl).hostname.replace(/^www\./, '');
    }
    if (name.length < 1 || name.length > 100) {
      errors.push({ index, name, url: normalizedUrl, error: 'Le nom doit contenir entre 1 et 100 caractères.' });
      return;
    }

    const catResolution = resolveSiteCategoriesInput({
      categories: item.categories ?? item.tags,
      category: item.categories || item.tags ? undefined : (item.category ?? item.categorie ?? defaultCategory ?? ''),
      primary_category: item.primary_category
    });
    if (catResolution.error) {
      errors.push({ index, name, url: normalizedUrl, error: catResolution.error });
      return;
    }

    const rawMinAge = item.min_age ?? item.age_min ?? item.age;
    const minAge =
      rawMinAge !== undefined
        ? parseMinAge(rawMinAge)
        : defaultMinAge === undefined
          ? null
          : defaultMinAge;

    if (Number.isNaN(minAge)) {
      errors.push({ index, name, url: normalizedUrl, error: 'Âge minimum invalide (entier entre 0 et 99).' });
      return;
    }

    const languages = parseLanguages(item.languages ?? item.langues ?? item.lang ?? []);
    if (languages === null) {
      errors.push({ index, name, url: normalizedUrl, error: 'Langues invalides.' });
      return;
    }

    const description = parseDescription(item.description ?? '');
    if (description === null) {
      errors.push({ index, name, url: normalizedUrl, error: 'Description trop longue.' });
      return;
    }

    const urlKey = normalizeUrlKey(normalizedUrl);
    if (skipDuplicates && existingKeys.has(urlKey)) {
      skippedCount += 1;
      return;
    }
    existingKeys.add(urlKey);

    validItems.push({
      name,
      url: normalizedUrl,
      categoryNames: catResolution.names,
      primaryName: catResolution.primaryName,
      minAge: minAge === undefined ? null : minAge,
      languages: languages || [],
      description: description || ''
    });
  });

  if (validItems.length === 0 && errors.length > 0 && skippedCount === 0) {
    return res.status(400).json({ error: 'Aucun site valide à importer.', errors });
  }

  const categoryCache = new Map();
  const insertStmt = db.prepare(`
    INSERT INTO sites (category_id, name, url, min_age, favicon_file, languages, description)
    VALUES (?, ?, ?, ?, NULL, ?, ?)
  `);
  const insertJoinStmt = db.prepare(`
    INSERT OR IGNORE INTO site_categories (site_id, category_id, is_primary)
    VALUES (?, ?, ?)
  `);

  const inserted = [];
  const runInsert = db.transaction(() => {
    for (const item of validItems) {
      const catRecords = item.categoryNames.map((catName) => {
        const catKey = catName.toLowerCase();
        let category = categoryCache.get(catKey);
        if (!category) {
          category = findOrCreateSharedCategory(catName);
          categoryCache.set(catKey, category);
        }
        return {
          category,
          isPrimary: item.primaryName !== null && catKey === item.primaryName.toLowerCase()
        };
      });

      const primaryCat = catRecords.find((r) => r.isPrimary)?.category || catRecords[0].category;
      const info = insertStmt.run(
        primaryCat.id,
        item.name,
        item.url,
        item.minAge,
        JSON.stringify(item.languages),
        item.description
      );
      const siteId = Number(info.lastInsertRowid);
      for (const rec of catRecords) {
        insertJoinStmt.run(siteId, rec.category.id, rec.isPrimary ? 1 : 0);
      }
      inserted.push({ id: siteId, url: item.url });
    }
  });
  runInsert();

  fetchFaviconsInBackground(inserted);

  return res.status(201).json({
    created: inserted.map((i) => loadAdminSite(i.id)),
    created_count: inserted.length,
    skipped_count: skippedCount,
    error_count: errors.length,
    errors
  });
});

// PATCH /api/sites/bulk-age - Attribuer un âge minimum par lot à plusieurs sites
router.patch('/bulk-age', (req, res) => {
  const siteIds = req.body?.site_ids;
  if (!Array.isArray(siteIds) || siteIds.length === 0) {
    return res.status(400).json({ error: 'Veuillez sélectionner au moins un site.' });
  }

  const parsedIds = siteIds.map(Number);
  if (parsedIds.some((id) => !Number.isInteger(id) || id <= 0)) {
    return res.status(400).json({ error: 'Identifiants de sites invalides.' });
  }
  const uniqueIds = [...new Set(parsedIds)];

  if (req.body?.min_age === undefined) {
    return res.status(400).json({ error: 'Âge minimum requis (null ou entier entre 0 et 99).' });
  }
  const minAge = parseMinAge(req.body.min_age);
  if (Number.isNaN(minAge)) {
    return res.status(400).json({ error: 'Âge minimum invalide (entier entre 0 et 99).' });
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

// PATCH /api/sites/:id - Modifier un site
router.patch('/:id', async (req, res) => {
  const siteId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM sites WHERE id = ?').get(siteId);
  if (!existing) {
    return res.status(404).json({ error: 'Site introuvable.' });
  }

  const updates = [];
  const params = [];

  if (req.body.name !== undefined) {
    const name = String(req.body.name).trim();
    if (name.length < 1 || name.length > 100) {
      return res.status(400).json({ error: 'Nom de site invalide.' });
    }
    updates.push('name = ?');
    params.push(name);
  }

  let effectiveUrl = existing.url;
  let urlChanged = false;
  if (req.body.url !== undefined) {
    const normalizedUrl = normalizeAndValidateUrl(req.body.url);
    if (!normalizedUrl) {
      return res.status(400).json({ error: 'URL invalide (http:// ou https:// requis).' });
    }
    if (normalizedUrl !== existing.url) {
      effectiveUrl = normalizedUrl;
      urlChanged = true;
      updates.push('url = ?');
      params.push(normalizedUrl);
    }
  }

  if (req.body.min_age !== undefined) {
    const minAge = parseMinAge(req.body.min_age);
    if (Number.isNaN(minAge)) {
      return res.status(400).json({ error: 'Âge minimum invalide (entier entre 0 et 99).' });
    }
    updates.push('min_age = ?');
    params.push(minAge);
  }

  if (req.body.languages !== undefined) {
    const languages = parseLanguages(req.body.languages);
    if (languages === null) {
      return res.status(400).json({ error: 'Liste de langues invalide (codes ISO ex: fr, en).' });
    }
    updates.push('languages = ?');
    params.push(JSON.stringify(languages));
  }

  if (req.body.description !== undefined) {
    const description = parseDescription(req.body.description);
    if (description === null) {
      return res.status(400).json({ error: 'La description ne peut pas dépasser 4000 caractères.' });
    }
    updates.push('description = ?');
    params.push(description);
  }

  if (req.body.is_shared !== undefined) {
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

  const hasCategoryUpdate = req.body.categories !== undefined || req.body.category !== undefined;
  let catResolution = null;
  if (hasCategoryUpdate) {
    catResolution = resolveSiteCategoriesInput(req.body);
    if (catResolution.error) {
      return res.status(400).json({ error: catResolution.error });
    }
  }

  let newLargeIconFile;
  let newScreenshotFile;
  const filesToDeleteAfterCommit = [];

  try {
    if (req.body.large_icon_data) {
      newLargeIconFile = await saveLargeIcon({ dataUrl: req.body.large_icon_data });
      updates.push('large_icon_file = ?');
      params.push(newLargeIconFile);
      if (existing.large_icon_file) filesToDeleteAfterCommit.push(['icon', existing.large_icon_file]);
    } else if (req.body.large_icon_url) {
      newLargeIconFile = await saveLargeIcon({ url: req.body.large_icon_url });
      updates.push('large_icon_file = ?');
      params.push(newLargeIconFile);
      if (existing.large_icon_file) filesToDeleteAfterCommit.push(['icon', existing.large_icon_file]);
    } else if (req.body.remove_large_icon) {
      updates.push('large_icon_file = ?');
      params.push(null);
      if (existing.large_icon_file) filesToDeleteAfterCommit.push(['icon', existing.large_icon_file]);
    }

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
    deleteMediaFile('screenshot', newScreenshotFile);
    return res.status(err.status || 400).json({ error: err.message });
  }

  if (urlChanged || req.body.refresh_favicon) {
    const faviconFile = await fetchAndCacheFavicon(effectiveUrl, {
      forceRefresh: Boolean(req.body.refresh_favicon)
    });
    updates.push('favicon_file = ?');
    params.push(faviconFile);
  }

  try {
    const updateTx = db.transaction(() => {
      if (catResolution) {
        const oldRows = db.prepare('SELECT category_id, is_primary FROM site_categories WHERE site_id = ?').all(siteId);
        const oldPrimaryId = oldRows.find((r) => r.is_primary)?.category_id ?? existing.category_id;

        const catRecords = catResolution.names.map((catName) => ({
          category: findOrCreateSharedCategory(catName),
          isPrimary:
            catResolution.primaryName !== null &&
            catName.toLowerCase() === catResolution.primaryName.toLowerCase()
        }));

        const nextPrimaryCat = catRecords.find((r) => r.isPrimary)?.category || catRecords[0].category;
        const nextIdsSet = new Set(catRecords.map((r) => r.category.id));

        if (oldPrimaryId && !nextIdsSet.has(oldPrimaryId)) {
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
        const insertJoin = db.prepare('INSERT INTO site_categories (site_id, category_id, is_primary) VALUES (?, ?, ?)');
        for (const rec of catRecords) {
          insertJoin.run(siteId, rec.category.id, rec.isPrimary ? 1 : 0);
        }

        updates.push('category_id = ?');
        params.push(nextPrimaryCat.id);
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
    deleteMediaFile('screenshot', newScreenshotFile);
    throw err;
  }

  return res.json({ site: loadAdminSite(siteId) });
});

// DELETE /api/sites/:id - Supprimer un site (retiré aussi des sélections des utilisateurs)
router.delete('/:id', (req, res) => {
  const siteId = Number(req.params.id);
  const existing = db.prepare('SELECT id, large_icon_file, screenshot_file FROM sites WHERE id = ?').get(siteId);
  if (!existing) {
    return res.status(404).json({ error: 'Site introuvable.' });
  }

  db.transaction(() => {
    db.prepare("DELETE FROM user_tile_preferences WHERE item_type = 'site' AND item_id = ?").run(siteId);
    db.prepare('DELETE FROM sites WHERE id = ?').run(siteId);
  })();

  deleteMediaFile('icon', existing.large_icon_file);
  deleteMediaFile('screenshot', existing.screenshot_file);

  return res.json({ ok: true });
});

module.exports = router;
