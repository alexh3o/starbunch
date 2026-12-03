const express = require('express');
const { db, serializeLink, parseLanguages, parseDescription } = require('../db');
const { requireAuth, canEditCategory } = require('../middleware/auth');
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

function loadLinkCategoriesMap(linkIds) {
  const map = new Map();
  if (!Array.isArray(linkIds) || linkIds.length === 0) return map;

  const placeholders = linkIds.map(() => '?').join(',');
  const rows = db.prepare(`
    SELECT lc.link_id, lc.category_id, lc.is_primary, c.name, c.icon, c.color
    FROM link_categories lc
    JOIN categories c ON c.id = lc.category_id
    WHERE lc.link_id IN (${placeholders})
    ORDER BY lc.is_primary DESC, c.position ASC, c.id ASC
  `).all(...linkIds);

  for (const r of rows) {
    if (!map.has(r.link_id)) {
      map.set(r.link_id, { categories: [], primaryCategoryId: null });
    }
    const entry = map.get(r.link_id);
    entry.categories.push({
      id: r.category_id,
      name: r.name,
      icon: r.icon || '',
      color: r.color || '',
      is_primary: Boolean(r.is_primary)
    });
    if (r.is_primary) entry.primaryCategoryId = r.category_id;
  }

  return map;
}

function loadSerializedLink(linkId) {
  const row = db.prepare('SELECT * FROM links WHERE id = ?').get(linkId);
  if (!row) return null;
  const metaMap = loadLinkCategoriesMap([linkId]);
  const meta = metaMap.get(linkId) || { categories: [], primaryCategoryId: null };
  return serializeLink(row, meta);
}

function resolveLinkCategoriesInput(body) {
  let rawIds = [];
  if (Array.isArray(body?.category_ids)) {
    rawIds = body.category_ids;
  } else if (body?.category_id !== undefined) {
    rawIds = [body.category_id];
  }

  const parsedIds = [...new Set(rawIds.map(Number))];
  if (parsedIds.length === 0 || parsedIds.some((id) => !Number.isInteger(id) || id <= 0)) {
    return { error: 'Veuillez sélectionner au moins une catégorie valide.' };
  }
  if (parsedIds.length > 20) {
    return { error: 'Maximum 20 catégories par lien.' };
  }

  let primaryId = null;
  if (body?.primary_category_id === null) {
    primaryId = null;
  } else if (body?.primary_category_id !== undefined && body?.primary_category_id !== '') {
    const parsedPrimary = Number(body.primary_category_id);
    if (!Number.isInteger(parsedPrimary) || parsedPrimary <= 0) {
      return { error: 'Catégorie principale invalide.' };
    }
    if (!parsedIds.includes(parsedPrimary)) {
      parsedIds.unshift(parsedPrimary);
    }
    primaryId = parsedPrimary;
  } else {
    primaryId = parsedIds[0];
  }

  return { categoryIds: parsedIds, primaryCategoryId: primaryId };
}

