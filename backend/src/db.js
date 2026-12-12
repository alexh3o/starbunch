const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(__dirname, '../../data');

const FAVICONS_DIR = path.join(DATA_DIR, 'favicons');
const MEDIA_DIR = path.join(DATA_DIR, 'media');
const LARGE_ICONS_DIR = path.join(MEDIA_DIR, 'icons');
const SCREENSHOTS_DIR = path.join(MEDIA_DIR, 'screenshots');
const BACKGROUNDS_DIR = path.join(MEDIA_DIR, 'backgrounds');
const DB_PATH = path.join(DATA_DIR, 'app.db');

// S'assurer que les dossiers de persistance existent
fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(FAVICONS_DIR, { recursive: true });
fs.mkdirSync(LARGE_ICONS_DIR, { recursive: true });
fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
fs.mkdirSync(BACKGROUNDS_DIR, { recursive: true });

const db = new Database(DB_PATH);

// Optimisations et intégrité référentielle SQLite
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Initialisation du schéma complet (Étapes 1 à 4)
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    display_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('admin', 'user')) DEFAULT 'user',
    is_locked INTEGER NOT NULL DEFAULT 0,
    widgets_enabled INTEGER NOT NULL DEFAULT 1,
    weather_enabled INTEGER NOT NULL DEFAULT 1,
    weather_city TEXT NOT NULL DEFAULT 'Paris',
    clock_enabled INTEGER NOT NULL DEFAULT 1,
    search_enabled INTEGER NOT NULL DEFAULT 1,
    search_engine TEXT NOT NULL DEFAULT 'google',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
  CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);

  CREATE TABLE IF NOT EXISTS user_bg_images (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    filename TEXT NOT NULL,
    original_name TEXT NOT NULL DEFAULT '',
    mode TEXT NOT NULL DEFAULT 'pattern',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_user_bg_images_user ON user_bg_images(user_id, id DESC);

  CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    name TEXT NOT NULL,
    icon TEXT NOT NULL DEFAULT '',
    is_shared INTEGER NOT NULL DEFAULT 0,
    position INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_categories_user_id ON categories(user_id);

  CREATE TABLE IF NOT EXISTS links (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    url TEXT NOT NULL,
    favicon_file TEXT DEFAULT NULL,
    position INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_links_category_id ON links(category_id);

  CREATE TABLE IF NOT EXISTS ignored_domains (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    domain TEXT NOT NULL UNIQUE COLLATE NOCASE,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`);

// ---------------------------------------------------------------------------
// Migrations légères (catalogue de sites, âge minimum, couleur des catégories)
// ---------------------------------------------------------------------------
function columnExists(table, column) {
  return db.prepare(`PRAGMA table_info(${table})`).all().some((c) => c.name === column);
}

if (!columnExists('categories', 'color')) {
  db.exec("ALTER TABLE categories ADD COLUMN color TEXT NOT NULL DEFAULT ''");
}
if (!columnExists('categories', 'min_age')) {
  db.exec('ALTER TABLE categories ADD COLUMN min_age INTEGER DEFAULT NULL');
}
if (!columnExists('users', 'birth_date')) {
  db.exec('ALTER TABLE users ADD COLUMN birth_date TEXT DEFAULT NULL');
}
if (!columnExists('users', 'parental_control')) {
  db.exec('ALTER TABLE users ADD COLUMN parental_control INTEGER NOT NULL DEFAULT 0');
}

db.exec(`
  CREATE TABLE IF NOT EXISTS sites (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category_id INTEGER DEFAULT NULL,
    name TEXT NOT NULL,
    url TEXT NOT NULL,
    min_age INTEGER DEFAULT NULL,
    favicon_file TEXT DEFAULT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
  );

  CREATE INDEX IF NOT EXISTS idx_sites_category_id ON sites(category_id);

  CREATE TABLE IF NOT EXISTS user_sites (
    user_id INTEGER NOT NULL,
    site_id INTEGER NOT NULL,
    category_id INTEGER NOT NULL,
    position INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (user_id, site_id, category_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (site_id) REFERENCES sites(id) ON DELETE CASCADE,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
  );
`);

// ---------------------------------------------------------------------------
// Migrations : thème utilisateur, métadonnées sites/liens, multi-catégories et tailles de tuiles
// ---------------------------------------------------------------------------
if (!columnExists('users', 'theme')) {
  db.exec("ALTER TABLE users ADD COLUMN theme TEXT NOT NULL DEFAULT 'dark'");
}
if (!columnExists('users', 'language')) {
  db.exec("ALTER TABLE users ADD COLUMN language TEXT NOT NULL DEFAULT 'en'");
}

if (!columnExists('sites', 'lan_url')) {
  db.exec('ALTER TABLE sites ADD COLUMN lan_url TEXT DEFAULT NULL');
}
if (!columnExists('links', 'lan_url')) {
  db.exec('ALTER TABLE links ADD COLUMN lan_url TEXT DEFAULT NULL');
}
if (!columnExists('sites', 'is_shared')) {
  db.exec('ALTER TABLE sites ADD COLUMN is_shared INTEGER NOT NULL DEFAULT 1');
}
if (!columnExists('sites', 'owner_user_id')) {
  db.exec('ALTER TABLE sites ADD COLUMN owner_user_id INTEGER DEFAULT NULL REFERENCES users(id) ON DELETE CASCADE');
}
if (!columnExists('sites', 'is_rss')) {
  db.exec('ALTER TABLE sites ADD COLUMN is_rss INTEGER NOT NULL DEFAULT 0');
}

for (const table of ['sites', 'links']) {
  if (!columnExists(table, 'languages')) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN languages TEXT NOT NULL DEFAULT '[]'`);
  }
  if (!columnExists(table, 'description')) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN description TEXT NOT NULL DEFAULT ''`);
  }
  if (!columnExists(table, 'large_icon_file')) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN large_icon_file TEXT DEFAULT NULL`);
  }
  if (!columnExists(table, 'small_icon_file')) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN small_icon_file TEXT DEFAULT NULL`);
  }
  if (!columnExists(table, 'screenshot_file')) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN screenshot_file TEXT DEFAULT NULL`);
  }
}

