const {
  db,
  parseMinAge,
  parseLanguages,
  parseDescription,
  safeJsonParseArray,
  ensureDefaultTab
} = require('../db');
const { fetchAndCacheFavicon } = require('./favicon');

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

function validateCategoryName(rawName) {
  const name = String(rawName || '').trim();
  return name.length >= 1 && name.length <= 60 ? name : null;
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

  if (names.length === 0 || names.length > 50) {
    return { error: 'Veuillez sélectionner entre 1 et 50 catégories.' };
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

function parseIsShared(rawValue, defaultIsShared) {
  if (rawValue === undefined || rawValue === null || rawValue === '') {
    return Boolean(defaultIsShared);
  }
  if (typeof rawValue === 'boolean') return rawValue;
  if (typeof rawValue === 'number') return rawValue !== 0;
  const str = String(rawValue).trim().toLowerCase();
  if (['true', '1', 'yes', 'oui', 'shared', 'partage', 'partagé'].includes(str)) return true;
  if (['false', '0', 'no', 'non', 'private', 'prive', 'privé'].includes(str)) return false;
  return Boolean(defaultIsShared);
}

function parseTabsList(item) {
  const raw = item?.tabs ?? item?.tab;
  const list = Array.isArray(raw)
    ? raw
    : typeof raw === 'string'
      ? raw.split(',')
      : [];
  const seen = new Set();
  const result = [];
  for (const entry of list) {
    const name = String(entry || '').trim().slice(0, 40);
    if (!name) continue;
    const key = name.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(name);
    }
  }
  return result;
}

function pickFilledThenExisting(existingVal, newVal) {
  const existingStr = String(existingVal ?? '').trim();
  if (existingStr !== '') return existingVal;
  const newStr = String(newVal ?? '').trim();
  if (newStr !== '') return newVal;
  return existingVal ?? '';
}

function mergeMinAges(existingAge, newAge) {
  const a = existingAge === null || existingAge === undefined ? null : Number(existingAge);
  const b = newAge === null || newAge === undefined ? null : Number(newAge);
  if (a !== null && b !== null) return Math.max(a, b);
  return a !== null ? a : b;
}

function mergeUniqueStrings(existingList, newList, { lowercase = false } = {}) {
  const seen = new Set();
  const result = [];
  for (const raw of [...(existingList || []), ...(newList || [])]) {
    const val = lowercase ? String(raw || '').trim().toLowerCase() : String(raw || '').trim();
    if (!val) continue;
    const key = val.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(val);
    }
  }
  return result;
}

/**
 * Fusionne deux descriptions/métadonnées de site selon les règles de priorité :
 * - Partagé entre Partagé et Privé
 * - L'âge minimum le plus grand
 * - Toutes les catégories
 * - Toutes les langues
 * - Les champs remplis vs les vides, puis les champs existants vs nouveaux
 */
