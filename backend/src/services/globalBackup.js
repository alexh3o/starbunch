const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const {
  db,
  FAVICONS_DIR,
  LARGE_ICONS_DIR,
  SCREENSHOTS_DIR,
  BACKGROUNDS_DIR
} = require('../db');
const { isSafeFaviconFilename } = require('./favicon');
const { isSafeMediaFilename } = require('./media');

// ---------------------------------------------------------------------------
// Utilitaires ZIP autonomes (sans dépendance npm externe)
// ---------------------------------------------------------------------------

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function computeCrc32(buf) {
  if (typeof zlib.crc32 === 'function') {
    return zlib.crc32(buf) >>> 0;
  }
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function createZipBuffer(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(String(entry.name), 'utf8');
    const rawData = Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(entry.data);
    const crc = computeCrc32(rawData);
    const compressed = zlib.deflateRawSync(rawData);
    const useDeflate = compressed.length < rawData.length;
    const payload = useDeflate ? compressed : rawData;
    const method = useDeflate ? 8 : 0;

    const lfh = Buffer.alloc(30);
    lfh.writeUInt32LE(0x04034b50, 0);
    lfh.writeUInt16LE(20, 4);
    lfh.writeUInt16LE(0x0800, 6); // UTF-8
    lfh.writeUInt16LE(method, 8);
    lfh.writeUInt16LE(0, 10);
    lfh.writeUInt16LE(0, 12);
    lfh.writeUInt32LE(crc, 14);
    lfh.writeUInt32LE(payload.length, 18);
    lfh.writeUInt32LE(rawData.length, 22);
    lfh.writeUInt16LE(nameBuf.length, 26);
    lfh.writeUInt16LE(0, 28);

    localParts.push(lfh, nameBuf, payload);

    const cdh = Buffer.alloc(46);
    cdh.writeUInt32LE(0x02014b50, 0);
    cdh.writeUInt16LE(20, 4);
    cdh.writeUInt16LE(20, 6);
    cdh.writeUInt16LE(0x0800, 8); // UTF-8
    cdh.writeUInt16LE(method, 10);
    cdh.writeUInt16LE(0, 12);
    cdh.writeUInt16LE(0, 14);
    cdh.writeUInt32LE(crc, 16);
    cdh.writeUInt32LE(payload.length, 20);
    cdh.writeUInt32LE(rawData.length, 24);
    cdh.writeUInt16LE(nameBuf.length, 28);
    cdh.writeUInt16LE(0, 30);
    cdh.writeUInt16LE(0, 32);
    cdh.writeUInt16LE(0, 34);
    cdh.writeUInt16LE(0, 36);
    cdh.writeUInt32LE(0, 38);
    cdh.writeUInt32LE(offset, 42);

    centralParts.push(cdh, nameBuf);
    offset += lfh.length + nameBuf.length + payload.length;
  }

  const centralSize = centralParts.reduce((sum, b) => sum + b.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, ...centralParts, eocd]);
}