// Migration idempotente : rendre sites.category_id nullable avec ON DELETE SET NULL
const sitesCatCol = db.prepare('PRAGMA table_info(sites)').all().find((c) => c.name === 'category_id');
const sitesCatFk = db.prepare('PRAGMA foreign_key_list(sites)').all().find((fk) => fk.from === 'category_id');
if ((sitesCatCol && sitesCatCol.notnull === 1) || (sitesCatFk && String(sitesCatFk.on_delete).toUpperCase() !== 'SET NULL')) {
  db.pragma('foreign_keys = OFF');
  db.transaction(() => {
    db.exec(`
      CREATE TABLE sites_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        category_id INTEGER DEFAULT NULL,
        name TEXT NOT NULL,
        url TEXT NOT NULL,
        min_age INTEGER DEFAULT NULL,
        favicon_file TEXT DEFAULT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        is_shared INTEGER NOT NULL DEFAULT 1,
        owner_user_id INTEGER DEFAULT NULL REFERENCES users(id) ON DELETE CASCADE,
        is_rss INTEGER NOT NULL DEFAULT 0,
        languages TEXT NOT NULL DEFAULT '[]',
        description TEXT NOT NULL DEFAULT '',
        large_icon_file TEXT DEFAULT NULL,
        screenshot_file TEXT DEFAULT NULL,
        FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
      );

      INSERT INTO sites_new (
        id, category_id, name, url, min_age, favicon_file, created_at,
        is_shared, owner_user_id, is_rss, languages, description, large_icon_file, screenshot_file
      )
      SELECT
        id, category_id, name, url, min_age, favicon_file, created_at,
        is_shared, owner_user_id, is_rss, languages, description, large_icon_file, screenshot_file
      FROM sites;

      DROP TABLE sites;
      ALTER TABLE sites_new RENAME TO sites;
      CREATE INDEX IF NOT EXISTS idx_sites_category_id ON sites(category_id);
    `);
  })();
  db.pragma('foreign_keys = ON');
}

db.exec(`
  CREATE TABLE IF NOT EXISTS site_categories (
    site_id INTEGER NOT NULL,
    category_id INTEGER NOT NULL,
    is_primary INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (site_id, category_id),
    FOREIGN KEY (site_id) REFERENCES sites(id) ON DELETE CASCADE,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_site_categories_category_id ON site_categories(category_id);

  -- Étiquettes privées par utilisateur (sites/RSS et catégories partagées)
  CREATE TABLE IF NOT EXISTS user_tags (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    color TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE UNIQUE INDEX IF NOT EXISTS idx_user_tags_user_name ON user_tags(user_id, name COLLATE NOCASE);

  CREATE TABLE IF NOT EXISTS user_tag_items (
    tag_id INTEGER NOT NULL,
    item_type TEXT NOT NULL CHECK (item_type IN ('site', 'category')),
    item_id INTEGER NOT NULL,
    PRIMARY KEY (tag_id, item_type, item_id),
    FOREIGN KEY (tag_id) REFERENCES user_tags(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_user_tag_items_lookup ON user_tag_items(item_type, item_id);

  CREATE TABLE IF NOT EXISTS link_categories (
    link_id INTEGER NOT NULL,
    category_id INTEGER NOT NULL,
    is_primary INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (link_id, category_id),
    FOREIGN KEY (link_id) REFERENCES links(id) ON DELETE CASCADE,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_link_categories_category_id ON link_categories(category_id);

  CREATE TABLE IF NOT EXISTS user_tile_preferences (
    user_id INTEGER NOT NULL,
    item_type TEXT NOT NULL CHECK(item_type IN ('site', 'link', 'tab')),
    item_id INTEGER NOT NULL,
    category_id INTEGER NOT NULL,
    tile_size TEXT NOT NULL CHECK(tile_size IN ('mini', 'small', 'normal', 'large', 'xlarge')) DEFAULT 'normal',
    PRIMARY KEY (user_id, item_type, item_id, category_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_user_tile_prefs_user ON user_tile_preferences(user_id);
`);

// Backfill site_categories et link_categories pour les entrées existantes
db.exec(`
  INSERT OR IGNORE INTO site_categories (site_id, category_id, is_primary)
  SELECT s.id, s.category_id, 1
  FROM sites s
  WHERE NOT EXISTS (SELECT 1 FROM site_categories sc WHERE sc.site_id = s.id);

  INSERT OR IGNORE INTO link_categories (link_id, category_id, is_primary)
  SELECT l.id, l.category_id, 1
  FROM links l
  WHERE NOT EXISTS (SELECT 1 FROM link_categories lc WHERE lc.link_id = l.id);
`);

// Migration user_sites : ajouter category_id à la clé primaire
if (!columnExists('user_sites', 'category_id')) {
  const migrateUserSites = db.transaction(() => {
    db.exec(`
      CREATE TABLE user_sites_new (
        user_id INTEGER NOT NULL,
        site_id INTEGER NOT NULL,
        category_id INTEGER NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        PRIMARY KEY (user_id, site_id, category_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (site_id) REFERENCES sites(id) ON DELETE CASCADE,
        FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
      );

      INSERT OR IGNORE INTO user_sites_new (user_id, site_id, category_id, created_at)
      SELECT us.user_id, us.site_id, s.category_id, us.created_at
      FROM user_sites us
      JOIN sites s ON s.id = us.site_id;

      DROP TABLE user_sites;
      ALTER TABLE user_sites_new RENAME TO user_sites;
    `);
  });
  migrateUserSites();
}

db.exec('CREATE INDEX IF NOT EXISTS idx_user_sites_user_cat ON user_sites(user_id, category_id);');

if (!columnExists('user_sites', 'position')) {
  db.exec('ALTER TABLE user_sites ADD COLUMN position INTEGER NOT NULL DEFAULT 0');
}

