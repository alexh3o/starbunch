const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(__dirname, '../../data');

const FAVICONS_DIR = path.join(DATA_DIR, 'favicons');
const DB_PATH = path.join(DATA_DIR, 'app.db');

// S'assurer que les dossiers de persistance existent
fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(FAVICONS_DIR, { recursive: true });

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
`);

function serializeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    username: row.username,
    display_name: row.display_name,
    role: row.role,
    is_locked: Boolean(row.is_locked),
    widgets_enabled: Boolean(row.widgets_enabled),
    weather_enabled: Boolean(row.weather_enabled),
    weather_city: row.weather_city,
    clock_enabled: Boolean(row.clock_enabled),
    search_enabled: Boolean(row.search_enabled),
    search_engine: row.search_engine,
    created_at: row.created_at
  };
}

function serializeCategory(row, links = []) {
  return {
    id: row.id,
    user_id: row.user_id,
    name: row.name,
    icon: row.icon || '',
    is_shared: Boolean(row.is_shared),
    position: row.position,
    created_at: row.created_at,
    links
  };
}

function serializeLink(row) {
  return {
    id: row.id,
    category_id: row.category_id,
    title: row.title,
    url: row.url,
    favicon_url: row.favicon_file ? `/api/favicons/${row.favicon_file}` : null,
    position: row.position,
    created_at: row.created_at
  };
}

module.exports = {
  db,
  DATA_DIR,
  FAVICONS_DIR,
  DB_PATH,
  serializeUser,
  serializeCategory,
  serializeLink
};