function mergeSiteRecords(existing, incoming) {
  const mergedCategories = mergeUniqueStrings(existing.categoryNames, incoming.categoryNames);
  const mergedLanguages = mergeUniqueStrings(existing.languages, incoming.languages, { lowercase: true });
  const mergedTabs = mergeUniqueStrings(existing.tabs, incoming.tabs);
  const mergedIsShared = Boolean(existing.isShared) || Boolean(incoming.isShared);

  return {
    ...existing,
    name: pickFilledThenExisting(existing.name, incoming.name),
    url: pickFilledThenExisting(existing.url, incoming.url),
    description: pickFilledThenExisting(existing.description, incoming.description),
    minAge: mergeMinAges(existing.minAge, incoming.minAge),
    categoryNames: mergedCategories,
    primaryName: existing.primaryName || incoming.primaryName || mergedCategories[0] || null,
    languages: mergedLanguages,
    isShared: mergedIsShared,
    ownerUserId: mergedIsShared ? null : (existing.ownerUserId ?? incoming.ownerUserId ?? null),
    isRss: Boolean(existing.isRss) || Boolean(incoming.isRss),
    maxItems: existing.maxItems || incoming.maxItems || 15,
    tabs: mergedTabs
  };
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

function loadExistingSitesByUrlKey(targetUserId = null) {
  const siteRows = targetUserId
    ? db.prepare('SELECT * FROM sites WHERE is_shared = 1 OR owner_user_id = ?').all(targetUserId)
    : db.prepare('SELECT * FROM sites').all();

  const catRows = db.prepare(`
    SELECT sc.site_id, sc.is_primary, c.name
    FROM site_categories sc
    JOIN categories c ON c.id = sc.category_id
    ORDER BY sc.is_primary DESC, c.position ASC, c.id ASC
  `).all();

  const catsBySiteId = new Map();
  for (const r of catRows) {
    if (!catsBySiteId.has(r.site_id)) {
      catsBySiteId.set(r.site_id, { names: [], primaryName: null });
    }
    const entry = catsBySiteId.get(r.site_id);
    entry.names.push(r.name);
    if (r.is_primary && !entry.primaryName) {
      entry.primaryName = r.name;
    }
  }

  const map = new Map();
  for (const row of siteRows) {
    const normalizedUrl = normalizeAndValidateUrl(row.url) || row.url;
    const key = normalizeUrlKey(normalizedUrl);
    const catMeta = catsBySiteId.get(row.id) || { names: [], primaryName: null };
    const record = {
      id: row.id,
      name: row.name || '',
      url: row.url,
      categoryNames: catMeta.names,
      primaryName: catMeta.primaryName || catMeta.names[0] || null,
      minAge: row.min_age === undefined ? null : row.min_age,
      languages: safeJsonParseArray(row.languages),
      description: row.description || '',
      isShared: row.is_shared === undefined ? true : Boolean(row.is_shared),
      ownerUserId: row.owner_user_id ?? null,
      isRss: Boolean(row.is_rss),
      hasFavicon: Boolean(row.favicon_file),
      maxItems: 15,
      tabs: []
    };

    if (!map.has(key)) {
      map.set(key, record);
    }
  }
  return map;
}

/**
 * Importe un lot de sites/flux RSS avec dédoublonnage par URL et fusion de conflits.
 */
function importSitesBatch({
  rawSites,
  defaultCategory = null,
  defaultMinAge = null,
  defaultIsShared = true,
  duplicateMode = 'merge', // 'merge' | 'skip'
  targetUserId = null,
  activateForUser = false
}) {
  const existingMap = loadExistingSitesByUrlKey(targetUserId);
  const seenInBatch = new Map(); // urlKey -> parsed/merged item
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

    const rawCats = item.categories ?? item.tags;
    const hasCats = Array.isArray(rawCats) ? rawCats.length > 0 : Boolean(rawCats);
    const catResolution = resolveSiteCategoriesInput({
      categories: hasCats ? rawCats : undefined,
      category: hasCats ? undefined : (item.category ?? item.categorie ?? defaultCategory ?? ''),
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

    const isShared = parseIsShared(item.is_shared, defaultIsShared);
    const isRss = Boolean(item.is_rss) || item.type === 'rss';
    const rawMaxItems = Number(item.max_items);
    const maxItems = Number.isInteger(rawMaxItems) && rawMaxItems >= 1 && rawMaxItems <= 50 ? rawMaxItems : 15;
    const tabs = parseTabsList(item);

    const parsedItem = {
      name,
      url: normalizedUrl,
      categoryNames: catResolution.names,
      primaryName: catResolution.primaryName,
      minAge: minAge === undefined ? null : minAge,
      languages: languages || [],
      description: description || '',
      isShared,
      ownerUserId: isShared ? null : targetUserId,
      isRss,
      maxItems,
      tabs
    };

    const urlKey = normalizeUrlKey(normalizedUrl);
    if (duplicateMode === 'skip') {
      if (existingMap.has(urlKey) || seenInBatch.has(urlKey)) {
        skippedCount += 1;
        return;
      }
      seenInBatch.set(urlKey, parsedItem);
      return;
    }

    // Mode 'merge' : dédoublonnage dans le fichier + fusion avec l'existant
    if (seenInBatch.has(urlKey)) {
      const mergedBatch = mergeSiteRecords(seenInBatch.get(urlKey), parsedItem);
      seenInBatch.set(urlKey, mergedBatch);
      skippedCount += 1;
    } else {
      seenInBatch.set(urlKey, parsedItem);
    }
  });

  const batchItems = [...seenInBatch.values()];
  if (batchItems.length === 0 && errors.length > 0 && skippedCount === 0) {
    return { error: 'Aucun site valide à importer.', errors };
  }

  const categoryCache = new Map();
  const getOrCreateCategory = (catName) => {
    const catKey = catName.toLowerCase();
    let category = categoryCache.get(catKey);
    if (!category) {
      category = findOrCreateSharedCategory(catName);
      categoryCache.set(catKey, category);
    }
    return category;
  };

  const insertStmt = db.prepare(`
    INSERT INTO sites (category_id, name, url, min_age, favicon_file, languages, description, is_shared, owner_user_id, is_rss)
    VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?, ?)
  `);
  const updateStmt = db.prepare(`
    UPDATE sites
    SET category_id = ?, name = ?, min_age = ?, languages = ?, description = ?, is_shared = ?, owner_user_id = ?, is_rss = ?
    WHERE id = ?
  `);
  const deleteJoinStmt = db.prepare('DELETE FROM site_categories WHERE site_id = ?');
  const insertJoinStmt = db.prepare(`
    INSERT OR IGNORE INTO site_categories (site_id, category_id, is_primary)
    VALUES (?, ?, ?)
  `);

  const inserted = [];
  const updated = [];
  const allAffected = []; // { id, url, isRss, maxItems, tabs, categoryRecords }

  const runTx = db.transaction(() => {
    for (const incoming of batchItems) {
      const urlKey = normalizeUrlKey(incoming.url);
      const existing = existingMap.get(urlKey);

      if (existing) {
        const merged = mergeSiteRecords(existing, incoming);
        const catRecords = merged.categoryNames.map((catName) => {
          const category = getOrCreateCategory(catName);
          return {
            category,
            isPrimary: merged.primaryName !== null && catName.toLowerCase() === merged.primaryName.toLowerCase()
          };
        });
        const primaryCat = catRecords.find((r) => r.isPrimary)?.category || catRecords[0].category;

        updateStmt.run(
          primaryCat.id,
          merged.name,
          merged.minAge,
          JSON.stringify(merged.languages),
          merged.description,
          merged.isShared ? 1 : 0,
          merged.isShared ? null : (merged.ownerUserId ?? targetUserId ?? null),
          merged.isRss ? 1 : 0,
          existing.id
        );

        deleteJoinStmt.run(existing.id);
        for (const rec of catRecords) {
          insertJoinStmt.run(existing.id, rec.category.id, rec.isPrimary ? 1 : 0);
        }

        updated.push({ id: existing.id, url: existing.url, hasFavicon: existing.hasFavicon });
        allAffected.push({
          id: existing.id,
          url: existing.url,
          isRss: merged.isRss,
          maxItems: incoming.maxItems,
          tabs: incoming.tabs,
          catRecords
        });
      } else {
        const catRecords = incoming.categoryNames.map((catName) => {
          const category = getOrCreateCategory(catName);
          return {
            category,
            isPrimary: incoming.primaryName !== null && catName.toLowerCase() === incoming.primaryName.toLowerCase()
          };
        });
        const primaryCat = catRecords.find((r) => r.isPrimary)?.category || catRecords[0].category;

        const info = insertStmt.run(
          primaryCat.id,
          incoming.name,
          incoming.url,
          incoming.minAge,
          JSON.stringify(incoming.languages),
          incoming.description,
          incoming.isShared ? 1 : 0,
          incoming.isShared ? null : (targetUserId ?? null),
          incoming.isRss ? 1 : 0
        );
        const siteId = Number(info.lastInsertRowid);
        for (const rec of catRecords) {
          insertJoinStmt.run(siteId, rec.category.id, rec.isPrimary ? 1 : 0);
        }

        inserted.push({ id: siteId, url: incoming.url });
        allAffected.push({
          id: siteId,
          url: incoming.url,
          isRss: incoming.isRss,
          maxItems: incoming.maxItems,
          tabs: incoming.tabs,
          catRecords
        });
      }
    }

    if (activateForUser && targetUserId) {
      const defaultTab = ensureDefaultTab(targetUserId);
      const userTabs = db.prepare('SELECT * FROM user_tabs WHERE user_id = ? ORDER BY position ASC, id ASC').all(targetUserId);
      const tabMap = new Map(userTabs.map((t) => [t.name.trim().toLowerCase(), t]));
      let maxTabPos = userTabs.reduce((max, t) => Math.max(max, Number(t.position) || 0), -1);

      const getOrCreateTab = (tabName) => {
        const key = tabName.trim().toLowerCase();
        if (tabMap.has(key)) return tabMap.get(key);
        maxTabPos += 1;
        const info = db
          .prepare("INSERT INTO user_tabs (user_id, name, icon, position) VALUES (?, ?, 'Folder', ?)")
          .run(targetUserId, tabName.trim(), maxTabPos);
        const created = db.prepare('SELECT * FROM user_tabs WHERE id = ?').get(info.lastInsertRowid);
        tabMap.set(key, created);
        return created;
      };

      const addCatToTabStmt = db.prepare(`
        INSERT OR IGNORE INTO user_added_categories (user_id, category_id, tab_id, position)
        VALUES (?, ?, ?, ?)
      `);
      const addUserSiteStmt = db.prepare(`
        INSERT OR IGNORE INTO user_sites (user_id, site_id, category_id, position)
        VALUES (?, ?, ?, ?)
      `);
      const existingRssStmt = db.prepare(`
        SELECT id FROM user_rss_cards WHERE user_id = ? AND site_id = ? AND tab_id = ?
      `);
      const insertRssStmt = db.prepare(`
        INSERT INTO user_rss_cards (user_id, site_id, tab_id, position, max_items)
        VALUES (?, ?, ?, ?, ?)
      `);

      for (const entry of allAffected) {
        const targetTabs = entry.tabs.length > 0 ? entry.tabs.map(getOrCreateTab) : [defaultTab];
        if (entry.isRss) {
          for (const tab of targetTabs) {
            const exists = existingRssStmt.get(targetUserId, entry.id, tab.id);
            if (!exists) {
              const { maxPos } = db
                .prepare('SELECT COALESCE(MAX(position), -1) AS maxPos FROM user_rss_cards WHERE user_id = ? AND tab_id = ?')
                .get(targetUserId, tab.id);
              insertRssStmt.run(targetUserId, entry.id, tab.id, Number(maxPos) + 1, entry.maxItems || 15);
            }
          }
        } else {
          for (const tab of targetTabs) {
            for (const rec of entry.catRecords) {
              const { maxCatPos } = db
                .prepare('SELECT COALESCE(MAX(position), -1) AS maxCatPos FROM user_added_categories WHERE user_id = ? AND tab_id = ?')
                .get(targetUserId, tab.id);
              addCatToTabStmt.run(targetUserId, rec.category.id, tab.id, Number(maxCatPos) + 1);

              const { maxSitePos } = db
                .prepare('SELECT COALESCE(MAX(position), -1) AS maxSitePos FROM user_sites WHERE user_id = ? AND category_id = ?')
                .get(targetUserId, rec.category.id);
              addUserSiteStmt.run(targetUserId, entry.id, rec.category.id, Number(maxSitePos) + 1);
            }
          }
        }
      }
    }
  });

  runTx();

  const needFavicon = [
    ...inserted,
    ...updated.filter((u) => !u.hasFavicon).map(({ id, url }) => ({ id, url }))
  ];
  fetchFaviconsInBackground(needFavicon);

  return {
    insertedIds: inserted.map((i) => i.id),
    updatedIds: updated.map((u) => u.id),
    createdCount: inserted.length,
    updatedCount: updated.length,
    skippedCount,
    errors
  };
}

/**
 * Exporte les sites, flux RSS et liens personnels d'un membre au format JSON unifié.
 */
function exportMemberSitesJson(userRow) {
  const userId = userRow.id;
  const defaultTab = ensureDefaultTab(userId);
  const tabRows = db.prepare('SELECT id, name FROM user_tabs WHERE user_id = ? ORDER BY position ASC, id ASC').all(userId);
  const tabNameById = new Map(tabRows.map((t) => [t.id, t.name]));

  // Onglets associés à chaque catégorie partagée pour ce membre
  const uacRows = db.prepare('SELECT category_id, tab_id FROM user_added_categories WHERE user_id = ?').all(userId);
  const tabsBySharedCatId = new Map();
  for (const r of uacRows) {
    if (!tabsBySharedCatId.has(r.category_id)) tabsBySharedCatId.set(r.category_id, []);
    const tabName = tabNameById.get(r.tab_id) || defaultTab.name;
    tabsBySharedCatId.get(r.category_id).push(tabName);
  }

  // Catégories de tous les sites
  const scRows = db.prepare(`
    SELECT sc.site_id, sc.is_primary, c.name
    FROM site_categories sc
    JOIN categories c ON c.id = sc.category_id
    ORDER BY sc.is_primary DESC, c.position ASC, c.id ASC
  `).all();
  const siteCatsMap = new Map();
  for (const r of scRows) {
    if (!siteCatsMap.has(r.site_id)) siteCatsMap.set(r.site_id, { names: [], primaryName: null });
    const entry = siteCatsMap.get(r.site_id);
    entry.names.push(r.name);
    if (r.is_primary && !entry.primaryName) entry.primaryName = r.name;
  }

  const byUrlKey = new Map();

  const addEntry = (entry) => {
    const normalizedUrl = normalizeAndValidateUrl(entry.url) || entry.url;
    const key = normalizeUrlKey(normalizedUrl);
    if (!byUrlKey.has(key)) {
      byUrlKey.set(key, entry);
      return;
    }
    const existing = byUrlKey.get(key);
    const mergedCats = mergeUniqueStrings(existing.categories, entry.categories);
    const mergedLangs = mergeUniqueStrings(existing.languages, entry.languages, { lowercase: true });
    const mergedTabs = mergeUniqueStrings(existing.tabs, entry.tabs);
    const mergedShared = Boolean(existing.is_shared) || Boolean(entry.is_shared);
    byUrlKey.set(key, {
      ...existing,
      name: pickFilledThenExisting(existing.name, entry.name),
      description: pickFilledThenExisting(existing.description, entry.description),
      min_age: mergeMinAges(existing.min_age, entry.min_age),
      categories: mergedCats,
      primary_category: existing.primary_category || entry.primary_category || mergedCats[0] || null,
      languages: mergedLangs,
      is_shared: mergedShared,
      is_rss: Boolean(existing.is_rss) || Boolean(entry.is_rss),
      max_items: existing.max_items || entry.max_items,
      tabs: mergedTabs
    });
  };

  // 1. Sites du catalogue sélectionnés par le membre (user_sites)
  const userSiteRows = db.prepare(`
    SELECT us.category_id AS selected_cat_id, s.*, c.is_shared AS cat_is_shared, c.tab_id AS cat_tab_id, c.name AS selected_cat_name
    FROM user_sites us
    JOIN sites s ON s.id = us.site_id
    JOIN categories c ON c.id = us.category_id
    WHERE us.user_id = ?
      AND (s.is_shared = 1 OR s.owner_user_id = ?)
    ORDER BY us.position ASC, s.name COLLATE NOCASE ASC
  `).all(userId, userId);

  for (const row of userSiteRows) {
    const meta = siteCatsMap.get(row.id) || { names: [row.selected_cat_name], primaryName: row.selected_cat_name };
    const tabs = row.cat_is_shared
      ? (tabsBySharedCatId.get(row.selected_cat_id) || [defaultTab.name])
      : [tabNameById.get(row.cat_tab_id) || defaultTab.name];

    addEntry({
      name: row.name,
      url: row.url,
      categories: meta.names.length > 0 ? meta.names : [row.selected_cat_name],
      primary_category: meta.primaryName || row.selected_cat_name,
      min_age: row.min_age === undefined ? null : row.min_age,
      languages: safeJsonParseArray(row.languages),
      description: row.description || '',
      is_shared: Boolean(row.is_shared),
      is_rss: Boolean(row.is_rss),
      tabs,
      type: row.is_rss ? 'rss' : 'site'
    });
  }

  // 2. Sites & flux RSS privés appartenant au membre (même non sélectionnés dans user_sites)
  const ownedPrivateSites = db.prepare(`
    SELECT * FROM sites WHERE owner_user_id = ? AND is_shared = 0
  `).all(userId);

  for (const row of ownedPrivateSites) {
    const meta = siteCatsMap.get(row.id) || { names: [], primaryName: null };
    addEntry({
      name: row.name,
      url: row.url,
      categories: meta.names,
      primary_category: meta.primaryName || meta.names[0] || null,
      min_age: row.min_age === undefined ? null : row.min_age,
      languages: safeJsonParseArray(row.languages),
      description: row.description || '',
      is_shared: false,
      is_rss: Boolean(row.is_rss),
      tabs: [],
      type: row.is_rss ? 'rss' : 'site'
    });
  }

  // 3. Flux RSS affichés sur la page du membre (user_rss_cards)
  const rssRows = db.prepare(`
    SELECT urc.max_items, urc.tab_id, s.*
    FROM user_rss_cards urc
    JOIN sites s ON s.id = urc.site_id
    WHERE urc.user_id = ? AND s.is_rss = 1
      AND (s.is_shared = 1 OR s.owner_user_id = ?)
    ORDER BY urc.position ASC, urc.id ASC
  `).all(userId, userId);

  for (const row of rssRows) {
    const meta = siteCatsMap.get(row.id) || { names: [], primaryName: null };
    const tabName = tabNameById.get(row.tab_id) || defaultTab.name;
    addEntry({
      name: row.name,
      url: row.url,
      categories: meta.names,
      primary_category: meta.primaryName || meta.names[0] || null,
      min_age: row.min_age === undefined ? null : row.min_age,
      languages: safeJsonParseArray(row.languages),
      description: row.description || '',
      is_shared: Boolean(row.is_shared),
      is_rss: true,
      max_items: Number(row.max_items) || 15,
      tabs: [tabName],
      type: 'rss'
    });
  }

  // 4. Liens personnels (table links dans les catégories privées du membre)
  const linkRows = db.prepare(`
    SELECT l.*, c.name AS cat_name, c.tab_id AS cat_tab_id, lc.is_primary
    FROM links l
    JOIN link_categories lc ON lc.link_id = l.id
    JOIN categories c ON c.id = lc.category_id
    WHERE c.user_id = ? AND c.is_shared = 0
    ORDER BY c.position ASC, l.position ASC, l.id ASC
  `).all(userId);

  const linkMeta = new Map();
  for (const row of linkRows) {
    if (!linkMeta.has(row.id)) {
      linkMeta.set(row.id, { row, categories: [], primary: null, tabs: [] });
    }
    const entry = linkMeta.get(row.id);
    entry.categories.push(row.cat_name);
    if (row.is_primary && !entry.primary) entry.primary = row.cat_name;
    entry.tabs.push(tabNameById.get(row.cat_tab_id) || defaultTab.name);
  }

  for (const { row, categories, primary, tabs } of linkMeta.values()) {
    addEntry({
      name: row.title,
      url: row.url,
      categories: mergeUniqueStrings([], categories),
      primary_category: primary || categories[0] || null,
      min_age: null,
      languages: safeJsonParseArray(row.languages),
      description: row.description || '',
      is_shared: false,
      is_rss: false,
      tabs: mergeUniqueStrings([], tabs),
      type: 'link'
    });
  }

  return {
    version: 1,
    exported_at: new Date().toISOString(),
    member: {
      id: userRow.id,
      username: userRow.username,
      display_name: userRow.display_name
    },
    sites: [...byUrlKey.values()]
  };
}

module.exports = {
  normalizeAndValidateUrl,
  normalizeUrlKey,
  findOrCreateSharedCategory,
  validateCategoryName,
  resolveSiteCategoriesInput,
  importSitesBatch,
  exportMemberSitesJson
};