db.exec(`
  CREATE TABLE IF NOT EXISTS user_hidden_categories (
    user_id INTEGER NOT NULL,
    category_id INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (user_id, category_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_user_hidden_categories_user ON user_hidden_categories(user_id);

  CREATE TABLE IF NOT EXISTS user_added_categories (
    user_id INTEGER NOT NULL,
    category_id INTEGER NOT NULL,
    position INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (user_id, category_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_user_added_categories_user ON user_added_categories(user_id);

  CREATE TABLE IF NOT EXISTS search_engines (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    url_template TEXT NOT NULL,
    min_age INTEGER DEFAULT NULL,
    favicon_file TEXT DEFAULT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS language_tags (
    code TEXT PRIMARY KEY COLLATE NOCASE,
    name TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS user_search_boxes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    search_engine_id INTEGER NOT NULL,
    position INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (search_engine_id) REFERENCES search_engines(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_user_search_boxes_user ON user_search_boxes(user_id);

  CREATE TABLE IF NOT EXISTS user_rss_cards (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    site_id INTEGER NOT NULL,
    position INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (site_id) REFERENCES sites(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_user_rss_cards_user ON user_rss_cards(user_id);

  CREATE TABLE IF NOT EXISTS user_card_preferences (
    user_id INTEGER NOT NULL,
    card_type TEXT NOT NULL CHECK(card_type IN ('category', 'rss', 'search_box', 'widget')),
    card_id INTEGER NOT NULL,
    col_span INTEGER NOT NULL CHECK(col_span BETWEEN 1 AND 3) DEFAULT 1,
    tile_size TEXT CHECK(tile_size IS NULL OR tile_size IN ('mini', 'small', 'normal', 'large', 'xlarge')) DEFAULT NULL,
    PRIMARY KEY (user_id, card_type, card_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS user_widgets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    widget_type TEXT NOT NULL CHECK(widget_type IN ('clock', 'weather')),
    title TEXT NOT NULL DEFAULT '',
    config TEXT NOT NULL DEFAULT '{}',
    position INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_user_widgets_user ON user_widgets(user_id);
`);

if (!columnExists('user_rss_cards', 'max_items')) {
  db.exec('ALTER TABLE user_rss_cards ADD COLUMN max_items INTEGER NOT NULL DEFAULT 15');
}
if (!columnExists('user_card_preferences', 'position')) {
  db.exec('ALTER TABLE user_card_preferences ADD COLUMN position INTEGER DEFAULT NULL');
}
if (!columnExists('user_card_preferences', 'minimal_mode')) {
  db.exec('ALTER TABLE user_card_preferences ADD COLUMN minimal_mode INTEGER NOT NULL DEFAULT 0');
}
if (!columnExists('users', 'ui_preferences')) {
  db.exec("ALTER TABLE users ADD COLUMN ui_preferences TEXT NOT NULL DEFAULT '{}'");
}
if (!columnExists('user_bg_images', 'mode')) {
  db.exec("ALTER TABLE user_bg_images ADD COLUMN mode TEXT NOT NULL DEFAULT 'pattern'");
}
db.exec('CREATE INDEX IF NOT EXISTS idx_user_bg_images_user_mode ON user_bg_images(user_id, mode, id DESC);');
if (!columnExists('search_engines', 'is_shared')) {
  db.exec('ALTER TABLE search_engines ADD COLUMN is_shared INTEGER NOT NULL DEFAULT 1');
}
if (!columnExists('search_engines', 'owner_user_id')) {
  db.exec('ALTER TABLE search_engines ADD COLUMN owner_user_id INTEGER DEFAULT NULL REFERENCES users(id) ON DELETE CASCADE');
}

db.exec(`
  CREATE TABLE IF NOT EXISTS user_tabs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    icon TEXT NOT NULL DEFAULT 'Home',
    position INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_user_tabs_user ON user_tabs(user_id);

  CREATE TABLE IF NOT EXISTS user_category_tabs (
    user_id INTEGER NOT NULL,
    tab_id INTEGER NOT NULL,
    category_id INTEGER NOT NULL,
    position INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (user_id, tab_id, category_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (tab_id) REFERENCES user_tabs(id) ON DELETE CASCADE,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_user_category_tabs_user_cat ON user_category_tabs(user_id, category_id);
`);

// Migration pour autoriser item_type = 'tab' dans user_tile_preferences
const utpSchema = db
  .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'user_tile_preferences'")
  .get();
if (utpSchema && utpSchema.sql && !utpSchema.sql.includes("'tab'")) {
  db.pragma('foreign_keys = OFF');
  db.transaction(() => {
    db.exec(`
      CREATE TABLE user_tile_preferences_new (
        user_id INTEGER NOT NULL,
        item_type TEXT NOT NULL CHECK(item_type IN ('site', 'link', 'tab')),
        item_id INTEGER NOT NULL,
        category_id INTEGER NOT NULL,
        tile_size TEXT NOT NULL CHECK(tile_size IN ('mini', 'small', 'normal', 'large', 'xlarge')) DEFAULT 'normal',
        PRIMARY KEY (user_id, item_type, item_id, category_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
      );
      INSERT INTO user_tile_preferences_new (user_id, item_type, item_id, category_id, tile_size)
      SELECT user_id, item_type, item_id, category_id, tile_size FROM user_tile_preferences;
      DROP TABLE user_tile_preferences;
      ALTER TABLE user_tile_preferences_new RENAME TO user_tile_preferences;
      CREATE INDEX IF NOT EXISTS idx_user_tile_prefs_user ON user_tile_preferences(user_id);
    `);
  })();
  db.pragma('foreign_keys = ON');
}

if (!columnExists('user_tile_preferences', 'height_mode')) {
  db.exec("ALTER TABLE user_tile_preferences ADD COLUMN height_mode TEXT CHECK(height_mode IS NULL OR height_mode IN ('normal', 'large', 'auto')) DEFAULT NULL");
}
if (!columnExists('user_tile_preferences', 'max_items')) {
  db.exec('ALTER TABLE user_tile_preferences ADD COLUMN max_items INTEGER DEFAULT NULL');
}

if (!columnExists('categories', 'tab_id')) {
  db.exec('ALTER TABLE categories ADD COLUMN tab_id INTEGER DEFAULT NULL REFERENCES user_tabs(id) ON DELETE CASCADE');
}
if (!columnExists('user_search_boxes', 'tab_id')) {
  db.exec('ALTER TABLE user_search_boxes ADD COLUMN tab_id INTEGER DEFAULT NULL REFERENCES user_tabs(id) ON DELETE CASCADE');
}
if (!columnExists('user_rss_cards', 'tab_id')) {
  db.exec('ALTER TABLE user_rss_cards ADD COLUMN tab_id INTEGER DEFAULT NULL REFERENCES user_tabs(id) ON DELETE CASCADE');
}
if (!columnExists('user_widgets', 'tab_id')) {
  db.exec('ALTER TABLE user_widgets ADD COLUMN tab_id INTEGER DEFAULT NULL REFERENCES user_tabs(id) ON DELETE CASCADE');
}

