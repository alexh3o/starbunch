const express = require('express');
const { db, ensureDefaultTab } = require('../db');
const { requireAuth, canEditTargetUser } = require('../middleware/auth');
const { searchCities, fetchWeather } = require('../services/weather');

const router = express.Router();

router.use(requireAuth);

const ALLOWED_WIDGET_TYPES = ['clock', 'weather'];
const ALLOWED_CLOCK_FORMATS = ['digital', 'analog'];
const ALLOWED_DATE_FORMATS = ['short', 'medium', 'long'];
const ALLOWED_WEATHER_UNITS = ['celsius', 'fahrenheit'];
const ALLOWED_WEATHER_MODES = ['current', 'forecast'];

function parseJsonObject(raw) {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw;
  if (!raw || typeof raw !== 'string') return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function normalizeClockConfig(raw = {}) {
  const format = ALLOWED_CLOCK_FORMATS.includes(raw.format) ? raw.format : 'digital';
  const showDate = raw.show_date === undefined ? true : Boolean(raw.show_date);
  const dateFormat = ALLOWED_DATE_FORMATS.includes(raw.date_format) ? raw.date_format : 'long';
  const showSeconds = raw.show_seconds === undefined ? true : Boolean(raw.show_seconds);
  const timezone = typeof raw.timezone === 'string' ? raw.timezone.trim().slice(0, 80) : '';

  if (timezone) {
    try {
      Intl.DateTimeFormat('fr-FR', { timeZone: timezone });
    } catch {
      return { error: 'Fuseau horaire invalide.' };
    }
  }

  return {
    config: {
      format,
      show_date: showDate,
      date_format: dateFormat,
      show_seconds: showSeconds,
      timezone
    }
  };
}

function normalizeWeatherConfig(raw = {}) {
  const city = String(raw.city || '').trim().slice(0, 120);
  const latitude = Number(raw.latitude);
  const longitude = Number(raw.longitude);
  const unit = ALLOWED_WEATHER_UNITS.includes(raw.unit) ? raw.unit : 'celsius';
  const displayMode = ALLOWED_WEATHER_MODES.includes(raw.display_mode) ? raw.display_mode : 'forecast';
  const forecastDays = Number(raw.forecast_days) === 5 ? 5 : 3;
  const showDetails = raw.show_details === undefined ? true : Boolean(raw.show_details);

  if (!city) {
    return { error: 'Veuillez sélectionner une ville.' };
  }
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    return { error: 'Latitude invalide.' };
  }
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    return { error: 'Longitude invalide.' };
  }

  return {
    config: {
      city,
      latitude,
      longitude,
      unit,
      display_mode: displayMode,
      forecast_days: forecastDays,
      show_details: showDetails
    }
  };
}

function normalizeWidgetConfig(widgetType, rawConfig) {
  if (widgetType === 'clock') return normalizeClockConfig(rawConfig);
  if (widgetType === 'weather') return normalizeWeatherConfig(rawConfig);
  return { error: 'Type de widget invalide.' };
}

function serializeWidget(row) {
  return {
    id: row.id,
    user_id: row.user_id,
    widget_type: row.widget_type,
    title: row.title || '',
    config: parseJsonObject(row.config),
    position: row.position,
    col_span: Number(row.col_span) || 1,
    card_position: row.card_position ?? null,
    minimal_mode: Boolean(row.minimal_mode),
    created_at: row.created_at
  };
}

// GET /api/widgets/weather/search?q=Paris - Recherche de ville pour le widget météo
router.get('/weather/search', async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) {
    return res.json({ cities: [] });
  }
  try {
    const cities = await searchCities(q);
    return res.json({ cities });
  } catch (err) {
    return res.status(502).json({ error: err.message || 'Erreur lors de la recherche de ville.' });
  }
});

// GET /api/widgets?userId=X - Liste les widgets d'un profil
router.get('/', (req, res) => {
  let targetUserId = req.user.id;
  if (req.query.userId !== undefined && req.user.role === 'admin') {
    const parsedId = Number(req.query.userId);
    if (!Number.isInteger(parsedId) || parsedId <= 0) {
      return res.status(400).json({ error: 'Paramètre userId invalide.' });
    }
    targetUserId = parsedId;
  }

  const rawTabId = req.query.tabId !== undefined ? Number(req.query.tabId) : null;
  const tabId = rawTabId && Number.isInteger(rawTabId) && rawTabId > 0
    ? rawTabId
    : ensureDefaultTab(targetUserId).id;

  const rows = db
    .prepare(
      `SELECT uw.id, uw.user_id, uw.widget_type, uw.title, uw.config, uw.position, uw.created_at,
              COALESCE(ucp.col_span, 1) AS col_span,
              ucp.position AS card_position,
              COALESCE(ucp.minimal_mode, 0) AS minimal_mode
       FROM user_widgets uw
       LEFT JOIN user_card_preferences ucp
         ON ucp.user_id = uw.user_id AND ucp.card_type = 'widget' AND ucp.card_id = uw.id AND ucp.tab_id = ?
       WHERE uw.user_id = ? AND uw.tab_id = ?
       ORDER BY uw.position ASC, uw.id ASC`
    )
    .all(tabId, targetUserId, tabId);

  return res.json({ widgets: rows.map(serializeWidget) });
});

