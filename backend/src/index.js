const fs = require('fs');
const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');

// Initialise SQLite et les dossiers /data dès le démarrage
const { FAVICONS_DIR, LARGE_ICONS_DIR, SCREENSHOTS_DIR, BACKGROUNDS_DIR, DATA_DIR } = require('./db');
const { isSafeFaviconFilename } = require('./services/favicon');
const { isSafeMediaFilename } = require('./services/media');

const authRoutes = require('./routes/auth');
const usersRoutes = require('./routes/users');
const categoriesRoutes = require('./routes/categories');
const sitesRoutes = require('./routes/sites');
const searchEnginesRoutes = require('./routes/searchEngines');
const languagesRoutes = require('./routes/languages');
const searchBoxesRoutes = require('./routes/searchBoxes');
const rssCardsRoutes = require('./routes/rssCards');
const widgetsRoutes = require('./routes/widgets');
const tabsRoutes = require('./routes/tabs');
const settingsRoutes = require('./routes/settings');
const tagsRoutes = require('./routes/tags');

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.set('trust proxy', 1);
app.use(express.json({ limit: '15mb' }));
app.use(cookieParser());

// Healthcheck
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    app: 'Starbunch',
    timestamp: new Date().toISOString()
  });
});

// Routes API principales
app.use('/api/auth', authRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/categories', categoriesRoutes);
app.use('/api/sites', sitesRoutes);
app.use('/api/search-engines', searchEnginesRoutes);
app.use('/api/languages', languagesRoutes);
app.use('/api/search-boxes', searchBoxesRoutes);
app.use('/api/rss-cards', rssCardsRoutes);
app.use('/api/widgets', widgetsRoutes);
app.use('/api/tabs', tabsRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/tags', tagsRoutes);

// Service sécurisé des favicons mis en cache dans /data/favicons
app.get('/api/favicons/:filename', (req, res) => {
  const { filename } = req.params;
  if (!isSafeFaviconFilename(filename)) {
    return res.status(400).end();
  }

  const filePath = path.join(FAVICONS_DIR, filename);
  if (!fs.existsSync(filePath)) {
    return res.status(404).end();
  }

  res.setHeader('Cache-Control', 'public, max-age=604800');
  return res.sendFile(filePath);
});

// Service sécurisé des médias (grandes icônes & screenshots)
function sendMediaFile(dir, req, res) {
  const { filename } = req.params;
  if (!isSafeMediaFilename(filename)) {
    return res.status(400).end();
  }
  const filePath = path.join(dir, filename);
  if (!fs.existsSync(filePath)) {
    return res.status(404).end();
  }
  res.setHeader('Cache-Control', 'public, max-age=2592000');
  return res.sendFile(filePath);
}

app.get('/api/media/icons/:filename', (req, res) => sendMediaFile(LARGE_ICONS_DIR, req, res));
app.get('/api/media/screenshots/:filename', (req, res) => sendMediaFile(SCREENSHOTS_DIR, req, res));
app.get('/api/media/backgrounds/:filename', (req, res) => sendMediaFile(BACKGROUNDS_DIR, req, res));

// Erreur 404 propre pour les routes API inexistantes
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Service du frontend Vue 3 compilé (présent dans ./public en Docker ou ../../frontend/dist en local)
const dockerPublicDir = path.resolve(__dirname, '../public');
const localDistDir = path.resolve(__dirname, '../../frontend/dist');
const staticDir = fs.existsSync(path.join(dockerPublicDir, 'index.html'))
  ? dockerPublicDir
  : fs.existsSync(path.join(localDistDir, 'index.html'))
    ? localDistDir
    : null;

if (staticDir) {
  app.use(express.static(staticDir));
  app.get('*', (req, res) => {
    res.sendFile(path.join(staticDir, 'index.html'));
  });
} else {
  app.get('*', (req, res) => {
    res.status(200).send(`
      <!doctype html>
      <html lang="fr">
        <head>
          <meta charset="utf-8" />
          <title>Starbunch - API active</title>
          <style>
            body { font-family: system-ui, sans-serif; background: #0f172a; color: #e2e8f0; display: grid; place-items: center; min-height: 100vh; margin: 0; }
            .card { background: #1e293b; padding: 2rem; border-radius: 12px; max-width: 480px; border: 1px solid #334155; }
            code { background: #0f172a; padding: 0.2rem 0.4rem; border-radius: 4px; color: #38bdf8; }
          </style>
        </head>
        <body>
          <div class="card">
            <h1>Starbunch Backend OK</h1>
            <p>Le serveur Express + SQLite tourne correctement.</p>
            <p>Le frontend Vue 3 sera compilé à l'Étape 2.</p>
            <p>Test API : <a href="/api/health" style="color:#38bdf8"><code>/api/health</code></a></p>
          </div>
        </body>
      </html>
    `);
  });
}

// Gestionnaire d'erreurs global
app.use((err, req, res, next) => {
  console.error('[Starbunch Error]', err);
  if (res.headersSent) return next(err);
  return res.status(500).json({ error: 'Internal server error.' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[Starbunch] Serveur démarré sur le port ${PORT} (DATA_DIR=${DATA_DIR})`);
});