// Migration user_added_categories : inclure tab_id dans la clé primaire
if (!columnExists('user_added_categories', 'tab_id')) {
  db.exec(`
    PRAGMA foreign_keys = OFF;
    BEGIN;
    CREATE TABLE user_added_categories_new (
      user_id INTEGER NOT NULL,
      category_id INTEGER NOT NULL,
      tab_id INTEGER NOT NULL DEFAULT 0,
      position INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, category_id, tab_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
    );
    INSERT OR IGNORE INTO user_added_categories_new (user_id, category_id, tab_id, position, created_at)
    SELECT user_id, category_id, 0, position, created_at FROM user_added_categories;
    DROP TABLE user_added_categories;
    ALTER TABLE user_added_categories_new RENAME TO user_added_categories;
    CREATE INDEX IF NOT EXISTS idx_user_added_categories_user ON user_added_categories(user_id);
    COMMIT;
    PRAGMA foreign_keys = ON;
  `);
}

// Migration user_card_preferences : inclure tab_id dans la clé primaire
if (!columnExists('user_card_preferences', 'tab_id')) {
  db.exec(`
    PRAGMA foreign_keys = OFF;
    BEGIN;
    CREATE TABLE user_card_preferences_new (
      user_id INTEGER NOT NULL,
      card_type TEXT NOT NULL CHECK(card_type IN ('category', 'rss', 'search_box', 'widget')),
      card_id INTEGER NOT NULL,
      tab_id INTEGER NOT NULL DEFAULT 0,
      col_span INTEGER NOT NULL CHECK(col_span BETWEEN 1 AND 3) DEFAULT 1,
      tile_size TEXT CHECK(tile_size IS NULL OR tile_size IN ('mini', 'small', 'normal', 'large', 'xlarge')) DEFAULT NULL,
      position INTEGER DEFAULT NULL,
      minimal_mode INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (user_id, card_type, card_id, tab_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    INSERT INTO user_card_preferences_new (user_id, card_type, card_id, tab_id, col_span, tile_size, position, minimal_mode)
    SELECT user_id, card_type, card_id, 0, col_span, tile_size, position, COALESCE(minimal_mode, 0) FROM user_card_preferences;
    DROP TABLE user_card_preferences;
    ALTER TABLE user_card_preferences_new RENAME TO user_card_preferences;
    COMMIT;
    PRAGMA foreign_keys = ON;
  `);
}

function normalizeUiLanguage(value) {
  if (value === undefined || value === null) return null;
  const raw = String(value).trim();
  if (!raw || !/^[a-zA-Z]{2,5}([-_][a-zA-Z0-9]{2,4})?$/.test(raw)) return null;
  const parts = raw.replace('_', '-').split('-');
  if (parts.length === 1) return parts[0].toLowerCase();
  return `${parts[0].toLowerCase()}-${parts[1].toUpperCase()}`;
}

function getDefaultTabNameForUser(userId) {
  const row = db.prepare('SELECT language FROM users WHERE id = ?').get(userId);
  const lang = normalizeUiLanguage(row?.language) || 'en';
  return lang === 'fr' || lang.startsWith('fr-') ? 'Accueil' : 'Home';
}

function ensureDefaultTab(userId) {
  let firstTab = db
    .prepare('SELECT * FROM user_tabs WHERE user_id = ? ORDER BY position ASC, id ASC LIMIT 1')
    .get(userId);
  if (!firstTab) {
    const defaultName = getDefaultTabNameForUser(userId);
    const info = db
      .prepare("INSERT INTO user_tabs (user_id, name, icon, position) VALUES (?, ?, 'Home', 0)")
      .run(userId, defaultName);
    firstTab = db.prepare('SELECT * FROM user_tabs WHERE id = ?').get(info.lastInsertRowid);
  }
  return firstTab;
}

// Backfill des onglets par défaut et des tab_id manquants pour les utilisateurs existants
const existingUsers = db.prepare('SELECT id FROM users').all();
if (existingUsers.length > 0) {
  const backfillTabs = db.transaction(() => {
    for (const u of existingUsers) {
      const defaultTab = ensureDefaultTab(u.id);
      const tabId = defaultTab.id;
      db.prepare('UPDATE categories SET tab_id = ? WHERE user_id = ? AND is_shared = 0 AND tab_id IS NULL').run(tabId, u.id);
      db.prepare('UPDATE user_search_boxes SET tab_id = ? WHERE user_id = ? AND tab_id IS NULL').run(tabId, u.id);
      db.prepare('UPDATE user_rss_cards SET tab_id = ? WHERE user_id = ? AND tab_id IS NULL').run(tabId, u.id);
      db.prepare('UPDATE user_widgets SET tab_id = ? WHERE user_id = ? AND tab_id IS NULL').run(tabId, u.id);
      db.prepare('UPDATE OR IGNORE user_added_categories SET tab_id = ? WHERE user_id = ? AND tab_id = 0').run(tabId, u.id);
      db.prepare('UPDATE OR IGNORE user_card_preferences SET tab_id = ? WHERE user_id = ? AND tab_id = 0').run(tabId, u.id);
    }
  });
  backfillTabs();
}

// Migration pour autoriser card_type = 'widget' dans user_card_preferences
const ucpSchema = db
  .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'user_card_preferences'")
  .get();
if (ucpSchema && ucpSchema.sql && !ucpSchema.sql.includes("'widget'")) {
  db.exec(`
    PRAGMA foreign_keys = OFF;
    BEGIN;
    CREATE TABLE user_card_preferences_new (
      user_id INTEGER NOT NULL,
      card_type TEXT NOT NULL CHECK(card_type IN ('category', 'rss', 'search_box', 'widget')),
      card_id INTEGER NOT NULL,
      col_span INTEGER NOT NULL CHECK(col_span BETWEEN 1 AND 3) DEFAULT 1,
      tile_size TEXT CHECK(tile_size IS NULL OR tile_size IN ('mini', 'small', 'normal', 'large', 'xlarge')) DEFAULT NULL,
      position INTEGER DEFAULT NULL,
      PRIMARY KEY (user_id, card_type, card_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    INSERT INTO user_card_preferences_new (user_id, card_type, card_id, col_span, tile_size, position)
    SELECT user_id, card_type, card_id, col_span, tile_size, position FROM user_card_preferences;
    DROP TABLE user_card_preferences;
    ALTER TABLE user_card_preferences_new RENAME TO user_card_preferences;
    COMMIT;
    PRAGMA foreign_keys = ON;
  `);
}