// POST /api/links - Ajouter un lien et mettre en cache son favicon
router.post('/', async (req, res) => {
  const title = String(req.body?.title || '').trim();
  const normalizedUrl = normalizeAndValidateUrl(req.body?.url);
  const languages = parseLanguages(req.body?.languages);
  const description = parseDescription(req.body?.description);

  if (title.length < 1 || title.length > 100) {
    return res.status(400).json({ error: 'Le titre doit contenir entre 1 et 100 caractères.' });
  }
  if (!normalizedUrl) {
    return res.status(400).json({ error: 'URL invalide (http:// ou https:// requis).' });
  }
  if (languages === null) {
    return res.status(400).json({ error: 'Liste de langues invalide (codes ISO ex: fr, en).' });
  }
  if (description === null) {
    return res.status(400).json({ error: 'La description ne peut pas dépasser 4000 caractères.' });
  }

  const catResolution = resolveLinkCategoriesInput(req.body);
  if (catResolution.error) {
    return res.status(400).json({ error: catResolution.error });
  }

  const selectCatStmt = db.prepare('SELECT * FROM categories WHERE id = ?');
  for (const catId of catResolution.categoryIds) {
    const category = selectCatStmt.get(catId);
    if (!category) {
      return res.status(404).json({ error: 'Catégorie introuvable.' });
    }
    if (!canEditCategory(req.user, category)) {
      return res.status(403).json({ error: 'Vous n’avez pas la permission d’ajouter un lien ici.' });
    }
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
  const mainCategoryId = catResolution.primaryCategoryId || catResolution.categoryIds[0];

  try {
    const linkId = db.transaction(() => {
      const posRow = db
        .prepare('SELECT COALESCE(MAX(position), -1) AS maxPos FROM links WHERE category_id = ?')
        .get(mainCategoryId);
      const nextPosition = Number(posRow.maxPos) + 1;

      const info = db.prepare(`
        INSERT INTO links (category_id, title, url, favicon_file, position, languages, description, large_icon_file, screenshot_file)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        mainCategoryId,
        title,
        normalizedUrl,
        faviconFile,
        nextPosition,
        JSON.stringify(languages || []),
        description || '',
        largeIconFile,
        screenshotFile
      );

      const insertJoin = db.prepare(`
        INSERT INTO link_categories (link_id, category_id, is_primary)
        VALUES (?, ?, ?)
      `);
      for (const catId of catResolution.categoryIds) {
        insertJoin.run(info.lastInsertRowid, catId, catId === catResolution.primaryCategoryId ? 1 : 0);
      }

      return Number(info.lastInsertRowid);
    })();

    return res.status(201).json({ link: loadSerializedLink(linkId) });
  } catch (err) {
    deleteMediaFile('icon', largeIconFile);
    deleteMediaFile('screenshot', screenshotFile);
    throw err;
  }
});

// PUT /api/links/reorder - Réordonner / déplacer des liens entre catégories (Drag & Drop)
router.put('/reorder', (req, res) => {
  const items = req.body?.items;
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Liste items invalide.' });
  }

  const selectLink = db.prepare('SELECT * FROM links WHERE id = ?');
  const selectCategory = db.prepare('SELECT * FROM categories WHERE id = ?');

  const validated = [];

  for (const item of items) {
    const linkId = Number(item?.id);
    const targetCategoryId = Number(item?.category_id);
    const sourceCategoryId =
      item?.source_category_id !== undefined && item?.source_category_id !== null
        ? Number(item.source_category_id)
        : null;
    const position = Number(item?.position);

    if (
      !Number.isInteger(linkId) ||
      !Number.isInteger(targetCategoryId) ||
      !Number.isInteger(position) ||
      position < 0
    ) {
      return res.status(400).json({ error: 'Format d’élément invalide pour le réordonnancement.' });
    }

    const existingLink = selectLink.get(linkId);
    if (!existingLink) {
      return res.status(404).json({ error: `Lien ${linkId} introuvable.` });
    }

    const effectiveSourceCatId = sourceCategoryId || existingLink.category_id;
    const sourceCategory = selectCategory.get(effectiveSourceCatId);
    const targetCategory = selectCategory.get(targetCategoryId);
    if (!sourceCategory || !targetCategory) {
      return res.status(404).json({ error: 'Catégorie source ou cible introuvable.' });
    }

    if (!canEditCategory(req.user, sourceCategory) || !canEditCategory(req.user, targetCategory)) {
      return res.status(403).json({ error: 'Permission insuffisante pour déplacer ce lien.' });
    }

    validated.push({
      linkId,
      sourceCategoryId: effectiveSourceCatId,
      targetCategoryId,
      position,
      existingPrimaryCatId: existingLink.category_id
    });
  }

  const updatePosStmt = db.prepare('UPDATE links SET position = ? WHERE id = ?');
  const updateMainCatStmt = db.prepare('UPDATE links SET category_id = ?, position = ? WHERE id = ?');
  const getJoinStmt = db.prepare('SELECT is_primary FROM link_categories WHERE link_id = ? AND category_id = ?');
  const deleteJoinStmt = db.prepare('DELETE FROM link_categories WHERE link_id = ? AND category_id = ?');
  const insertJoinStmt = db.prepare('INSERT OR IGNORE INTO link_categories (link_id, category_id, is_primary) VALUES (?, ?, ?)');

  const reorderTx = db.transaction((entries) => {
    for (const entry of entries) {
      if (entry.sourceCategoryId !== entry.targetCategoryId) {
        const oldJoin = getJoinStmt.get(entry.linkId, entry.sourceCategoryId);
        const wasPrimary = Boolean(oldJoin?.is_primary);
        deleteJoinStmt.run(entry.linkId, entry.sourceCategoryId);
        const existingTarget = getJoinStmt.get(entry.linkId, entry.targetCategoryId);
        if (!existingTarget) {
          insertJoinStmt.run(entry.linkId, entry.targetCategoryId, wasPrimary ? 1 : 0);
        } else if (wasPrimary) {
          db.prepare('UPDATE link_categories SET is_primary = 1 WHERE link_id = ? AND category_id = ?')
            .run(entry.linkId, entry.targetCategoryId);
        }
        if (entry.existingPrimaryCatId === entry.sourceCategoryId) {
          updateMainCatStmt.run(entry.targetCategoryId, entry.position, entry.linkId);
        } else {
          updatePosStmt.run(entry.position, entry.linkId);
        }
      } else {
        updatePosStmt.run(entry.position, entry.linkId);
      }
    }
  });

  reorderTx(validated);
  return res.json({ ok: true });
});

// PATCH /api/links/:id - Modifier un lien
router.patch('/:id', async (req, res) => {
  const linkId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM links WHERE id = ?').get(linkId);
  if (!existing) {
    return res.status(404).json({ error: 'Lien introuvable.' });
  }

  const currentCats = db.prepare(`
    SELECT c.*
    FROM link_categories lc
    JOIN categories c ON c.id = lc.category_id
    WHERE lc.link_id = ?
  `).all(linkId);

  const canEditAny =
    req.user.role === 'admin' ||
    currentCats.some((c) => canEditCategory(req.user, c));

  if (!canEditAny) {
    return res.status(403).json({ error: 'Vous n’avez pas la permission de modifier ce lien.' });
  }

  const updates = [];
  const params = [];

  if (req.body.title !== undefined) {
    const title = String(req.body.title).trim();
    if (title.length < 1 || title.length > 100) {
      return res.status(400).json({ error: 'Titre invalide.' });
    }
    updates.push('title = ?');
    params.push(title);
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

  const hasCategoryUpdate = req.body.category_ids !== undefined || req.body.category_id !== undefined;
  let catResolution = null;
  if (hasCategoryUpdate) {
    catResolution = resolveLinkCategoriesInput(req.body);
    if (catResolution.error) {
      return res.status(400).json({ error: catResolution.error });
    }
    const selectCatStmt = db.prepare('SELECT * FROM categories WHERE id = ?');
    for (const catId of catResolution.categoryIds) {
      const cat = selectCatStmt.get(catId);
      if (!cat) {
        return res.status(404).json({ error: 'Catégorie cible introuvable.' });
      }
      if (!canEditCategory(req.user, cat)) {
        return res.status(403).json({ error: 'Vous n’avez pas la permission de déplacer ce lien dans cette catégorie.' });
      }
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
        const oldRows = db.prepare('SELECT category_id FROM link_categories WHERE link_id = ?').all(linkId);
        const nextIdsSet = new Set(catResolution.categoryIds);

        for (const old of oldRows) {
          if (!nextIdsSet.has(old.category_id)) {
            db.prepare("DELETE FROM user_tile_preferences WHERE item_type = 'link' AND item_id = ? AND category_id = ?")
              .run(linkId, old.category_id);
          }
        }

        db.prepare('DELETE FROM link_categories WHERE link_id = ?').run(linkId);
        const insertJoin = db.prepare('INSERT INTO link_categories (link_id, category_id, is_primary) VALUES (?, ?, ?)');
        for (const catId of catResolution.categoryIds) {
          insertJoin.run(linkId, catId, catId === catResolution.primaryCategoryId ? 1 : 0);
        }

        const nextMainCatId = catResolution.primaryCategoryId || catResolution.categoryIds[0];
        if (nextMainCatId !== existing.category_id) {
          updates.push('category_id = ?');
          params.push(nextMainCatId);
        }
      }

      if (updates.length > 0) {
        params.push(linkId);
        db.prepare(`UPDATE links SET ${updates.join(', ')} WHERE id = ?`).run(...params);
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

  return res.json({ link: loadSerializedLink(linkId) });
});

// DELETE /api/links/:id - Supprimer un lien
router.delete('/:id', (req, res) => {
  const linkId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM links WHERE id = ?').get(linkId);
  if (!existing) {
    return res.status(404).json({ error: 'Lien introuvable.' });
  }

  const currentCats = db.prepare(`
    SELECT c.*
    FROM link_categories lc
    JOIN categories c ON c.id = lc.category_id
    WHERE lc.link_id = ?
  `).all(linkId);

  const canDelete =
    req.user.role === 'admin' ||
    currentCats.some((c) => canEditCategory(req.user, c));

  if (!canDelete) {
    return res.status(403).json({ error: 'Vous n’avez pas la permission de supprimer ce lien.' });
  }

  db.transaction(() => {
    db.prepare("DELETE FROM user_tile_preferences WHERE item_type = 'link' AND item_id = ?").run(linkId);
    db.prepare('DELETE FROM links WHERE id = ?').run(linkId);
  })();

  deleteMediaFile('icon', existing.large_icon_file);
  deleteMediaFile('screenshot', existing.screenshot_file);

  return res.json({ ok: true });
});

module.exports = router;
