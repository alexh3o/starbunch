const {
  db,
  parseMinAge,
  parseLanguages,
  parseDescription,
  parseColor,
  safeJsonParseArray,
  ensureDefaultTab,
  ALLOWED_THEMES,
  ALLOWED_TILE_SIZES,
  normalizeUiPreferences,
  normalizeUiLanguage
} = require('../db');
const { fetchAndCacheFavicon } = require('./favicon');
const { deleteMediaFile } = require('./media');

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

function resolveSiteCategoriesInput(body, { allowEmpty = false } = {}) {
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
      return { error: 'Each category must be between 1 and 60 characters.' };
    }
    const key = valid.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      names.push(valid);
    }
  }

  if (names.length === 0) {
    if (allowEmpty) {
      return { names: [], primaryName: null };
    }
    return { error: 'Please select between 1 and 50 categories.' };
  }
  if (names.length > 50) {
    return { error: 'Please select between 1 and 50 categories.' };
  }

  let primaryName = null;
  if (body?.primary_category === null) {
    primaryName = null;
  } else if (body?.primary_category !== undefined && String(body.primary_category).trim() !== '') {
    const validPrimary = validateCategoryName(body.primary_category);
    if (!validPrimary) {
      return { error: 'Primary category is invalid.' };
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
    lanUrl: pickFilledThenExisting(existing.lanUrl, incoming.lanUrl),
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

function fetchFaviconsInBackground(insertedSites, tableName = 'sites') {
  if (!Array.isArray(insertedSites) || insertedSites.length === 0) return;

  const CONCURRENCY = 5;
  let nextIndex = 0;
  const updateStmt = db.prepare(`UPDATE ${tableName} SET favicon_file = ? WHERE id = ?`);

  async function worker() {
    while (nextIndex < insertedSites.length) {
      const idx = nextIndex;
      nextIndex += 1;
      const item = insertedSites[idx];
      try {
        const targetUrl = String(item.url || '').replace(/%s/g, 'test');
        const faviconFile = await fetchAndCacheFavicon(targetUrl);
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

function loadExistingSearchEnginesByUrlKey(targetUserId = null, { sharedOnly = false } = {}) {
  const rows = sharedOnly
    ? db.prepare('SELECT * FROM search_engines WHERE is_shared = 1').all()
    : targetUserId
      ? db.prepare('SELECT * FROM search_engines WHERE is_shared = 1 OR owner_user_id = ?').all(targetUserId)
      : db.prepare('SELECT * FROM search_engines').all();

  const map = new Map();
  for (const row of rows) {
    const key = normalizeUrlKey(row.url_template);
    if (!map.has(key)) {
      map.set(key, {
        id: row.id,
        name: row.name || '',
        urlTemplate: row.url_template,
        minAge: row.min_age === undefined ? null : row.min_age,
        isShared: row.is_shared === undefined ? true : Boolean(row.is_shared),
        ownerUserId: row.owner_user_id ?? null,
        hasFavicon: Boolean(row.favicon_file)
      });
    }
  }
  return map;
}

function loadExistingSitesByUrlKey(targetUserId = null, { sharedOnly = false } = {}) {
  const siteRows = sharedOnly
    ? db.prepare('SELECT * FROM sites WHERE is_shared = 1').all()
    : targetUserId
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
    const primaryOrLan = row.url || row.lan_url || '';
    const normalizedUrl = normalizeAndValidateUrl(primaryOrLan) || primaryOrLan;
    const key = normalizeUrlKey(normalizedUrl);
    const catMeta = catsBySiteId.get(row.id) || { names: [], primaryName: null };
    const record = {
      id: row.id,
      name: row.name || '',
      url: row.url || '',
      lanUrl: row.lan_url || null,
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

const ALLOWED_HEIGHT_MODES = ['normal', 'large', 'auto'];

function normalizeHeightMode(value) {
  if (value === undefined || value === null || value === '') return null;
  const str = String(value).trim().toLowerCase();
  return ALLOWED_HEIGHT_MODES.includes(str) ? str : null;
}

function normalizeTileMaxItems(value) {
  if (value === undefined || value === null || value === '') return null;
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= 50 ? n : null;
}

/**
 * Remplace entièrement la mise en page d'un membre (onglets, cartes, éléments, widgets,
 * boîtes de recherche et paramètres d'affichage) à partir d'un objet layout exporté.
 */
function replaceMemberLayout(targetUserId, layout, { urlToSiteId, urlToEngineId }) {
  if (!layout || typeof layout !== 'object') return;

  // 1. Paramètres d'affichage utilisateur
  if (layout.display && typeof layout.display === 'object') {
    const d = layout.display;
    const updates = [];
    const params = [];

    if (d.theme !== undefined && ALLOWED_THEMES.includes(String(d.theme).toLowerCase())) {
      updates.push('theme = ?');
      params.push(String(d.theme).toLowerCase());
    }
    if (d.language !== undefined) {
      const normalizedLang = normalizeUiLanguage(d.language);
      if (normalizedLang) {
        updates.push('language = ?');
        params.push(normalizedLang);
      }
    }
    if (d.ui_preferences && typeof d.ui_preferences === 'object') {
      updates.push('ui_preferences = ?');
      params.push(JSON.stringify(normalizeUiPreferences(d.ui_preferences)));
    }
    for (const boolField of ['widgets_enabled', 'weather_enabled', 'clock_enabled', 'search_enabled']) {
      if (d[boolField] !== undefined) {
        updates.push(`${boolField} = ?`);
        params.push(d[boolField] ? 1 : 0);
      }
    }
    if (d.weather_city !== undefined && String(d.weather_city).trim()) {
      updates.push('weather_city = ?');
      params.push(String(d.weather_city).trim().slice(0, 80));
    }
    if (d.search_engine !== undefined && String(d.search_engine).trim()) {
      updates.push('search_engine = ?');
      params.push(String(d.search_engine).trim().toLowerCase());
    }
    if (updates.length > 0) {
      params.push(targetUserId);
      db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).run(...params);
    }
  }

  // 2. Suppression de la mise en page existante du membre
  db.prepare('DELETE FROM user_card_preferences WHERE user_id = ?').run(targetUserId);
  db.prepare('DELETE FROM user_tile_preferences WHERE user_id = ?').run(targetUserId);
  db.prepare('DELETE FROM user_hidden_categories WHERE user_id = ?').run(targetUserId);
  db.prepare('DELETE FROM user_added_categories WHERE user_id = ?').run(targetUserId);
  db.prepare('DELETE FROM user_category_tabs WHERE user_id = ?').run(targetUserId);
  db.prepare('DELETE FROM user_sites WHERE user_id = ?').run(targetUserId);
  db.prepare('DELETE FROM user_rss_cards WHERE user_id = ?').run(targetUserId);
  db.prepare('DELETE FROM user_search_boxes WHERE user_id = ?').run(targetUserId);
  db.prepare('DELETE FROM user_widgets WHERE user_id = ?').run(targetUserId);
  db.prepare('DELETE FROM categories WHERE user_id = ? AND is_shared = 0').run(targetUserId);
  db.prepare('DELETE FROM user_tabs WHERE user_id = ?').run(targetUserId);

  const rawTabs = Array.isArray(layout.tabs) && layout.tabs.length > 0
    ? layout.tabs
    : [{ name: 'Accueil', icon: 'Home', position: 0, cards: [] }];

  const insertTabStmt = db.prepare('INSERT INTO user_tabs (user_id, name, icon, position) VALUES (?, ?, ?, ?)');
  const insertCardPrefStmt = db.prepare(`
    INSERT OR REPLACE INTO user_card_preferences (user_id, card_type, card_id, tab_id, col_span, tile_size, position, minimal_mode, height_mode)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertTilePrefStmt = db.prepare(`
    INSERT OR REPLACE INTO user_tile_preferences (user_id, item_type, item_id, category_id, tile_size, height_mode, max_items)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const addCatToTabStmt = db.prepare(`
    INSERT OR IGNORE INTO user_added_categories (user_id, category_id, tab_id, position)
    VALUES (?, ?, ?, ?)
  `);
  const insertCategoryTabStmt = db.prepare(`
    INSERT OR IGNORE INTO user_category_tabs (user_id, tab_id, category_id, position)
    VALUES (?, ?, ?, ?)
  `);
  const insertUserSiteStmt = db.prepare(`
    INSERT OR IGNORE INTO user_sites (user_id, site_id, category_id, position)
    VALUES (?, ?, ?, ?)
  `);
  const insertRssStmt = db.prepare(`
    INSERT INTO user_rss_cards (user_id, site_id, tab_id, position, max_items)
    VALUES (?, ?, ?, ?, ?)
  `);
  const insertSearchBoxStmt = db.prepare(`
    INSERT INTO user_search_boxes (user_id, search_engine_id, tab_id, position)
    VALUES (?, ?, ?, ?)
  `);
  const insertWidgetStmt = db.prepare(`
    INSERT INTO user_widgets (user_id, widget_type, title, config, position, tab_id)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const categoryNameToId = new Map();

  // Passe 1 : créer tous les onglets pour pouvoir résoudre les liens inter-onglets
  const createdTabs = [];
  const tabIdByIndex = [];
  const tabNameByIndex = [];
  const tabIdByName = new Map();

  rawTabs.forEach((tabObj, tabIdx) => {
    const tabName = String(tabObj?.name || `Onglet ${tabIdx + 1}`).trim().slice(0, 40) || 'Accueil';
    const tabIcon = String(tabObj?.icon || 'Home').trim().slice(0, 60) || 'Home';
    const tabPos = Number.isInteger(Number(tabObj?.position)) ? Number(tabObj.position) : tabIdx;
    const tabId = Number(insertTabStmt.run(targetUserId, tabName, tabIcon, tabPos).lastInsertRowid);
    createdTabs.push({ tabId, tabObj });
    tabIdByIndex[tabIdx] = tabId;
    tabNameByIndex[tabIdx] = tabName.toLowerCase();
    if (!tabIdByName.has(tabName.toLowerCase())) {
      tabIdByName.set(tabName.toLowerCase(), tabId);
    }
  });

  // Passe 2 : peupler les cartes et éléments de chaque onglet
  createdTabs.forEach(({ tabId, tabObj }) => {
    const cards = Array.isArray(tabObj?.cards) ? tabObj.cards : [];
    let catPos = 0;
    let rssPos = 0;
    let searchPos = 0;
    let widgetPos = 0;

    cards.forEach((card, cardIdx) => {
      const cardType = String(card?.card_type || '').trim();
      const colSpan = Math.min(3, Math.max(1, Number(card?.col_span) || 1));
      const cardTileSize = ALLOWED_TILE_SIZES.includes(card?.tile_size) ? card.tile_size : null;
      const cardPos = card?.position !== null && card?.position !== undefined ? Number(card.position) : cardIdx;
      const minimalMode = card?.minimal_mode ? 1 : 0;
      const cardHeightMode = normalizeHeightMode(card?.height_mode);

      if (cardType === 'category') {
        const catName = validateCategoryName(card?.name);
        if (!catName) return;
        const isSharedCat = card?.is_shared !== false;

        let categoryId;
        if (isSharedCat) {
          const cat = findOrCreateSharedCategory(catName);
          categoryId = cat.id;
          addCatToTabStmt.run(targetUserId, categoryId, tabId, catPos);
          catPos += 1;
        } else {
          const info = db.prepare(`
            INSERT INTO categories (user_id, name, icon, color, min_age, is_shared, position, tab_id)
            VALUES (?, ?, ?, ?, ?, 0, ?, ?)
          `).run(
            targetUserId,
            catName,
            String(card?.icon || '').slice(0, 20),
            String(card?.color || '').slice(0, 20),
            card?.min_age ?? null,
            catPos,
            tabId
          );
          categoryId = Number(info.lastInsertRowid);
          catPos += 1;
        }

        categoryNameToId.set(catName.toLowerCase(), categoryId);
        insertCardPrefStmt.run(targetUserId, 'category', categoryId, tabId, colSpan, cardTileSize, cardPos, minimalMode, cardHeightMode);

        const items = Array.isArray(card?.items) ? card.items : [];
        items.forEach((item, itemIdx) => {
          if (item?.item_type === 'tab') {
            const rawName = String(item?.tab_name || '').trim().toLowerCase();
            const rawIdx = item?.tab_index !== undefined && item?.tab_index !== null ? Number(item.tab_index) : NaN;
            let linkedTabId = null;

            if (Number.isInteger(rawIdx) && tabIdByIndex[rawIdx] && (!rawName || tabNameByIndex[rawIdx] === rawName)) {
              linkedTabId = tabIdByIndex[rawIdx];
            } else if (rawName && tabIdByName.has(rawName)) {
              linkedTabId = tabIdByName.get(rawName);
            } else if (Number.isInteger(rawIdx) && tabIdByIndex[rawIdx]) {
              linkedTabId = tabIdByIndex[rawIdx];
            }
            if (!linkedTabId) return;

            const itemPos = Number.isInteger(Number(item?.position)) ? Number(item.position) : itemIdx;
            insertCategoryTabStmt.run(targetUserId, linkedTabId, categoryId, itemPos);

            const tileSize = ALLOWED_TILE_SIZES.includes(item?.tile_size) ? item.tile_size : 'normal';
            const tileHeightMode = normalizeHeightMode(item?.height_mode);
            const tileMaxItems = normalizeTileMaxItems(item?.max_items);
            if (tileSize !== 'normal' || tileHeightMode || tileMaxItems !== null) {
              insertTilePrefStmt.run(targetUserId, 'tab', linkedTabId, categoryId, tileSize, tileHeightMode, tileMaxItems);
            }
            return;
          }

          const rawItemUrl = item?.url || item?.lan_url || '';
          const normUrl = normalizeAndValidateUrl(rawItemUrl) || rawItemUrl;
          if (!normUrl) return;
          const siteId = urlToSiteId.get(normalizeUrlKey(normUrl));
          if (!siteId) return;

          const itemPos = Number.isInteger(Number(item?.position)) ? Number(item.position) : itemIdx;
          insertUserSiteStmt.run(targetUserId, siteId, categoryId, itemPos);

          const tileSize = ALLOWED_TILE_SIZES.includes(item?.tile_size) ? item.tile_size : 'normal';
          const tileHeightMode = normalizeHeightMode(item?.height_mode);
          const tileMaxItems = normalizeTileMaxItems(item?.max_items);
          if (tileSize !== 'normal' || tileHeightMode || tileMaxItems !== null) {
            insertTilePrefStmt.run(targetUserId, 'site', siteId, categoryId, tileSize, tileHeightMode, tileMaxItems);
          }
        });
      } else if (cardType === 'rss') {
        const rawRssUrl = card?.url || card?.lan_url || '';
        const normUrl = normalizeAndValidateUrl(rawRssUrl) || rawRssUrl;
        if (!normUrl) return;
        const siteId = urlToSiteId.get(normalizeUrlKey(normUrl));
        if (!siteId) return;

        const maxItems = Math.min(50, Math.max(1, Number(card?.max_items) || 15));
        const rssCardId = Number(insertRssStmt.run(targetUserId, siteId, tabId, rssPos, maxItems).lastInsertRowid);
        rssPos += 1;
        insertCardPrefStmt.run(targetUserId, 'rss', rssCardId, tabId, colSpan, cardTileSize, cardPos, minimalMode, cardHeightMode);
      } else if (cardType === 'search_box') {
        const rawTpl = String(card?.url_template || card?.url || '').trim();
        if (!rawTpl) return;
        const engineId = urlToEngineId.get(normalizeUrlKey(rawTpl));
        if (!engineId) return;

        const boxId = Number(insertSearchBoxStmt.run(targetUserId, engineId, tabId, searchPos).lastInsertRowid);
        searchPos += 1;
        insertCardPrefStmt.run(targetUserId, 'search_box', boxId, tabId, colSpan, cardTileSize, cardPos, minimalMode, cardHeightMode);
      } else if (cardType === 'widget') {
        const widgetType = card?.widget_type === 'weather' ? 'weather' : card?.widget_type === 'clock' ? 'clock' : null;
        if (!widgetType) return;
        const title = String(card?.title || '').trim().slice(0, 60);
        const configStr = JSON.stringify(card?.config && typeof card.config === 'object' ? card.config : {});
        const widgetId = Number(insertWidgetStmt.run(targetUserId, widgetType, title, configStr, widgetPos, tabId).lastInsertRowid);
        widgetPos += 1;
        insertCardPrefStmt.run(targetUserId, 'widget', widgetId, tabId, colSpan, cardTileSize, cardPos, minimalMode, cardHeightMode);
      }
    });
  });

  if (Array.isArray(layout.hidden_categories)) {
    const hideStmt = db.prepare('INSERT OR IGNORE INTO user_hidden_categories (user_id, category_id) VALUES (?, ?)');
    for (const rawName of layout.hidden_categories) {
      const catName = validateCategoryName(rawName);
      if (!catName) continue;
      let catId = categoryNameToId.get(catName.toLowerCase());
      if (!catId) {
        const found = db.prepare('SELECT id FROM categories WHERE is_shared = 1 AND name = ? COLLATE NOCASE').get(catName);
        catId = found?.id;
      }
      if (catId) hideStmt.run(targetUserId, catId);
    }
  }
}

function clearUserNonSharedContent(targetUserId) {
  const privateSites = db
    .prepare('SELECT id, large_icon_file, small_icon_file, screenshot_file FROM sites WHERE owner_user_id = ? AND is_shared = 0')
    .all(targetUserId);

  const mediaToDelete = [];
  const delTilePrefBySiteStmt = db.prepare("DELETE FROM user_tile_preferences WHERE item_type = 'site' AND item_id = ?");
  for (const s of privateSites) {
    if (s.large_icon_file) mediaToDelete.push(['icon', s.large_icon_file]);
    if (s.small_icon_file) mediaToDelete.push(['icon', s.small_icon_file]);
    if (s.screenshot_file) mediaToDelete.push(['screenshot', s.screenshot_file]);
    delTilePrefBySiteStmt.run(s.id);
  }

  db.prepare('DELETE FROM user_card_preferences WHERE user_id = ?').run(targetUserId);
  db.prepare('DELETE FROM user_tile_preferences WHERE user_id = ?').run(targetUserId);
  db.prepare('DELETE FROM user_hidden_categories WHERE user_id = ?').run(targetUserId);
  db.prepare('DELETE FROM user_added_categories WHERE user_id = ?').run(targetUserId);
  db.prepare('DELETE FROM user_category_tabs WHERE user_id = ?').run(targetUserId);
  db.prepare('DELETE FROM user_sites WHERE user_id = ?').run(targetUserId);
  db.prepare('DELETE FROM user_rss_cards WHERE user_id = ?').run(targetUserId);
  db.prepare('DELETE FROM user_search_boxes WHERE user_id = ?').run(targetUserId);
  db.prepare('DELETE FROM user_widgets WHERE user_id = ?').run(targetUserId);
  db.prepare('DELETE FROM categories WHERE user_id = ? AND is_shared = 0').run(targetUserId);
  db.prepare('DELETE FROM user_tabs WHERE user_id = ?').run(targetUserId);
  db.prepare('DELETE FROM user_tags WHERE user_id = ?').run(targetUserId);
  db.prepare('DELETE FROM search_engines WHERE owner_user_id = ? AND is_shared = 0').run(targetUserId);
  db.prepare('DELETE FROM sites WHERE owner_user_id = ? AND is_shared = 0').run(targetUserId);

  return mediaToDelete;
}

/**
 * Importe un lot de sites/flux RSS/moteurs de recherche avec dédoublonnage par URL et fusion de conflits.
 */
function importSitesBatch({
  rawSites,
  defaultCategory = null,
  defaultMinAge = null,
  defaultIsShared = true,
  duplicateMode = 'merge', // 'merge' | 'skip'
  targetUserId = null,
  activateForUser = false,
  layout = null,
  importLayout = false,
  replaceUserContent = false,
  rawTags = null
}) {
  const shouldReplaceUser = Boolean(replaceUserContent && targetUserId);
  const existingMap = loadExistingSitesByUrlKey(targetUserId, { sharedOnly: shouldReplaceUser });
  const existingEnginesMap = loadExistingSearchEnginesByUrlKey(targetUserId, { sharedOnly: shouldReplaceUser });
  const seenInBatch = new Map(); // urlKey -> parsed/merged site item
  const seenEnginesInBatch = new Map(); // urlKey -> parsed/merged search engine item
  const errors = [];
  let skippedCount = 0;

  rawSites.forEach((item, index) => {
    if (!item || typeof item !== 'object') {
      errors.push({ index, name: '', url: '', error: 'Invalid entry.' });
      return;
    }

    const rawUrl = item.url_template ?? item.url ?? item.href ?? item.link ?? '';
    const isSearchEngine = item.type === 'search' || Boolean(item.is_search) || String(rawUrl).includes('%s');

    if (isSearchEngine) {
      const urlStr = String(rawUrl || '').trim();
      const testUrl = normalizeAndValidateUrl(urlStr.replace(/%s/g, 'test'));
      if (!urlStr.includes('%s') || !testUrl) {
        errors.push({
          index,
          name: String(item.name ?? item.nom ?? item.title ?? '').trim(),
          url: String(rawUrl),
          error: 'Invalid search engine URL (http/https and %s required).'
        });
        return;
      }

      let name = String(item.name ?? item.nom ?? item.title ?? '').trim();
      if (!name) {
        name = new URL(testUrl).hostname.replace(/^www\./, '');
      }
      if (name.length < 1 || name.length > 60) {
        errors.push({ index, name, url: urlStr, error: 'Search engine name must be between 1 and 60 characters.' });
        return;
      }

      const rawMinAge = item.min_age ?? item.age_min ?? item.age;
      const minAge = rawMinAge !== undefined ? parseMinAge(rawMinAge) : (defaultMinAge === undefined ? null : defaultMinAge);
      if (Number.isNaN(minAge)) {
        errors.push({ index, name, url: urlStr, error: 'Invalid minimum age (integer between 0 and 99).' });
        return;
      }

      const isShared = parseIsShared(item.is_shared, defaultIsShared);
      const tabs = parseTabsList(item);
      const parsedEngine = {
        name,
        urlTemplate: urlStr,
        minAge: minAge === undefined ? null : minAge,
        isShared,
        ownerUserId: isShared ? null : targetUserId,
        tabs
      };

      const urlKey = normalizeUrlKey(urlStr);
      if (duplicateMode === 'skip') {
        if (existingEnginesMap.has(urlKey) || seenEnginesInBatch.has(urlKey)) {
          skippedCount += 1;
          return;
        }
        seenEnginesInBatch.set(urlKey, parsedEngine);
        return;
      }

      if (seenEnginesInBatch.has(urlKey)) {
        const prev = seenEnginesInBatch.get(urlKey);
        const mergedShared = Boolean(prev.isShared) || Boolean(parsedEngine.isShared);
        seenEnginesInBatch.set(urlKey, {
          ...prev,
          name: pickFilledThenExisting(prev.name, parsedEngine.name),
          minAge: mergeMinAges(prev.minAge, parsedEngine.minAge),
          isShared: mergedShared,
          ownerUserId: mergedShared ? null : (prev.ownerUserId ?? parsedEngine.ownerUserId ?? null),
          tabs: mergeUniqueStrings(prev.tabs, parsedEngine.tabs)
        });
        skippedCount += 1;
      } else {
        seenEnginesInBatch.set(urlKey, parsedEngine);
      }
      return;
    }

    const hasUrl = rawUrl !== undefined && rawUrl !== null && String(rawUrl).trim() !== '';
    const rawLanUrl = item.lan_url ?? item.lanUrl ?? '';
    const hasLanUrl = rawLanUrl !== undefined && rawLanUrl !== null && String(rawLanUrl).trim() !== '';
    const normalizedUrl = hasUrl ? normalizeAndValidateUrl(rawUrl) : '';
    const normalizedLanUrl = hasLanUrl ? normalizeAndValidateUrl(rawLanUrl) : null;

    if ((hasUrl && !normalizedUrl) || (hasLanUrl && !normalizedLanUrl) || (!normalizedUrl && !normalizedLanUrl)) {
      errors.push({
        index,
        name: String(item.name ?? item.nom ?? item.title ?? '').trim(),
        url: String(rawUrl || rawLanUrl),
        error: 'Invalid URL (http:// or https:// required).'
      });
      return;
    }

    const effectiveDisplayUrl = normalizedUrl || normalizedLanUrl;
    let name = String(item.name ?? item.nom ?? item.title ?? '').trim();
    if (!name) {
      name = new URL(effectiveDisplayUrl).hostname.replace(/^www\./, '');
    }
    if (name.length < 1 || name.length > 100) {
      errors.push({ index, name, url: effectiveDisplayUrl, error: 'Name must be between 1 and 100 characters.' });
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
      errors.push({ index, name, url: effectiveDisplayUrl, error: catResolution.error });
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
      errors.push({ index, name, url: effectiveDisplayUrl, error: 'Invalid minimum age (integer between 0 and 99).' });
      return;
    }

    const languages = parseLanguages(item.languages ?? item.langues ?? item.lang ?? []);
    if (languages === null) {
      errors.push({ index, name, url: effectiveDisplayUrl, error: 'Invalid languages.' });
      return;
    }

    const description = parseDescription(item.description ?? '');
    if (description === null) {
      errors.push({ index, name, url: effectiveDisplayUrl, error: 'Description is too long.' });
      return;
    }

    const isShared = parseIsShared(item.is_shared, defaultIsShared);
    const isRss = Boolean(item.is_rss) || item.type === 'rss';
    const rawMaxItems = Number(item.max_items);
    const maxItems = Number.isInteger(rawMaxItems) && rawMaxItems >= 1 && rawMaxItems <= 50 ? rawMaxItems : 15;
    const tabs = parseTabsList(item);

    const parsedItem = {
      name,
      url: normalizedUrl || '',
      lanUrl: normalizedLanUrl || null,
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

    const urlKey = normalizeUrlKey(effectiveDisplayUrl);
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
  const batchEngines = [...seenEnginesInBatch.values()];
  if (batchItems.length === 0 && batchEngines.length === 0 && errors.length > 0 && skippedCount === 0) {
    return { error: 'No valid sites to import.', errors };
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
    INSERT INTO sites (category_id, name, url, lan_url, min_age, favicon_file, languages, description, is_shared, owner_user_id, is_rss)
    VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?)
  `);
  const updateStmt = db.prepare(`
    UPDATE sites
    SET category_id = ?, name = ?, url = ?, lan_url = ?, min_age = ?, languages = ?, description = ?, is_shared = ?, owner_user_id = ?, is_rss = ?
    WHERE id = ?
  `);
  const deleteJoinStmt = db.prepare('DELETE FROM site_categories WHERE site_id = ?');
  const insertJoinStmt = db.prepare(`
    INSERT OR IGNORE INTO site_categories (site_id, category_id, is_primary)
    VALUES (?, ?, ?)
  `);

  const inserted = [];
  const updated = [];
  const insertedEngines = [];
  const updatedEngines = [];
  const allAffected = []; // { id, url, isRss, maxItems, tabs, categoryRecords }
  const allAffectedEngines = []; // { id, url, tabs }

  const urlToSiteId = new Map();
  for (const [key, rec] of existingMap.entries()) {
    urlToSiteId.set(key, rec.id);
  }
  const urlToEngineId = new Map();
  for (const [key, rec] of existingEnginesMap.entries()) {
    urlToEngineId.set(key, rec.id);
  }

  const insertEngineStmt = db.prepare(`
    INSERT INTO search_engines (name, url_template, min_age, favicon_file, is_shared, owner_user_id)
    VALUES (?, ?, ?, NULL, ?, ?)
  `);
  const updateEngineStmt = db.prepare(`
    UPDATE search_engines
    SET name = ?, min_age = ?, is_shared = ?, owner_user_id = ?
    WHERE id = ?
  `);

  let mediaFilesToDelete = [];

  const runTx = db.transaction(() => {
    if (shouldReplaceUser) {
      mediaFilesToDelete = clearUserNonSharedContent(targetUserId);
      if (!(importLayout && layout)) {
        ensureDefaultTab(targetUserId);
      }
    }

    for (const incoming of batchItems) {
      const urlKey = normalizeUrlKey(incoming.url || incoming.lanUrl);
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
          merged.url || '',
          merged.lanUrl || null,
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

        updated.push({ id: existing.id, url: merged.url || merged.lanUrl, hasFavicon: existing.hasFavicon });
        urlToSiteId.set(urlKey, existing.id);
        allAffected.push({
          id: existing.id,
          url: merged.url || merged.lanUrl,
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
          incoming.url || '',
          incoming.lanUrl || null,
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

        inserted.push({ id: siteId, url: incoming.url || incoming.lanUrl });
        urlToSiteId.set(urlKey, siteId);
        allAffected.push({
          id: siteId,
          url: incoming.url || incoming.lanUrl,
          isRss: incoming.isRss,
          maxItems: incoming.maxItems,
          tabs: incoming.tabs,
          catRecords
        });
      }
    }

    for (const incomingEngine of batchEngines) {
      const urlKey = normalizeUrlKey(incomingEngine.urlTemplate);
      const existing = existingEnginesMap.get(urlKey);
      if (existing) {
        const mergedShared = Boolean(existing.isShared) || Boolean(incomingEngine.isShared);
        const mergedName = pickFilledThenExisting(existing.name, incomingEngine.name);
        const mergedAge = mergeMinAges(existing.minAge, incomingEngine.minAge);
        const mergedOwner = mergedShared ? null : (existing.ownerUserId ?? targetUserId ?? null);

        updateEngineStmt.run(mergedName, mergedAge, mergedShared ? 1 : 0, mergedOwner, existing.id);
        updatedEngines.push({ id: existing.id, url: existing.urlTemplate, hasFavicon: existing.hasFavicon });
        urlToEngineId.set(urlKey, existing.id);
        allAffectedEngines.push({ id: existing.id, url: existing.urlTemplate, tabs: incomingEngine.tabs });
      } else {
        const info = insertEngineStmt.run(
          incomingEngine.name,
          incomingEngine.urlTemplate,
          incomingEngine.minAge,
          incomingEngine.isShared ? 1 : 0,
          incomingEngine.isShared ? null : (targetUserId ?? null)
        );
        const engineId = Number(info.lastInsertRowid);
        insertedEngines.push({ id: engineId, url: incomingEngine.urlTemplate });
        urlToEngineId.set(urlKey, engineId);
        allAffectedEngines.push({ id: engineId, url: incomingEngine.urlTemplate, tabs: incomingEngine.tabs });
      }
    }

    if (importLayout && layout && targetUserId) {
      replaceMemberLayout(targetUserId, layout, { urlToSiteId, urlToEngineId });
    } else if (activateForUser && targetUserId) {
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

      const existingSearchBoxStmt = db.prepare(`
        SELECT id FROM user_search_boxes WHERE user_id = ? AND search_engine_id = ? AND tab_id = ?
      `);
      const insertSearchBoxStmt = db.prepare(`
        INSERT INTO user_search_boxes (user_id, search_engine_id, tab_id, position)
        VALUES (?, ?, ?, ?)
      `);
      for (const eng of allAffectedEngines) {
        const targetTabs = eng.tabs.length > 0 ? eng.tabs.map(getOrCreateTab) : [defaultTab];
        for (const tab of targetTabs) {
          const exists = existingSearchBoxStmt.get(targetUserId, eng.id, tab.id);
          if (!exists) {
            const { maxPos } = db
              .prepare('SELECT COALESCE(MAX(position), -1) AS maxPos FROM user_search_boxes WHERE user_id = ? AND tab_id = ?')
              .get(targetUserId, tab.id);
            insertSearchBoxStmt.run(targetUserId, eng.id, tab.id, Number(maxPos) + 1);
          }
        }
      }
    }
    // Import des étiquettes privées du membre (sites/RSS et catégories)
    if (Array.isArray(rawTags) && targetUserId) {
      const findTagStmt = db.prepare('SELECT id, color FROM user_tags WHERE user_id = ? AND name = ? COLLATE NOCASE');
      const insertTagStmt = db.prepare('INSERT INTO user_tags (user_id, name, color) VALUES (?, ?, ?)');
      const updateTagColorStmt = db.prepare('UPDATE user_tags SET color = ? WHERE id = ?');
      const linkTagItemStmt = db.prepare('INSERT OR IGNORE INTO user_tag_items (tag_id, item_type, item_id) VALUES (?, ?, ?)');
      const findSharedCatStmt = db.prepare('SELECT id FROM categories WHERE is_shared = 1 AND name = ? COLLATE NOCASE');

      for (const rawTag of rawTags) {
        if (!rawTag || typeof rawTag !== 'object') continue;
        const tagName = String(rawTag.name || '').trim().slice(0, 40);
        if (!tagName) continue;
        const parsedColor = parseColor(rawTag.color);
        const tagColor = parsedColor === null ? '' : (parsedColor || '');

        let existingTag = findTagStmt.get(targetUserId, tagName);
        let tagId;
        if (existingTag) {
          tagId = existingTag.id;
          if (!existingTag.color && tagColor) {
            updateTagColorStmt.run(tagColor, tagId);
          }
        } else {
          const info = insertTagStmt.run(targetUserId, tagName, tagColor);
          tagId = Number(info.lastInsertRowid);
        }

        if (Array.isArray(rawTag.site_urls)) {
          for (const rawSiteUrl of rawTag.site_urls) {
            const urlKey = normalizeUrlKey(rawSiteUrl);
            const siteId = urlToSiteId.get(urlKey);
            if (siteId) {
              linkTagItemStmt.run(tagId, 'site', siteId);
            }
          }
        }

        if (Array.isArray(rawTag.category_names)) {
          for (const rawCatName of rawTag.category_names) {
            const catName = String(rawCatName || '').trim();
            if (!catName) continue;
            const cat = findSharedCatStmt.get(catName);
            if (cat) {
              linkTagItemStmt.run(tagId, 'category', cat.id);
            }
          }
        }
      }
    }
  });

  runTx();

  for (const [type, file] of mediaFilesToDelete) {
    deleteMediaFile(type, file);
  }

  const needFavicon = [
    ...inserted,
    ...updated.filter((u) => !u.hasFavicon).map(({ id, url }) => ({ id, url }))
  ];
  fetchFaviconsInBackground(needFavicon, 'sites');

  const needEngineFavicon = [
    ...insertedEngines,
    ...updatedEngines.filter((u) => !u.hasFavicon).map(({ id, url }) => ({ id, url }))
  ];
  fetchFaviconsInBackground(needEngineFavicon, 'search_engines');

  return {
    insertedIds: inserted.map((i) => i.id),
    updatedIds: updated.map((u) => u.id),
    createdCount: inserted.length + insertedEngines.length,
    updatedCount: updated.length + updatedEngines.length,
    skippedCount,
    errors
  };
}

/**
 * Exporte les sites, flux RSS et liens personnels d'un membre au format JSON unifié.
 */
function exportMemberSitesJson(userRow) {
  const userId = userRow.id;
  const isAdminUser = userRow.role === 'admin';
  const defaultTab = ensureDefaultTab(userId);
  const tabRows = db.prepare('SELECT id, name FROM user_tabs WHERE user_id = ? ORDER BY position ASC, id ASC').all(userId);
  const tabNameById = new Map(tabRows.map((t) => [t.id, t.name]));
  const tabIndexById = new Map(tabRows.map((t, idx) => [t.id, idx]));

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
    const rawKeyUrl = entry.url || entry.lan_url || '';
    const normalizedUrl = normalizeAndValidateUrl(rawKeyUrl) || rawKeyUrl;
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
      url: pickFilledThenExisting(existing.url, entry.url),
      lan_url: pickFilledThenExisting(existing.lan_url, entry.lan_url) || null,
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
      url: row.url || null,
      lan_url: row.lan_url || null,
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

  // 2. Sites & flux RSS créés par le membre (+ partagés et non rattachés si admin)
  const ownedOrAdminSites = isAdminUser
    ? db.prepare(`
        SELECT * FROM sites WHERE owner_user_id = ? OR is_shared = 1 OR owner_user_id IS NULL
      `).all(userId)
    : db.prepare(`
        SELECT * FROM sites WHERE owner_user_id = ?
      `).all(userId);

  for (const row of ownedOrAdminSites) {
    const meta = siteCatsMap.get(row.id) || { names: [], primaryName: null };
    addEntry({
      name: row.name,
      url: row.url || null,
      lan_url: row.lan_url || null,
      categories: meta.names,
      primary_category: meta.primaryName || meta.names[0] || null,
      min_age: row.min_age === undefined ? null : row.min_age,
      languages: safeJsonParseArray(row.languages),
      description: row.description || '',
      is_shared: Boolean(row.is_shared),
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
      url: row.url || null,
      lan_url: row.lan_url || null,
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

  // 4. Moteurs de recherche affichés sur la page du membre (user_search_boxes) + moteurs privés
  const userSearchRows = db.prepare(`
    SELECT usb.tab_id, se.*
    FROM user_search_boxes usb
    JOIN search_engines se ON se.id = usb.search_engine_id
    WHERE usb.user_id = ?
      AND (se.is_shared = 1 OR se.owner_user_id = ?)
    ORDER BY usb.position ASC, usb.id ASC
  `).all(userId, userId);

  for (const row of userSearchRows) {
    const tabName = tabNameById.get(row.tab_id) || defaultTab.name;
    addEntry({
      name: row.name,
      url: row.url_template,
      min_age: row.min_age === undefined ? null : row.min_age,
      is_shared: row.is_shared === undefined ? true : Boolean(row.is_shared),
      is_search: true,
      tabs: [tabName],
      type: 'search'
    });
  }

  const ownedOrAdminEngines = isAdminUser
    ? db.prepare(`
        SELECT * FROM search_engines WHERE owner_user_id = ? OR is_shared = 1 OR owner_user_id IS NULL
      `).all(userId)
    : db.prepare(`
        SELECT * FROM search_engines WHERE owner_user_id = ?
      `).all(userId);
  for (const row of ownedOrAdminEngines) {
    addEntry({
      name: row.name,
      url: row.url_template,
      min_age: row.min_age === undefined ? null : row.min_age,
      is_shared: row.is_shared === undefined ? true : Boolean(row.is_shared),
      is_search: true,
      tabs: [],
      type: 'search'
    });
  }

  // 6. Mise en page complète (onglets, cartes, éléments, widgets, préférences d'affichage)
  const fullTabs = db.prepare('SELECT * FROM user_tabs WHERE user_id = ? ORDER BY position ASC, id ASC').all(userId);
  const allCardPrefs = db.prepare('SELECT * FROM user_card_preferences WHERE user_id = ?').all(userId);
  const cardPrefByKey = new Map(
    allCardPrefs.map((p) => [`${p.tab_id}:${p.card_type}:${p.card_id}`, p])
  );
  const tilePrefByKey = new Map(
    db.prepare('SELECT * FROM user_tile_preferences WHERE user_id = ?').all(userId)
      .map((p) => [`${p.item_type}:${p.category_id}:${p.item_id}`, p])
  );

  const layoutTabs = fullTabs.map((tab) => {
    const cards = [];

    // Catégories de l'onglet
    const catRows = db.prepare(`
      SELECT c.*
      FROM categories c
      LEFT JOIN user_added_categories uac ON uac.category_id = c.id AND uac.user_id = ? AND uac.tab_id = ?
      WHERE (c.user_id = ? AND c.tab_id = ?) OR (c.is_shared = 1 AND uac.user_id IS NOT NULL)
      ORDER BY c.position ASC, c.id ASC
    `).all(userId, tab.id, userId, tab.id);

    for (const cat of catRows) {
      const pref = cardPrefByKey.get(`${tab.id}:category:${cat.id}`);
      const items = [];

      const catSites = db.prepare(`
        SELECT us.site_id, us.position, s.url, s.lan_url
        FROM user_sites us
        JOIN sites s ON s.id = us.site_id
        WHERE us.user_id = ? AND us.category_id = ?
          AND (s.is_shared = 1 OR s.owner_user_id = ?)
        ORDER BY us.position ASC, s.name COLLATE NOCASE ASC
      `).all(userId, cat.id, userId);

      for (const s of catSites) {
        const tp = tilePrefByKey.get(`site:${cat.id}:${s.site_id}`);
        items.push({
          item_type: 'site',
          url: s.url || null,
          lan_url: s.lan_url || null,
          tile_size: tp?.tile_size || 'normal',
          height_mode: tp?.height_mode || null,
          max_items: tp?.max_items ?? null,
          position: Number(s.position) || 0
        });
      }

      const catTabs = db.prepare(`
        SELECT uct.tab_id, uct.position, t.name AS tab_name
        FROM user_category_tabs uct
        JOIN user_tabs t ON t.id = uct.tab_id
        WHERE uct.user_id = ? AND uct.category_id = ?
        ORDER BY uct.position ASC, t.position ASC, t.id ASC
      `).all(userId, cat.id);
      for (const t of catTabs) {
        const tp = tilePrefByKey.get(`tab:${cat.id}:${t.tab_id}`);
        items.push({
          item_type: 'tab',
          tab_name: t.tab_name,
          tab_index: tabIndexById.has(t.tab_id) ? tabIndexById.get(t.tab_id) : null,
          tile_size: tp?.tile_size || 'normal',
          height_mode: tp?.height_mode || null,
          max_items: tp?.max_items ?? null,
          position: Number(t.position) || 0
        });
      }

      items.sort((a, b) => (Number(a.position) || 0) - (Number(b.position) || 0));

      cards.push({
        card_type: 'category',
        name: cat.name,
        is_shared: Boolean(cat.is_shared),
        icon: cat.icon || '',
        color: cat.color || '',
        min_age: cat.min_age ?? null,
        col_span: pref?.col_span || 1,
        tile_size: pref?.tile_size || null,
        height_mode: pref?.height_mode || null,
        position: pref?.position ?? null,
        minimal_mode: Boolean(pref?.minimal_mode),
        items
      });
    }

    // Cartes RSS de l'onglet
    const tabRss = db.prepare(`
      SELECT urc.id, urc.max_items, urc.position, s.url, s.lan_url
      FROM user_rss_cards urc
      JOIN sites s ON s.id = urc.site_id
      WHERE urc.user_id = ? AND urc.tab_id = ? AND s.is_rss = 1
      ORDER BY urc.position ASC, urc.id ASC
    `).all(userId, tab.id);
    for (const r of tabRss) {
      const pref = cardPrefByKey.get(`${tab.id}:rss:${r.id}`);
      cards.push({
        card_type: 'rss',
        url: r.url || null,
        lan_url: r.lan_url || null,
        max_items: Number(r.max_items) || 15,
        col_span: pref?.col_span || 1,
        tile_size: pref?.tile_size || null,
        height_mode: pref?.height_mode || null,
        position: pref?.position ?? null,
        minimal_mode: Boolean(pref?.minimal_mode)
      });
    }

    // Boîtes de recherche de l'onglet
    const tabSearch = db.prepare(`
      SELECT usb.id, se.url_template
      FROM user_search_boxes usb
      JOIN search_engines se ON se.id = usb.search_engine_id
      WHERE usb.user_id = ? AND usb.tab_id = ?
      ORDER BY usb.position ASC, usb.id ASC
    `).all(userId, tab.id);
    for (const sb of tabSearch) {
      const pref = cardPrefByKey.get(`${tab.id}:search_box:${sb.id}`);
      cards.push({
        card_type: 'search_box',
        url_template: sb.url_template,
        col_span: pref?.col_span || 1,
        tile_size: pref?.tile_size || null,
        height_mode: pref?.height_mode || null,
        position: pref?.position ?? null,
        minimal_mode: Boolean(pref?.minimal_mode)
      });
    }

    // Widgets de l'onglet
    const tabWidgets = db.prepare(`
      SELECT * FROM user_widgets WHERE user_id = ? AND tab_id = ? ORDER BY position ASC, id ASC
    `).all(userId, tab.id);
    for (const w of tabWidgets) {
      const pref = cardPrefByKey.get(`${tab.id}:widget:${w.id}`);
      let parsedConfig = {};
      try {
        parsedConfig = JSON.parse(w.config || '{}');
      } catch {
        parsedConfig = {};
      }
      cards.push({
        card_type: 'widget',
        widget_type: w.widget_type,
        title: w.title || '',
        config: parsedConfig,
        col_span: pref?.col_span || 1,
        tile_size: pref?.tile_size || null,
        height_mode: pref?.height_mode || null,
        position: pref?.position ?? null,
        minimal_mode: Boolean(pref?.minimal_mode)
      });
    }

    cards.sort((a, b) => {
      const pa = a.position ?? Number.MAX_SAFE_INTEGER;
      const pb = b.position ?? Number.MAX_SAFE_INTEGER;
      return pa - pb;
    });

    return {
      name: tab.name,
      icon: tab.icon || 'Home',
      position: Number(tab.position) || 0,
      cards
    };
  });

  const hiddenCategories = db.prepare(`
    SELECT c.name
    FROM user_hidden_categories uhc
    JOIN categories c ON c.id = uhc.category_id
    WHERE uhc.user_id = ?
  `).all(userId).map((r) => r.name);

  // Étiquettes privées du membre (associées aux sites/RSS et catégories partagées)
  const tagRows = db.prepare('SELECT id, name, color FROM user_tags WHERE user_id = ? ORDER BY name COLLATE NOCASE ASC, id ASC').all(userId);
  const tagSiteStmt = db.prepare(`
    SELECT s.url, s.lan_url
    FROM user_tag_items uti
    JOIN sites s ON s.id = uti.item_id
    WHERE uti.tag_id = ? AND uti.item_type = 'site'
  `);
  const tagCatStmt = db.prepare(`
    SELECT c.name
    FROM user_tag_items uti
    JOIN categories c ON c.id = uti.item_id
    WHERE uti.tag_id = ? AND uti.item_type = 'category' AND c.is_shared = 1
  `);
  const exportedTags = tagRows.map((tag) => ({
    name: tag.name,
    color: tag.color || '',
    site_urls: tagSiteStmt.all(tag.id).map((s) => s.url || s.lan_url).filter(Boolean),
    category_names: tagCatStmt.all(tag.id).map((c) => c.name).filter(Boolean)
  }));

  return {
    version: 2,
    exported_at: new Date().toISOString(),
    member: {
      id: userRow.id,
      username: userRow.username,
      display_name: userRow.display_name
    },
    sites: [...byUrlKey.values()],
    tags: exportedTags,
    layout: {
      display: {
        theme: userRow.theme === 'light' ? 'light' : 'dark',
        language: normalizeUiLanguage(userRow.language) || 'en',
        ui_preferences: normalizeUiPreferences(userRow.ui_preferences),
        widgets_enabled: Boolean(userRow.widgets_enabled),
        weather_enabled: Boolean(userRow.weather_enabled),
        weather_city: userRow.weather_city || 'Paris',
        clock_enabled: Boolean(userRow.clock_enabled),
        search_enabled: Boolean(userRow.search_enabled),
        search_engine: userRow.search_engine || 'google'
      },
      hidden_categories: hiddenCategories,
      tabs: layoutTabs
    }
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