if (!columnExists('user_card_preferences', 'height_mode')) {
  db.exec("ALTER TABLE user_card_preferences ADD COLUMN height_mode TEXT CHECK(height_mode IS NULL OR height_mode IN ('normal', 'large', 'auto')) DEFAULT NULL");
}

// Migration idempotente : unifier les anciens liens (links) vers le catalogue (sites)
const legacyLinkCount = db.prepare('SELECT COUNT(*) AS count FROM links').get().count;
if (legacyLinkCount > 0) {
  db.transaction(() => {
    const legacyLinks = db.prepare('SELECT * FROM links ORDER BY id ASC').all();
    const selectLinkCats = db.prepare(`
      SELECT lc.category_id, lc.is_primary, c.is_shared, c.user_id
      FROM link_categories lc
      JOIN categories c ON c.id = lc.category_id
      WHERE lc.link_id = ?
      ORDER BY lc.is_primary DESC, lc.category_id ASC
    `);
    const selectFallbackCat = db.prepare('SELECT id AS category_id, 1 AS is_primary, is_shared, user_id FROM categories WHERE id = ?');
    const insertSite = db.prepare(`
      INSERT INTO sites (
        category_id, name, url, min_age, favicon_file, created_at,
        is_shared, owner_user_id, is_rss, languages, description, large_icon_file, screenshot_file
      )
      VALUES (?, ?, ?, NULL, ?, ?, ?, ?, 0, ?, ?, ?, ?)
    `);
    const insertSiteCat = db.prepare(`
      INSERT OR IGNORE INTO site_categories (site_id, category_id, is_primary)
      VALUES (?, ?, ?)
    `);
    const selectPinnedUsers = db.prepare('SELECT DISTINCT user_id FROM user_added_categories WHERE category_id = ?');
    const insertUserSite = db.prepare(`
      INSERT OR IGNORE INTO user_sites (user_id, site_id, category_id, position)
      VALUES (?, ?, ?, ?)
    `);
    const selectLinkTilePrefs = db.prepare(`
      SELECT user_id, category_id, tile_size
      FROM user_tile_preferences
      WHERE item_type = 'link' AND item_id = ?
    `);
    const insertSiteTilePref = db.prepare(`
      INSERT OR IGNORE INTO user_tile_preferences (user_id, item_type, item_id, category_id, tile_size)
      VALUES (?, 'site', ?, ?, ?)
    `);
    const deleteLinkTilePrefs = db.prepare(`
      DELETE FROM user_tile_preferences WHERE item_type = 'link' AND item_id = ?
    `);

    for (const lnk of legacyLinks) {
      let cats = selectLinkCats.all(lnk.id);
      if (cats.length === 0 && lnk.category_id) {
        const fb = selectFallbackCat.get(lnk.category_id);
        if (fb) cats = [fb];
      }
      if (cats.length === 0) continue;

      const primaryCat = cats.find((c) => c.is_primary) || cats[0];
      const hasShared = cats.some((c) => Boolean(c.is_shared));
      const isShared = hasShared ? 1 : 0;
      const ownerUserId = hasShared ? null : (primaryCat.user_id || null);

      const info = insertSite.run(
        primaryCat.category_id,
        lnk.title,
        lnk.url,
        lnk.favicon_file || null,
        lnk.created_at || new Date().toISOString().replace('T', ' ').slice(0, 19),
        isShared,
        ownerUserId,
        lnk.languages || '[]',
        lnk.description || '',
        lnk.large_icon_file || null,
        lnk.screenshot_file || null
      );
      const newSiteId = Number(info.lastInsertRowid);

      for (const cat of cats) {
        insertSiteCat.run(newSiteId, cat.category_id, cat.category_id === primaryCat.category_id ? 1 : 0);
        if (cat.is_shared) {
          const users = selectPinnedUsers.all(cat.category_id);
          for (const u of users) {
            insertUserSite.run(u.user_id, newSiteId, cat.category_id, Number(lnk.position) || 0);
          }
        } else if (cat.user_id) {
          insertUserSite.run(cat.user_id, newSiteId, cat.category_id, Number(lnk.position) || 0);
        }
      }

      const prefs = selectLinkTilePrefs.all(lnk.id);
      for (const pref of prefs) {
        insertSiteTilePref.run(pref.user_id, newSiteId, pref.category_id, pref.tile_size);
      }
      deleteLinkTilePrefs.run(lnk.id);
    }

    db.prepare('DELETE FROM links').run();
  })();
}

// Initialisation des étiquettes de langues par défaut si la table est vide
const langCount = db.prepare('SELECT COUNT(*) AS count FROM language_tags').get().count;
if (langCount === 0) {
  const defaultLanguages = [
    ['fr', 'Français'],
    ['en', 'English'],
    ['es', 'Español'],
    ['de', 'Deutsch'],
    ['it', 'Italiano'],
    ['pt', 'Português'],
    ['nl', 'Nederlands'],
    ['ja', '日本語'],
    ['zh', '中文'],
    ['ar', 'العربية'],
    ['ru', 'Русский'],
    ['ko', '한국어']
  ];
  const insertLang = db.prepare('INSERT OR IGNORE INTO language_tags (code, name) VALUES (?, ?)');
  const seedLangs = db.transaction(() => {
    for (const [code, name] of defaultLanguages) {
      insertLang.run(code, name);
    }
  });
  seedLangs();
}

// ---------------------------------------------------------------------------
// Âge et restrictions
// ---------------------------------------------------------------------------