// POST /api/widgets - Ajouter un widget sur la page d'un profil
router.post('/', (req, res) => {
  const widgetType = String(req.body?.widget_type || '').trim();
  const targetUserId =
    req.user.role === 'admin' && req.body?.user_id !== undefined && req.body?.user_id !== null
      ? Number(req.body.user_id)
      : req.user.id;

  if (!ALLOWED_WIDGET_TYPES.includes(widgetType)) {
    return res.status(400).json({ error: 'Type de widget invalide.' });
  }
  if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
    return res.status(400).json({ error: 'Profil cible invalide.' });
  }
  if (!canEditTargetUser(req.user, targetUserId)) {
    return res.status(403).json({ error: 'Ce profil est verrouillé par un administrateur.' });
  }

  const targetUser = db.prepare('SELECT id FROM users WHERE id = ?').get(targetUserId);
  if (!targetUser) {
    return res.status(404).json({ error: 'Profil cible introuvable.' });
  }

  const normalized = normalizeWidgetConfig(widgetType, req.body?.config || {});
  if (normalized.error) {
    return res.status(400).json({ error: normalized.error });
  }

  const defaultTitle = widgetType === 'clock' ? 'Horloge' : normalized.config.city;
  const title = String(req.body?.title ?? defaultTitle).trim().slice(0, 60) || defaultTitle;

  const rawTabId = req.body?.tab_id !== undefined && req.body?.tab_id !== null ? Number(req.body.tab_id) : null;
  const tabId = rawTabId && Number.isInteger(rawTabId) && rawTabId > 0
    ? rawTabId
    : ensureDefaultTab(targetUserId).id;

  const maxPos = db
    .prepare('SELECT COALESCE(MAX(position), -1) AS max_pos FROM user_widgets WHERE user_id = ? AND tab_id = ?')
    .get(targetUserId, tabId).max_pos;

  const result = db
    .prepare('INSERT INTO user_widgets (user_id, widget_type, title, config, tab_id, position) VALUES (?, ?, ?, ?, ?, ?)')
    .run(targetUserId, widgetType, title, JSON.stringify(normalized.config), tabId, maxPos + 1);

  const created = db
    .prepare(
      `SELECT uw.id, uw.user_id, uw.widget_type, uw.title, uw.config, uw.position, uw.created_at,
              1 AS col_span, NULL AS card_position, 0 AS minimal_mode
       FROM user_widgets uw
       WHERE uw.id = ?`
    )
    .get(result.lastInsertRowid);

  return res.status(201).json({ widget: serializeWidget(created) });
});

// PATCH /api/widgets/:id - Modifier la configuration ou le titre d'un widget
router.patch('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Identifiant invalide.' });
  }

  const existing = db.prepare('SELECT * FROM user_widgets WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Widget introuvable.' });
  }
  if (!canEditTargetUser(req.user, existing.user_id)) {
    return res.status(403).json({ error: 'Accès refusé.' });
  }

  const currentConfig = parseJsonObject(existing.config);
  const mergedConfig = req.body?.config ? { ...currentConfig, ...req.body.config } : currentConfig;
  const normalized = normalizeWidgetConfig(existing.widget_type, mergedConfig);
  if (normalized.error) {
    return res.status(400).json({ error: normalized.error });
  }

  const nextTitle =
    req.body?.title !== undefined
      ? String(req.body.title).trim().slice(0, 60) || (existing.widget_type === 'clock' ? 'Horloge' : normalized.config.city)
      : existing.title;

  db.prepare('UPDATE user_widgets SET title = ?, config = ? WHERE id = ?')
    .run(nextTitle, JSON.stringify(normalized.config), id);

  const updated = db
    .prepare(
      `SELECT uw.id, uw.user_id, uw.widget_type, uw.title, uw.config, uw.position, uw.created_at,
              COALESCE(ucp.col_span, 1) AS col_span,
              ucp.position AS card_position,
              COALESCE(ucp.minimal_mode, 0) AS minimal_mode
       FROM user_widgets uw
       LEFT JOIN user_card_preferences ucp
         ON ucp.user_id = uw.user_id AND ucp.card_type = 'widget' AND ucp.card_id = uw.id
       WHERE uw.id = ?`
    )
    .get(id);

  return res.json({ widget: serializeWidget(updated) });
});

// DELETE /api/widgets/:id - Supprimer un widget
router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Identifiant invalide.' });
  }

  const existing = db.prepare('SELECT * FROM user_widgets WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Widget introuvable.' });
  }
  if (!canEditTargetUser(req.user, existing.user_id)) {
    return res.status(403).json({ error: 'Accès refusé.' });
  }

  db.prepare('DELETE FROM user_widgets WHERE id = ?').run(id);
  db.prepare("DELETE FROM user_card_preferences WHERE user_id = ? AND card_type = 'widget' AND card_id = ?")
    .run(existing.user_id, id);

  return res.json({ ok: true });
});

// GET /api/widgets/:id/weather - Récupérer les données météo d'un widget
router.get('/:id/weather', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Identifiant invalide.' });
  }

  const existing = db.prepare('SELECT * FROM user_widgets WHERE id = ?').get(id);
  if (!existing || existing.widget_type !== 'weather') {
    return res.status(404).json({ error: 'Widget météo introuvable.' });
  }
  if (existing.user_id !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Accès refusé.' });
  }

  const config = parseJsonObject(existing.config);
  const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';

  try {
    const weather = await fetchWeather({
      latitude: config.latitude,
      longitude: config.longitude,
      unit: config.unit,
      forceRefresh
    });
    return res.json({ weather });
  } catch (err) {
    return res.status(502).json({ error: err.message || 'Impossible de charger la météo.' });
  }
});

module.exports = router;