function parseZipBuffer(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 22) {
    throw new Error('Fichier ZIP invalide ou vide.');
  }

  let eocdOffset = -1;
  const minOffset = Math.max(0, buf.length - 65557);
  for (let i = buf.length - 22; i >= minOffset; i -= 1) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error('Archive ZIP invalide (signature de fin introuvable).');
  }

  const totalEntries = buf.readUInt16LE(eocdOffset + 10);
  const centralSize = buf.readUInt32LE(eocdOffset + 12);
  const centralOffset = buf.readUInt32LE(eocdOffset + 16);

  if (totalEntries > 10000) {
    throw new Error('Archive ZIP trop volumineuse (trop de fichiers).');
  }
  if (centralOffset + centralSize > eocdOffset) {
    throw new Error('Archive ZIP corrompue.');
  }

  const entries = new Map();
  let cursor = centralOffset;
  let totalUncompressed = 0;
  const MAX_TOTAL_UNCOMPRESSED = 512 * 1024 * 1024;

  for (let i = 0; i < totalEntries; i += 1) {
    if (cursor + 46 > buf.length || buf.readUInt32LE(cursor) !== 0x02014b50) {
      throw new Error('Entrée ZIP corrompue.');
    }

    const method = buf.readUInt16LE(cursor + 10);
    const expectedCrc = buf.readUInt32LE(cursor + 16);
    const compressedSize = buf.readUInt32LE(cursor + 20);
    const uncompressedSize = buf.readUInt32LE(cursor + 24);
    const nameLen = buf.readUInt16LE(cursor + 28);
    const extraLen = buf.readUInt16LE(cursor + 30);
    const commentLen = buf.readUInt16LE(cursor + 32);
    const localHeaderOffset = buf.readUInt32LE(cursor + 42);

    const rawName = buf.subarray(cursor + 46, cursor + 46 + nameLen).toString('utf8').replace(/\\/g, '/');
    cursor += 46 + nameLen + extraLen + commentLen;

    if (rawName.endsWith('/')) continue;
    if (!rawName || rawName.startsWith('/') || rawName.includes('..')) {
      throw new Error('Chemin de fichier non autorisé dans l’archive ZIP.');
    }

    if (localHeaderOffset + 30 > buf.length || buf.readUInt32LE(localHeaderOffset) !== 0x04034b50) {
      throw new Error('En-tête local ZIP invalide.');
    }
    const lfhNameLen = buf.readUInt16LE(localHeaderOffset + 26);
    const lfhExtraLen = buf.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + lfhNameLen + lfhExtraLen;
    const dataEnd = dataStart + compressedSize;
    if (dataEnd > buf.length) {
      throw new Error('Données ZIP tronquées.');
    }

    totalUncompressed += uncompressedSize;
    if (totalUncompressed > MAX_TOTAL_UNCOMPRESSED) {
      throw new Error('Taille décompressée maximale dépassée (512 Mo).');
    }

    const compressedSlice = buf.subarray(dataStart, dataEnd);
    let data;
    if (method === 0) {
      data = Buffer.from(compressedSlice);
    } else if (method === 8) {
      data = zlib.inflateRawSync(compressedSlice);
    } else {
      throw new Error(`Méthode de compression ZIP non supportée (${method}).`);
    }

    if (data.length !== uncompressedSize || computeCrc32(data) !== expectedCrc) {
      throw new Error(`Contrôle d’intégrité échoué pour ${rawName}.`);
    }

    entries.set(rawName, data);
  }

  return entries;
}

// ---------------------------------------------------------------------------
// Sauvegarde et restauration globale Starbunch
// ---------------------------------------------------------------------------

const BACKUP_TABLES = [
  'app_settings',
  'language_tags',
  'ignored_domains',
  'users',
  'user_tabs',
  'categories',
  'sites',
  'site_categories',
  'search_engines',
  'user_added_categories',
  'user_hidden_categories',
  'user_sites',
  'user_category_tabs',
  'user_rss_cards',
  'user_search_boxes',
  'user_widgets',
  'user_card_preferences',
  'user_tile_preferences',
  'user_bg_images',
  'user_tags',
  'user_tag_items'
];

function collectDirectoryEntries(dirPath, zipPrefix, validator) {
  const result = [];
  if (!fs.existsSync(dirPath)) return result;
  for (const name of fs.readdirSync(dirPath)) {
    if (!validator(name)) continue;
    const fullPath = path.join(dirPath, name);
    try {
      const stat = fs.statSync(fullPath);
      if (stat.isFile()) {
        result.push({
          name: `${zipPrefix}/${name}`,
          data: fs.readFileSync(fullPath)
        });
      }
    } catch {
      // Ignorer un fichier illisible
    }
  }
  return result;
}

function exportGlobalBackupZip() {
  const tables = {};
  for (const table of BACKUP_TABLES) {
    tables[table] = db.prepare(`SELECT * FROM ${table}`).all();
  }

  const manifest = {
    version: 1,
    app: 'Starbunch',
    exported_at: new Date().toISOString(),
    tables
  };

  const entries = [
    {
      name: 'backup.json',
      data: Buffer.from(JSON.stringify(manifest, null, 2), 'utf8')
    },
    ...collectDirectoryEntries(LARGE_ICONS_DIR, 'media/icons', isSafeMediaFilename),
    ...collectDirectoryEntries(SCREENSHOTS_DIR, 'media/screenshots', isSafeMediaFilename),
    ...collectDirectoryEntries(BACKGROUNDS_DIR, 'media/backgrounds', isSafeMediaFilename),
    ...collectDirectoryEntries(FAVICONS_DIR, 'favicons', isSafeFaviconFilename)
  ];

  return createZipBuffer(entries);
}

function replaceDirectoryFiles(dirPath, filesMap, validator) {
  fs.mkdirSync(dirPath, { recursive: true });
  for (const existing of fs.readdirSync(dirPath)) {
    if (!validator(existing)) continue;
    try {
      fs.unlinkSync(path.join(dirPath, existing));
    } catch {
      // Ignorer
    }
  }
  for (const [filename, data] of filesMap.entries()) {
    fs.writeFileSync(path.join(dirPath, filename), data);
  }
}