// Valide une date de naissance AAAA-MM-JJ. Retourne la date, null (vide) ou undefined (invalide).
function parseBirthDate(value) {
  if (value === null || value === undefined || value === '') return null;
  const str = String(value).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) return undefined;
  const d = new Date(`${str}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== str) return undefined;
  if (d.getTime() > Date.now()) return undefined;
  return str;
}

// Âge en années révolues, ou null si la date de naissance n'est pas renseignée.
function getUserAge(userRow) {
  const birth = userRow?.birth_date;
  if (!birth) return null;
  const [y, m, d] = String(birth).split('-').map(Number);
  if (!y || !m || !d) return null;
  const now = new Date();
  let age = now.getUTCFullYear() - y;
  const monthDiff = now.getUTCMonth() + 1 - m;
  if (monthDiff < 0 || (monthDiff === 0 && now.getUTCDate() < d)) age -= 1;
  return age;
}

// Sans date de naissance, le profil est traité comme adulte (aucune restriction).
function isAllowed(age, minAge) {
  if (minAge === null || minAge === undefined) return true;
  if (age === null || age === undefined) return true;
  return age >= minAge;
}

function parseMinAge(value) {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0 || n > 99) return NaN;
  return n;
}

const ALLOWED_THEMES = ['dark', 'light'];
const ALLOWED_TILE_SIZES = ['mini', 'small', 'normal', 'large', 'xlarge'];
const ALLOWED_SIDEBAR_MODES = ['manual', 'hidden', 'auto'];
const ALLOWED_TILE_HOVER_SCALES = ['none', 'light', 'normal'];
const ALLOWED_LIGHT_THEME_COLORS = [
  'pure_white',
  'pearl_gray',
  'cream',
  'ice_blue',
  'pale_sage',
  'powder_pink'
];
const ALLOWED_DARK_THEME_COLORS = [
  'slate',
  'deep_black',
  'midnight_blue',
  'forest_green',
  'dark_burgundy',
  'midnight_purple'
];
const DEFAULT_UI_PREFERENCES = {
  card_radius: 16,
  tile_radius: 12,
  control_radius: 12,
  text_scale: 100,
  show_topbar_labels: true,
  show_topbar_clock: false,
  topbar_clock_format: '24h',
  sidebar_mode: 'manual',
  light_bg_color: 'pearl_gray',
  light_card_color: 'pure_white',
  dark_bg_color: 'deep_black',
  dark_card_color: 'slate',
  light_card_opacity: 90,
  dark_card_opacity: 90,
  light_card_border_opacity: 100,
  dark_card_border_opacity: 100,
  light_card_blur: 0,
  dark_card_blur: 0,
  light_tile_opacity: 100,
  dark_tile_opacity: 100,
  light_tile_border_opacity: 100,
  dark_tile_border_opacity: 100,
  light_bars_opacity: 85,
  dark_bars_opacity: 85,
  light_bars_border_opacity: 100,
  dark_bars_border_opacity: 100,
  tile_hover_scale: 'none',
  large_tile_icons: false,
  light_bg_image: null,
  dark_bg_image: null,
  light_wallpaper_image: null,
  dark_wallpaper_image: null,
  light_bg_mode: 'pattern',
  dark_bg_mode: 'pattern',
  light_bg_image_opacity: 100,
  dark_bg_image_opacity: 100,
  bg_image_scale: 160
};

function normalizeRadius(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(32, Math.max(0, Math.round(n)));
}

function normalizeTextScale(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(135, Math.max(75, Math.round(n)));
}

function normalizeCardOpacity(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(100, Math.max(20, Math.round(n)));
}

function normalizeTileOpacity(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(100, Math.max(0, Math.round(n)));
}

function normalizeBarsOpacity(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(100, Math.max(0, Math.round(n)));
}

function normalizeBorderOpacity(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(100, Math.max(0, Math.round(n)));
}

function normalizeBgImageFilename(value) {
  if (!value || typeof value !== 'string') return null;
  const trimmed = value.trim();
  return /^[a-f0-9]{32}\.(png|jpg|gif|webp)$/i.test(trimmed) ? trimmed : null;
}

function normalizeBgImageOpacity(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(100, Math.max(5, Math.round(n)));
}

function normalizeBgImageScale(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(512, Math.max(32, Math.round(n)));
}

function normalizeCardBlur(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(24, Math.max(0, Math.round(n)));
}

function normalizeBgMode(value) {
  return value === 'wallpaper' ? 'wallpaper' : 'pattern';
}

function normalizeThemeColor(value, allowedList, fallback) {
  if (allowedList.includes(value)) return value;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^#[0-9a-f]{6}$/i.test(trimmed)) return trimmed.toLowerCase();
  }
  return fallback;
}

function normalizeUiPreferences(raw) {
  let obj = {};
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    obj = raw;
  } else if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        obj = parsed;
      }
    } catch {
      obj = {};
    }
  }
  const rawSidebarMode = obj.sidebar_mode === 'always' ? 'manual' : obj.sidebar_mode;
  return {
    card_radius: normalizeRadius(obj.card_radius, DEFAULT_UI_PREFERENCES.card_radius),
    tile_radius: normalizeRadius(obj.tile_radius, DEFAULT_UI_PREFERENCES.tile_radius),
    control_radius: normalizeRadius(obj.control_radius, DEFAULT_UI_PREFERENCES.control_radius),
    text_scale: normalizeTextScale(obj.text_scale, DEFAULT_UI_PREFERENCES.text_scale),
    show_topbar_labels:
      obj.show_topbar_labels === undefined ? DEFAULT_UI_PREFERENCES.show_topbar_labels : Boolean(obj.show_topbar_labels),
    show_topbar_clock:
      obj.show_topbar_clock === undefined ? DEFAULT_UI_PREFERENCES.show_topbar_clock : Boolean(obj.show_topbar_clock),
    topbar_clock_format: obj.topbar_clock_format === '12h' ? '12h' : '24h',
    sidebar_mode: ALLOWED_SIDEBAR_MODES.includes(rawSidebarMode)
      ? rawSidebarMode
      : DEFAULT_UI_PREFERENCES.sidebar_mode,
    light_bg_color: normalizeThemeColor(
      obj.light_bg_color,
      ALLOWED_LIGHT_THEME_COLORS,
      DEFAULT_UI_PREFERENCES.light_bg_color
    ),
    light_card_color: normalizeThemeColor(
      obj.light_card_color,
      ALLOWED_LIGHT_THEME_COLORS,
      DEFAULT_UI_PREFERENCES.light_card_color
    ),
    dark_bg_color: normalizeThemeColor(
      obj.dark_bg_color,
      ALLOWED_DARK_THEME_COLORS,
      DEFAULT_UI_PREFERENCES.dark_bg_color
    ),
    dark_card_color: normalizeThemeColor(
      obj.dark_card_color,
      ALLOWED_DARK_THEME_COLORS,
      DEFAULT_UI_PREFERENCES.dark_card_color
    ),
    light_card_opacity: normalizeCardOpacity(
      obj.light_card_opacity ?? obj.card_opacity,
      DEFAULT_UI_PREFERENCES.light_card_opacity
    ),
    dark_card_opacity: normalizeCardOpacity(
      obj.dark_card_opacity ?? obj.card_opacity,
      DEFAULT_UI_PREFERENCES.dark_card_opacity
    ),
    light_card_border_opacity: normalizeBorderOpacity(
      obj.light_card_border_opacity,
      DEFAULT_UI_PREFERENCES.light_card_border_opacity
    ),
    dark_card_border_opacity: normalizeBorderOpacity(
      obj.dark_card_border_opacity,
      DEFAULT_UI_PREFERENCES.dark_card_border_opacity
    ),
    light_card_blur: normalizeCardBlur(
      obj.light_card_blur ?? obj.card_blur,
      DEFAULT_UI_PREFERENCES.light_card_blur
    ),
    dark_card_blur: normalizeCardBlur(
      obj.dark_card_blur ?? obj.card_blur,
      DEFAULT_UI_PREFERENCES.dark_card_blur
    ),
    light_tile_opacity: normalizeTileOpacity(
      obj.light_tile_opacity ?? obj.tile_opacity,
      DEFAULT_UI_PREFERENCES.light_tile_opacity
    ),
    dark_tile_opacity: normalizeTileOpacity(
      obj.dark_tile_opacity ?? obj.tile_opacity,
      DEFAULT_UI_PREFERENCES.dark_tile_opacity
    ),
    light_tile_border_opacity: normalizeBorderOpacity(
      obj.light_tile_border_opacity,
      DEFAULT_UI_PREFERENCES.light_tile_border_opacity
    ),
    dark_tile_border_opacity: normalizeBorderOpacity(
      obj.dark_tile_border_opacity,
      DEFAULT_UI_PREFERENCES.dark_tile_border_opacity
    ),
    light_bars_opacity: normalizeBarsOpacity(
      obj.light_bars_opacity ?? obj.bars_opacity,
      DEFAULT_UI_PREFERENCES.light_bars_opacity
    ),
    dark_bars_opacity: normalizeBarsOpacity(
      obj.dark_bars_opacity ?? obj.bars_opacity,
      DEFAULT_UI_PREFERENCES.dark_bars_opacity
    ),
    light_bars_border_opacity: normalizeBorderOpacity(
      obj.light_bars_border_opacity,
      DEFAULT_UI_PREFERENCES.light_bars_border_opacity
    ),
    dark_bars_border_opacity: normalizeBorderOpacity(
      obj.dark_bars_border_opacity,
      DEFAULT_UI_PREFERENCES.dark_bars_border_opacity
    ),
    tile_hover_scale: ALLOWED_TILE_HOVER_SCALES.includes(obj.tile_hover_scale)
      ? obj.tile_hover_scale
      : DEFAULT_UI_PREFERENCES.tile_hover_scale,
    large_tile_icons:
      obj.large_tile_icons === undefined ? DEFAULT_UI_PREFERENCES.large_tile_icons : Boolean(obj.large_tile_icons),
    light_bg_image: normalizeBgImageFilename(obj.light_bg_image),
    dark_bg_image: normalizeBgImageFilename(obj.dark_bg_image),
    light_wallpaper_image: normalizeBgImageFilename(obj.light_wallpaper_image),
    dark_wallpaper_image: normalizeBgImageFilename(obj.dark_wallpaper_image),
    light_bg_mode: normalizeBgMode(obj.light_bg_mode),
    dark_bg_mode: normalizeBgMode(obj.dark_bg_mode),
    light_bg_image_opacity: normalizeBgImageOpacity(
      obj.light_bg_image_opacity ?? obj.bg_image_opacity,
      DEFAULT_UI_PREFERENCES.light_bg_image_opacity
    ),
    dark_bg_image_opacity: normalizeBgImageOpacity(
      obj.dark_bg_image_opacity ?? obj.bg_image_opacity,
      DEFAULT_UI_PREFERENCES.dark_bg_image_opacity
    ),
    bg_image_scale: normalizeBgImageScale(obj.bg_image_scale, DEFAULT_UI_PREFERENCES.bg_image_scale)
  };
}

function safeJsonParseArray(raw) {
  if (Array.isArray(raw)) return raw;
  if (!raw || typeof raw !== 'string') return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function parseLanguages(value) {
  if (value === undefined) return undefined;
  if (value === null || value === '') return [];
  const rawItems = Array.isArray(value)
    ? value
    : String(value).split(/[;,]/);

  const seen = new Set();
  const result = [];
  for (const item of rawItems) {
    const code = String(item || '').trim().toLowerCase();
    if (!code) continue;
    if (!/^[a-z]{2,5}(-[a-z0-9]{2,4})?$/.test(code)) return null;
    if (!seen.has(code)) {
      seen.add(code);
      result.push(code);
    }
    if (result.length > 12) return null;
  }
  return result;
}

function parseDescription(value) {
  if (value === undefined) return undefined;
  if (value === null) return '';
  const text = String(value).replace(/\r\n/g, '\n').trimEnd();
  if (text.length > 4000) return null;
  return text;
}

function parseColor(value) {
  if (value === undefined) return undefined;
  const str = String(value || '').trim();
  if (str === '') return '';
  return /^#[0-9a-fA-F]{6}$/.test(str) ? str.toLowerCase() : null;
}

// Normalise une liste d'adresses locales (hôtes, IP, host:port ou URLs)
function normalizeLocalAddresses(rawList) {
  let items = [];
  if (Array.isArray(rawList)) {
    items = rawList;
  } else if (typeof rawList === 'string') {
    items = rawList.split(/[\r\n,;]+/);
  } else if (rawList !== undefined && rawList !== null) {
    return null;
  }

  const seen = new Set();
  const result = [];
  for (const raw of items) {
    const cleaned = String(raw || '').trim().toLowerCase().replace(/\/+$/, '');
    if (!cleaned) continue;
    if (cleaned.length > 255) return null;
    if (!seen.has(cleaned)) {
      seen.add(cleaned);
      result.push(cleaned);
    }
    if (result.length > 50) return null;
  }
  return result;
}

function getLocalAddresses() {
  const row = db.prepare('SELECT value FROM app_settings WHERE key = ?').get('local_addresses');
  if (!row) return [];
  try {
    const parsed = JSON.parse(row.value);
    return Array.isArray(parsed) ? parsed.filter((v) => typeof v === 'string' && v.trim()) : [];
  } catch {
    return [];
  }
}

function setLocalAddresses(addresses) {
  const normalized = normalizeLocalAddresses(addresses);
  if (normalized === null) return null;
  db.prepare(`
    INSERT INTO app_settings (key, value)
    VALUES ('local_addresses', ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `).run(JSON.stringify(normalized));
  return normalized;
}

function serializeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    username: row.username,
    display_name: row.display_name,
    role: row.role,
    is_locked: Boolean(row.is_locked),
    parental_control: Boolean(row.parental_control),
    widgets_enabled: Boolean(row.widgets_enabled),
    weather_enabled: Boolean(row.weather_enabled),
    weather_city: row.weather_city,
    clock_enabled: Boolean(row.clock_enabled),
    search_enabled: Boolean(row.search_enabled),
    search_engine: row.search_engine,
    birth_date: row.birth_date || null,
    theme: row.theme === 'light' ? 'light' : 'dark',
    language: normalizeUiLanguage(row.language) || 'en',
    ui_preferences: normalizeUiPreferences(row.ui_preferences),
    created_at: row.created_at
  };
}

function serializeCategory(row, links = [], sites = [], extra = {}) {
  return {
    id: row.id,
    user_id: row.user_id,
    name: row.name,
    icon: row.icon || '',
    color: row.color || '',
    min_age: row.min_age === undefined ? null : row.min_age,
    is_shared: Boolean(row.is_shared),
    is_hidden: Boolean(extra.isHidden),
    col_span: extra.colSpan || 1,
    card_tile_size: extra.cardTileSize || null,
    card_position: extra.cardPosition ?? null,
    minimal_mode: Boolean(extra.minimalMode),
    position: row.position,
    created_at: row.created_at,
    links,
    sites,
    tabs: extra.tabs || []
  };
}

// Site du catalogue. categoryMinAge sert d'âge par défaut quand le site n'en définit pas.
function serializeSite(row, categoryMinAge = null, extra = {}) {
  const ownMin = row.min_age === undefined ? null : row.min_age;
  return {
    id: row.id,
    category_id: row.category_id,
    name: row.name,
    url: row.url || null,
    lan_url: row.lan_url || null,
    favicon_url: row.favicon_file ? `/api/favicons/${row.favicon_file}` : null,
    large_icon_url: row.large_icon_file ? `/api/media/icons/${row.large_icon_file}` : null,
    small_icon_url: row.small_icon_file ? `/api/media/icons/${row.small_icon_file}` : null,
    screenshot_url: row.screenshot_file ? `/api/media/screenshots/${row.screenshot_file}` : null,
    languages: safeJsonParseArray(row.languages),
    description: row.description || '',
    categories: extra.categories || [],
    primary_category_id: extra.primaryCategoryId ?? null,
    tile_size: extra.tileSize || 'normal',
    height_mode: extra.heightMode || 'normal',
    max_items: extra.maxItems ?? (row.is_rss ? 5 : null),
    min_age: ownMin,
    effective_min_age: ownMin !== null ? ownMin : categoryMinAge,
    is_shared: row.is_shared === undefined ? true : Boolean(row.is_shared),
    is_rss: Boolean(row.is_rss),
    owner_user_id: row.owner_user_id ?? null,
    created_at: row.created_at
  };
}

function serializeSearchEngine(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    url_template: row.url_template,
    min_age: row.min_age === undefined ? null : row.min_age,
    favicon_url: row.favicon_file ? `/api/favicons/${row.favicon_file}` : null,
    is_shared: row.is_shared === undefined ? true : Boolean(row.is_shared),
    owner_user_id: row.owner_user_id ?? null,
    created_at: row.created_at
  };
}

function serializeTag(row) {
  if (!row) return null;
  return {
    id: row.id,
    user_id: row.user_id,
    name: row.name,
    color: row.color || '',
    created_at: row.created_at
  };
}

// Charge les étiquettes privées d'un utilisateur indexées par item_id ('site' ou 'category')
function loadUserTagsMap(userId, itemType) {
  const map = new Map();
  if (!userId || (itemType !== 'site' && itemType !== 'category')) return map;
  const rows = db.prepare(`
    SELECT uti.item_id, ut.id, ut.name, ut.color
    FROM user_tag_items uti
    JOIN user_tags ut ON ut.id = uti.tag_id
    WHERE ut.user_id = ? AND uti.item_type = ?
    ORDER BY ut.name COLLATE NOCASE ASC, ut.id ASC
  `).all(userId, itemType);
  for (const r of rows) {
    if (!map.has(r.item_id)) map.set(r.item_id, []);
    map.get(r.item_id).push({
      id: r.id,
      name: r.name,
      color: r.color || ''
    });
  }
  return map;
}

module.exports = {
  db,
  serializeTag,
  loadUserTagsMap,
  DATA_DIR,
  FAVICONS_DIR,
  MEDIA_DIR,
  LARGE_ICONS_DIR,
  SCREENSHOTS_DIR,
  BACKGROUNDS_DIR,
  DB_PATH,
  ALLOWED_THEMES,
  ALLOWED_TILE_SIZES,
  ALLOWED_SIDEBAR_MODES,
  DEFAULT_UI_PREFERENCES,
  normalizeUiPreferences,
  normalizeUiLanguage,
  ensureDefaultTab,
  normalizeLocalAddresses,
  getLocalAddresses,
  setLocalAddresses,
  serializeUser,
  serializeCategory,
  serializeSite,
  serializeSearchEngine,
  parseBirthDate,
  getUserAge,
  isAllowed,
  parseMinAge,
  parseColor,
  parseLanguages,
  parseDescription,
  safeJsonParseArray
};