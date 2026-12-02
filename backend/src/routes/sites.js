const express = require('express');
const {
  db,
  serializeSite,
  getUserAge,
  isAllowed,
  parseMinAge
} = require('../db');
const { requireAuth, requireAdmin, canEditTargetUser } = require('../middleware/auth');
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

// Retrouve une catégorie partagée par son nom (insensible à la casse) ou la crée.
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

function loadSiteWithCategory(siteId) {
  return db.prepare(`
    SELECT s.*, c.name AS category_name, c.min_age AS category_min_age
    FROM sites s
    JOIN categories c ON c.id = s.category_id
    WHERE s.id = ?
  `).get(siteId);
}

function serializeAdminSite(row) {
  return {
    ...serializeSite(row, row.category_min_age),
    category_name: row.category_name
  };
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
  const selectedIds = new Set(
    db.prepare('SELECT site_id FROM user_sites WHERE user_id = ?').all(targetUserId).map((r) => r.site_id)
  );

  const rows = db.prepare(`
    SELECT s.*, c.name AS category_name, c.icon AS category_icon, c.color AS category_color,
           c.min_age AS category_min_age, c.position AS category_position
    FROM sites s
    JOIN categories c ON c.id = s.category_id
    WHERE c.is_shared = 1
    ORDER BY c.position ASC, c.id ASC, s.name COLLATE NOCASE ASC
  `).all();

  const byCategory = new Map();
  for (const row of rows) {
    const minAge = row.min_age !== null ? row.min_age : row.category_min_age;
    if (!isAllowed(age, minAge)) continue;

    if (!byCategory.has(row.category_id)) {
      byCategory.set(row.category_id, {
        id: row.category_id,
        name: row.category_name,
        icon: row.category_icon || '',
        color: row.category_color || '',
        sites: []
      });
    }
    byCategory.get(row.category_id).sites.push({
      ...serializeSite(row, row.category_min_age),
      selected: selectedIds.has(row.id)
    });
  }

  return res.json({ categories: [...byCategory.values()], targetUserId });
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

  const age = getUserAge(targetUser);
  const categorySites = db.prepare('SELECT * FROM sites WHERE category_id = ?').all(categoryId);
  const allowedIds = new Set(
    categorySites
      .filter((s) => isAllowed(age, s.min_age !== null ? s.min_age : category.min_age))
      .map((s) => s.id)
  );

  const wanted = [...new Set(siteIds.map(Number))];
  if (wanted.some((id) => !allowedIds.has(id))) {
    return res.status(400).json({ error: 'Un ou plusieurs sites ne sont pas disponibles pour ce profil.' });
  }

  const deleteStmt = db.prepare('DELETE FROM user_sites WHERE user_id = ? AND site_id = ?');
  const insertStmt = db.prepare('INSERT OR IGNORE INTO user_sites (user_id, site_id) VALUES (?, ?)');

  const saveTx = db.transaction(() => {
    // On remplace toute la sélection de cette catégorie (y compris d'éventuels sites devenus interdits)
    for (const site of categorySites) {
      deleteStmt.run(targetUserId, site.id);
    }
    for (const id of wanted) {
      insertStmt.run(targetUserId, id);
    }
  });
  saveTx();

  return res.json({ ok: true });
});

// ---------------------------------------------------------------------------
// Routes administrateur : gestion du catalogue
// ---------------------------------------------------------------------------
router.use(requireAdmin);

// GET /api/sites - Catalogue complet + catégories partagées triées par fréquence d'utilisation
router.get('/', (req, res) => {
  const siteRows = db.prepare(`
    SELECT s.*, c.name AS category_name, c.min_age AS category_min_age
    FROM sites s
    JOIN categories c ON c.id = s.category_id
    ORDER BY c.name COLLATE NOCASE ASC, s.name COLLATE NOCASE ASC
  `).all();

  const categoryRows = db.prepare(`
    SELECT c.id, c.name, c.icon, c.color, c.min_age,
           (SELECT COUNT(*) FROM sites s WHERE s.category_id = c.id) AS site_count
    FROM categories c
    WHERE c.is_shared = 1
    ORDER BY site_count DESC, c.name COLLATE NOCASE ASC
  `).all();

  return res.json({
    sites: siteRows.map(serializeAdminSite),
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

// POST /api/sites - Ajouter un site au catalogue
router.post('/', async (req, res) => {
  const name = String(req.body?.name || '').trim();
  const normalizedUrl = normalizeAndValidateUrl(req.body?.url);
  const categoryName = validateCategoryName(req.body?.category);
  const minAge = parseMinAge(req.body?.min_age);

  if (name.length < 1 || name.length > 100) {
    return res.status(400).json({ error: 'Le nom du site doit contenir entre 1 et 100 caractères.' });
  }
  if (!normalizedUrl) {
    return res.status(400).json({ error: 'URL invalide (http:// ou https:// requis).' });
  }
  if (!categoryName) {
    return res.status(400).json({ error: 'La catégorie doit contenir entre 1 et 60 caractères.' });
  }
  if (Number.isNaN(minAge)) {
    return res.status(400).json({ error: 'Âge minimum invalide (entier entre 0 et 99).' });
  }

  const category = findOrCreateSharedCategory(categoryName);
  const faviconFile = await fetchAndCacheFavicon(normalizedUrl);

  const info = db.prepare(`
    INSERT INTO sites (category_id, name, url, min_age, favicon_file)
    VALUES (?, ?, ?, ?, ?)
  `).run(category.id, name, normalizedUrl, minAge === undefined ? null : minAge, faviconFile);

  return res.status(201).json({ site: serializeAdminSite(loadSiteWithCategory(info.lastInsertRowid)) });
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

  if (req.body.category !== undefined) {
    const categoryName = validateCategoryName(req.body.category);
    if (!categoryName) {
      return res.status(400).json({ error: 'La catégorie doit contenir entre 1 et 60 caractères.' });
    }
    const category = findOrCreateSharedCategory(categoryName);
    if (category.id !== existing.category_id) {
      updates.push('category_id = ?');
      params.push(category.id);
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
    params.push(siteId);
    db.prepare(`UPDATE sites SET ${updates.join(', ')} WHERE id = ?`).run(...params);
  }

  return res.json({ site: serializeAdminSite(loadSiteWithCategory(siteId)) });
});

// DELETE /api/sites/:id - Supprimer un site (retiré aussi des sélections des utilisateurs)
router.delete('/:id', (req, res) => {
  const siteId = Number(req.params.id);
  const existing = db.prepare('SELECT id FROM sites WHERE id = ?').get(siteId);
  if (!existing) {
    return res.status(404).json({ error: 'Site introuvable.' });
  }

  db.prepare('DELETE FROM sites WHERE id = ?').run(siteId);
  return res.json({ ok: true });
});

module.exports = router;