function importGlobalBackupZip(zipBuffer, { currentAdminUsername = null, currentSessionToken = null } = {}) {
  const entries = parseZipBuffer(zipBuffer);
  const manifestBuf = entries.get('backup.json');
  if (!manifestBuf) {
    throw new Error('Archive invalide : fichier backup.json manquant.');
  }

  let manifest;
  try {
    manifest = JSON.parse(manifestBuf.toString('utf8'));
  } catch {
    throw new Error('Archive invalide : backup.json illisible.');
  }

  if (!manifest || manifest.app !== 'Starbunch' || !manifest.tables || typeof manifest.tables !== 'object') {
    throw new Error('Archive invalide : format de sauvegarde Starbunch non reconnu.');
  }

  const usersList = manifest.tables.users;
  if (!Array.isArray(usersList) || !usersList.some((u) => u && u.role === 'admin' && u.username && u.password_hash)) {
    throw new Error('Archive invalide : aucun compte administrateur valide trouvé.');
  }

  const iconFiles = new Map();
  const screenshotFiles = new Map();
  const backgroundFiles = new Map();
  const faviconFiles = new Map();

  for (const [entryPath, data] of entries.entries()) {
    if (entryPath.startsWith('media/icons/')) {
      const name = entryPath.slice('media/icons/'.length);
      if (isSafeMediaFilename(name)) iconFiles.set(name, data);
    } else if (entryPath.startsWith('media/screenshots/')) {
      const name = entryPath.slice('media/screenshots/'.length);
      if (isSafeMediaFilename(name)) screenshotFiles.set(name, data);
    } else if (entryPath.startsWith('media/backgrounds/')) {
      const name = entryPath.slice('media/backgrounds/'.length);
      if (isSafeMediaFilename(name)) backgroundFiles.set(name, data);
    } else if (entryPath.startsWith('favicons/')) {
      const name = entryPath.slice('favicons/'.length);
      if (isSafeFaviconFilename(name)) faviconFiles.set(name, data);
    }
  }

  let sessionPreserved = false;

  db.pragma('foreign_keys = OFF');
  try {
    db.transaction(() => {
      const tablesToClear = [
        'sessions',
        'link_categories',
        'links',
        ...[...BACKUP_TABLES].reverse()
      ];
      for (const table of tablesToClear) {
        db.prepare(`DELETE FROM ${table}`).run();
      }

      for (const table of BACKUP_TABLES) {
        const rows = manifest.tables[table];
        if (!Array.isArray(rows) || rows.length === 0) continue;

        const validCols = db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
        const validColSet = new Set(validCols);

        for (const row of rows) {
          if (!row || typeof row !== 'object') continue;
          const cols = Object.keys(row).filter((k) => validColSet.has(k));
          if (cols.length === 0) continue;
          const placeholders = cols.map(() => '?').join(', ');
          const values = cols.map((c) => (row[c] === undefined ? null : row[c]));
          db.prepare(`INSERT OR REPLACE INTO ${table} (${cols.join(', ')}) VALUES (${placeholders})`).run(...values);
        }
      }

      if (currentAdminUsername && currentSessionToken) {
        const restoredAdmin = db
          .prepare("SELECT id FROM users WHERE username = ? COLLATE NOCASE AND role = 'admin'")
          .get(currentAdminUsername);
        if (restoredAdmin) {
          const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
          db.prepare('INSERT OR REPLACE INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)')
            .run(currentSessionToken, restoredAdmin.id, expiresAt);
          sessionPreserved = true;
        }
      }
    })();
  } finally {
    db.pragma('foreign_keys = ON');
  }

  replaceDirectoryFiles(LARGE_ICONS_DIR, iconFiles, isSafeMediaFilename);
  replaceDirectoryFiles(SCREENSHOTS_DIR, screenshotFiles, isSafeMediaFilename);
  replaceDirectoryFiles(BACKGROUNDS_DIR, backgroundFiles, isSafeMediaFilename);
  replaceDirectoryFiles(FAVICONS_DIR, faviconFiles, isSafeFaviconFilename);

  return {
    ok: true,
    session_preserved: sessionPreserved,
    stats: {
      users: usersList.length,
      sites: Array.isArray(manifest.tables.sites) ? manifest.tables.sites.length : 0,
      categories: Array.isArray(manifest.tables.categories) ? manifest.tables.categories.length : 0,
      search_engines: Array.isArray(manifest.tables.search_engines) ? manifest.tables.search_engines.length : 0,
      media_files: iconFiles.size + screenshotFiles.size + backgroundFiles.size + faviconFiles.size
    }
  };
}

module.exports = {
  exportGlobalBackupZip,
  importGlobalBackupZip
};
