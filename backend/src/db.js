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

db.exec(`
  CREATE TABLE IF NOT EXISTS sites (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    url TEXT NOT NULL,
    min_age INTEGER DEFAULT NULL,
    favicon_file TEXT DEFAULT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_sites_category_id ON sites(category_id);

  CREATE TABLE IF NOT EXISTS user_sites (
    user_id INTEGER NOT NULL,
    site_id INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (user_id, site_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (site_id) REFERENCES sites(id) ON DELETE CASCADE
  );
`);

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

function parseColor(value) {
  if (value === undefined) return undefined;
  const str = String(value || '').trim();
  if (str === '') return '';
  return /^#[0-9a-fA-F]{6}$/.test(str) ? str.toLowerCase() : null;
}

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
    birth_date: row.birth_date || null,
    created_at: row.created_at
  };
}

function serializeCategory(row, links = [], sites = []) {
  return {
    id: row.id,
    user_id: row.user_id,
    name: row.name,
    icon: row.icon || '',
    color: row.color || '',
    min_age: row.min_age === undefined ? null : row.min_age,
    is_shared: Boolean(row.is_shared),
    position: row.position,
    created_at: row.created_at,
    links,
    sites
  };
}

// Site du catalogue. categoryMinAge sert d'âge par défaut quand le site n'en définit pas.
function serializeSite(row, categoryMinAge = null) {
  const ownMin = row.min_age === undefined ? null : row.min_age;
  return {
    id: row.id,
    category_id: row.category_id,
    name: row.name,
    url: row.url,
    favicon_url: row.favicon_file ? `/api/favicons/${row.favicon_file}` : null,
    min_age: ownMin,
    effective_min_age: ownMin !== null ? ownMin : categoryMinAge,
    created_at: row.created_at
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
  serializeLink,
  serializeSite,
  parseBirthDate,
  getUserAge,
  isAllowed,
  parseMinAge,
  parseColor
};