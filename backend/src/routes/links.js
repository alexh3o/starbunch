const express = require('express');
const { db, serializeLink } = require('../db');
const { requireAuth, canEditCategory } = require('../middleware/auth');
const { fetchAndCacheFavicon } = require('../services/favicon');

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

// POST /api/links - Ajouter un lien et mettre en cache son favicon
router.post('/', async (req, res) => {
  const categoryId = Number(req.body?.category_id);
  const title = String(req.body?.title || '').trim();
  const normalizedUrl = normalizeAndValidateUrl(req.body?.url);

  if (!Number.isInteger(categoryId) || categoryId <= 0) {
    return res.status(400).json({ error: 'Catégorie invalide.' });
  }
  if (title.length < 1 || title.length > 100) {
    return res.status(400).json({ error: 'Le titre doit contenir entre 1 et 100 caractères.' });
  }
  if (!normalizedUrl) {
    return res.status(400).json({ error: 'URL invalide (http:// ou https:// requis).' });
  }

  const category = db.prepare('SELECT * FROM categories WHERE id = ?').get(categoryId);
  if (!category) {
    return res.status(404).json({ error: 'Catégorie introuvable.' });
  }
  if (!canEditCategory(req.user, category)) {
    return res.status(403).json({ error: 'Vous n’avez pas la permission d’ajouter un lien ici.' });
  }

  const faviconFile = await fetchAndCacheFavicon(normalizedUrl);
  const posRow = db
    .prepare('SELECT COALESCE(MAX(position), -1) AS maxPos FROM links WHERE category_id = ?')
    .get(categoryId);

  const nextPosition = Number(posRow.maxPos) + 1;

  const info = db.prepare(`
    INSERT INTO links (category_id, title, url, favicon_file, position)
    VALUES (?, ?, ?, ?, ?)
  `).run(categoryId, title, normalizedUrl, faviconFile, nextPosition);

  const created = db.prepare('SELECT * FROM links WHERE id = ?').get(info.lastInsertRowid);
  return res.status(201).json({ link: serializeLink(created) });
});

// PUT /api/links/reorder - Réordonner / déplacer des liens entre catégories (Drag & Drop)
router.put('/reorder', (req, res) => {
  const items = req.body?.items;
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Liste items invalide.' });
  }

  const selectLink = db.prepare('SELECT * FROM links WHERE id = ?');
  const selectCategory = db.prepare('SELECT * FROM categories WHERE id = ?');
  const updateLink = db.prepare('UPDATE links SET category_id = ?, position = ? WHERE id = ?');

  const validated = [];

  for (const item of items) {
    const linkId = Number(item?.id);
    const targetCategoryId = Number(item?.category_id);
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

    const sourceCategory = selectCategory.get(existingLink.category_id);
    const targetCategory = selectCategory.get(targetCategoryId);
    if (!sourceCategory || !targetCategory) {
      return res.status(404).json({ error: 'Catégorie source ou cible introuvable.' });
    }

    if (!canEditCategory(req.user, sourceCategory) || !canEditCategory(req.user, targetCategory)) {
      return res.status(403).json({ error: 'Permission insuffisante pour déplacer ce lien.' });
    }

    validated.push({ linkId, targetCategoryId, position });
  }

  const reorderTx = db.transaction((entries) => {
    for (const entry of entries) {
      updateLink.run(entry.targetCategoryId, entry.position, entry.linkId);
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

  const currentCategory = db.prepare('SELECT * FROM categories WHERE id = ?').get(existing.category_id);
  if (!canEditCategory(req.user, currentCategory)) {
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

  if (req.body.category_id !== undefined) {
    const nextCategoryId = Number(req.body.category_id);
    if (nextCategoryId !== existing.category_id) {
      const nextCategory = db.prepare('SELECT * FROM categories WHERE id = ?').get(nextCategoryId);
      if (!nextCategory) {
        return res.status(404).json({ error: 'Catégorie cible introuvable.' });
      }
      if (!canEditCategory(req.user, nextCategory)) {
        return res.status(403).json({ error: 'Vous n’avez pas la permission de déplacer ce lien dans cette catégorie.' });
      }
      const posRow = db
        .prepare('SELECT COALESCE(MAX(position), -1) AS maxPos FROM links WHERE category_id = ?')
        .get(nextCategoryId);
      updates.push('category_id = ?');
      params.push(nextCategoryId);
      updates.push('position = ?');
      params.push(Number(posRow.maxPos) + 1);
    }
  }

  if (urlChanged || req.body.refresh_favicon) {
    const faviconFile = await fetchAndCacheFavicon(effectiveUrl, {
      forceRefresh: Boolean(req.body.refresh_favicon)
    });
    updates.push('favicon_file = ?');
    params.push(faviconFile);
  }

  if (updates.length > 0) {
    params.push(linkId);
    db.prepare(`UPDATE links SET ${updates.join(', ')} WHERE id = ?`).run(...params);
  }

  const updated = db.prepare('SELECT * FROM links WHERE id = ?').get(linkId);
  return res.json({ link: serializeLink(updated) });
});

// DELETE /api/links/:id - Supprimer un lien
router.delete('/:id', (req, res) => {
  const linkId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM links WHERE id = ?').get(linkId);
  if (!existing) {
    return res.status(404).json({ error: 'Lien introuvable.' });
  }

  const category = db.prepare('SELECT * FROM categories WHERE id = ?').get(existing.category_id);
  if (!canEditCategory(req.user, category)) {
    return res.status(403).json({ error: 'Vous n’avez pas la permission de supprimer ce lien.' });
  }

  db.prepare('DELETE FROM links WHERE id = ?').run(linkId);
  return res.json({ ok: true });
});

module.exports = router;