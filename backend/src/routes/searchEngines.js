const express = require('express');
const { db, serializeSearchEngine, getUserAge, isAllowed, parseMinAge } = require('../db');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { fetchAndCacheFavicon } = require('../services/favicon');

const router = express.Router();

router.use(requireAuth);

function validateUrlTemplate(raw) {
  const str = String(raw || '').trim();
  if (!str || !str.includes('%s')) return null;
  try {
    const testUrl = new URL(str.replace(/%s/g, 'test'));
    if (testUrl.protocol !== 'http:' && testUrl.protocol !== 'https:') {
      return null;
    }
    return str;
  } catch {
    return null;
  }
}

async function resolveEngineFavicon(urlTemplate) {
  try {
    const sampleUrl = urlTemplate.replace(/%s/g, 'test');
    return await fetchAndCacheFavicon(sampleUrl);
  } catch {
    return null;
  }
}

// GET /api/search-engines - Liste les moteurs disponibles (tous pour admin avec ?all=1, sinon filtrés par âge et partage)
router.get('/', (req, res) => {
  if (req.query.all === '1') {
    if (req.user.role === 'admin') {
      const rows = db.prepare('SELECT * FROM search_engines ORDER BY name COLLATE NOCASE ASC, id ASC').all();
      return res.json({ searchEngines: rows.map(serializeSearchEngine) });
    }
    if (!req.user.parental_control) {
      const rows = db
        .prepare('SELECT * FROM search_engines WHERE is_shared = 1 OR owner_user_id = ? ORDER BY name COLLATE NOCASE ASC, id ASC')
        .all(req.user.id);
      return res.json({ searchEngines: rows.map(serializeSearchEngine) });
    }
    return res.status(403).json({ error: 'Accès refusé.' });
  }

  let targetUserId = req.user.id;
  if (req.query.userId !== undefined && req.user.role === 'admin') {
    const parsedId = Number(req.query.userId);
    if (!Number.isInteger(parsedId) || parsedId <= 0) {
      return res.status(400).json({ error: 'Paramètre userId invalide.' });
    }
    targetUserId = parsedId;
  }

  const targetUser = db.prepare('SELECT * FROM users WHERE id = ?').get(targetUserId);
  if (!targetUser) {
    return res.status(404).json({ error: 'Profil cible introuvable.' });
  }

  const rows = db
    .prepare('SELECT * FROM search_engines WHERE is_shared = 1 OR owner_user_id = ? ORDER BY name COLLATE NOCASE ASC, id ASC')
    .all(targetUserId);

  const age = getUserAge(targetUser);
  const allowed = rows.filter((row) => isAllowed(age, row.min_age));
  return res.json({ searchEngines: allowed.map(serializeSearchEngine) });
});

// POST /api/search-engines - Ajouter un moteur de recherche (admin ou membre sans contrôle parental)
router.post('/', async (req, res) => {
  if (req.user.role !== 'admin' && req.user.parental_control) {
    return res.status(403).json({ error: 'Vous n’avez pas la permission de créer un moteur de recherche.' });
  }

  const name = String(req.body?.name || '').trim();
  const urlTemplate = validateUrlTemplate(req.body?.url_template);
  const minAge = req.body?.min_age === undefined ? null : parseMinAge(req.body.min_age);

  if (name.length < 1 || name.length > 60) {
    return res.status(400).json({ error: 'Le nom du moteur doit contenir entre 1 et 60 caractères.' });
  }
  if (!urlTemplate) {
    return res.status(400).json({ error: 'L’URL doit être valide (http/https) et contenir %s.' });
  }
  if (Number.isNaN(minAge)) {
    return res.status(400).json({ error: 'Âge minimum invalide (entier entre 0 et 99).' });
  }

  const isShared = req.body?.is_shared === undefined
    ? req.user.role === 'admin'
    : Boolean(req.body.is_shared);
  const ownerUserId = isShared ? null : req.user.id;

  const faviconFile = await resolveEngineFavicon(urlTemplate);

  const result = db
    .prepare(
      'INSERT INTO search_engines (name, url_template, min_age, favicon_file, is_shared, owner_user_id) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(name, urlTemplate, minAge, faviconFile, isShared ? 1 : 0, ownerUserId);

  const created = db.prepare('SELECT * FROM search_engines WHERE id = ?').get(result.lastInsertRowid);
  return res.status(201).json({ searchEngine: serializeSearchEngine(created) });
});

// PATCH /api/search-engines/:id - Modifier un moteur de recherche
router.patch('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Identifiant invalide.' });
  }

  const existing = db.prepare('SELECT * FROM search_engines WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Moteur de recherche introuvable.' });
  }

  const canEdit =
    req.user.role === 'admin' ||
    (!req.user.parental_control && !existing.is_shared && Number(existing.owner_user_id) === req.user.id);
  if (!canEdit) {
    return res.status(403).json({ error: 'Vous n’avez pas la permission de modifier ce moteur de recherche.' });
  }

  const updates = [];
  const params = [];

  if (req.body?.name !== undefined) {
    const name = String(req.body.name || '').trim();
    if (name.length < 1 || name.length > 60) {
      return res.status(400).json({ error: 'Le nom du moteur doit contenir entre 1 et 60 caractères.' });
    }
    updates.push('name = ?');
    params.push(name);
  }

  if (req.body?.url_template !== undefined) {
    const urlTemplate = validateUrlTemplate(req.body.url_template);
    if (!urlTemplate) {
      return res.status(400).json({ error: 'L’URL doit être valide (http/https) et contenir %s.' });
    }
    updates.push('url_template = ?');
    params.push(urlTemplate);

    if (urlTemplate !== existing.url_template) {
      const faviconFile = await resolveEngineFavicon(urlTemplate);
      updates.push('favicon_file = ?');
      params.push(faviconFile);
    }
  }

  if (req.body?.min_age !== undefined) {
    const minAge = parseMinAge(req.body.min_age);
    if (Number.isNaN(minAge)) {
      return res.status(400).json({ error: 'Âge minimum invalide (entier entre 0 et 99).' });
    }
    updates.push('min_age = ?');
    params.push(minAge);
  }

  if (req.body?.is_shared !== undefined && req.user.role === 'admin') {
    const isShared = Boolean(req.body.is_shared);
    updates.push('is_shared = ?');
    params.push(isShared ? 1 : 0);
    updates.push('owner_user_id = ?');
    params.push(isShared ? null : (existing.owner_user_id || req.user.id));
  }

  if (updates.length > 0) {
    params.push(id);
    db.prepare(`UPDATE search_engines SET ${updates.join(', ')} WHERE id = ?`).run(...params);
  }

  const updated = db.prepare('SELECT * FROM search_engines WHERE id = ?').get(id);
  return res.json({ searchEngine: serializeSearchEngine(updated) });
});

// DELETE /api/search-engines/:id - Supprimer un moteur de recherche
router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Identifiant invalide.' });
  }

  const existing = db.prepare('SELECT id, is_shared, owner_user_id FROM search_engines WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Moteur de recherche introuvable.' });
  }

  const canDelete =
    req.user.role === 'admin' ||
    (!req.user.parental_control && !existing.is_shared && Number(existing.owner_user_id) === req.user.id);
  if (!canDelete) {
    return res.status(403).json({ error: 'Vous n’avez pas la permission de supprimer ce moteur de recherche.' });
  }

  db.prepare('DELETE FROM search_engines WHERE id = ?').run(id);
  return res.json({ deleted: true });
});

module.exports = router;
