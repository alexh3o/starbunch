const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { FAVICONS_DIR } = require('../db');

const FETCH_TIMEOUT_MS = 4000;
const MAX_ICON_BYTES = 512 * 1024; // 512 Ko max
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) StartBunch/1.0';
const ALLOWED_EXTENSIONS = ['png', 'ico', 'jpg', 'jpeg', 'gif', 'webp', 'svg'];

function getDomainHash(hostname) {
  return crypto
    .createHash('sha256')
    .update(hostname.toLowerCase())
    .digest('hex')
    .slice(0, 16);
}

function isPrivateOrLocalHost(hostname) {
  const host = hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.lan') ||
    host.endsWith('.home') ||
    host.endsWith('.internal') ||
    !host.includes('.')
  ) {
    return true;
  }

  // Adresses IPv4 privées (10.x, 127.x, 192.168.x, 172.16-31.x, 169.254.x)
  if (/^(\d{1,3}\.){3}\d{1,3}$/.test(host)) {
    const parts = host.split('.').map(Number);
    if (parts[0] === 10 || parts[0] === 127) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
  }

  return false;
}

function detectImageExtension(buffer, contentType = '') {
  if (!buffer || buffer.length < 16) return null;

  const ct = contentType.toLowerCase();

  // PNG : 89 50 4E 47
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return 'png';
  }
  // JPEG : FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpg';
  }
  // GIF : 47 49 46 38
  if (buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x38) {
    return 'gif';
  }
  // WebP : RIFF....WEBP
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  // ICO / CUR : 00 00 01 00 ou 00 00 02 00
  if (
    buffer[0] === 0x00 &&
    buffer[1] === 0x00 &&
    (buffer[2] === 0x01 || buffer[2] === 0x02) &&
    buffer[3] === 0x00
  ) {
    return 'ico';
  }
  // SVG
  const headText = buffer.subarray(0, 512).toString('utf8').trim().toLowerCase();
  if (ct.includes('svg') || headText.includes('<svg')) {
    return 'svg';
  }

  return null;
}

async function fetchImageBuffer(imageUrl) {
  try {
    const response = await fetch(imageUrl, {
      redirect: 'follow',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'image/avif,image/webp,image/png,image/svg+xml,image/x-icon,image/*,*/*;q=0.8'
      }
    });

    if (!response.ok) return null;

    const contentType = response.headers.get('content-type') || '';
    const arrayBuffer = await response.arrayBuffer();
    if (!arrayBuffer || arrayBuffer.byteLength < 64 || arrayBuffer.byteLength > MAX_ICON_BYTES) {
      return null;
    }

    const buffer = Buffer.from(arrayBuffer);
    const ext = detectImageExtension(buffer, contentType);
    if (!ext) return null;

    return { buffer, ext };
  } catch {
    return null;
  }
}

async function discoverIconFromHtml(pageUrl) {
  try {
    const response = await fetch(pageUrl, {
      redirect: 'follow',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'text/html,application/xhtml+xml'
      }
    });

    if (!response.ok) return null;

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.toLowerCase().includes('text/html')) return null;

    const html = (await response.text()).slice(0, 48000);
    const linkTagRegex = /<link\b[^>]*>/gi;
    const tags = html.match(linkTagRegex) || [];

    for (const tag of tags) {
      const relMatch = tag.match(/\brel\s*=\s*["']([^"']+)["']/i);
      const hrefMatch = tag.match(/\bhref\s*=\s*["']([^"']+)["']/i);
      if (!relMatch || !hrefMatch) continue;

      const rel = relMatch[1].toLowerCase();
      if (rel.includes('icon')) {
        try {
          return new URL(hrefMatch[1], response.url || pageUrl).toString();
        } catch {
          continue;
        }
      }
    }
    return null;
  } catch {
    return null;
  }
}

function findExistingCachedFile(hash) {
  for (const ext of ALLOWED_EXTENSIONS) {
    const filename = `${hash}.${ext}`;
    if (fs.existsSync(path.join(FAVICONS_DIR, filename))) {
      return filename;
    }
  }
  return null;
}

function removeExistingCachedFiles(hash) {
  for (const ext of ALLOWED_EXTENSIONS) {
    const fullPath = path.join(FAVICONS_DIR, `${hash}.${ext}`);
    if (fs.existsSync(fullPath)) {
      try {
        fs.unlinkSync(fullPath);
      } catch {
        // Ignorer les erreurs de suppression mineures
      }
    }
  }
}

async function fetchAndCacheFavicon(rawUrl, options = {}) {
  const { forceRefresh = false } = options;

  let parsedUrl;
  try {
    parsedUrl = new URL(rawUrl);
  } catch {
    return null;
  }

  const hostKey = parsedUrl.port
    ? `${parsedUrl.hostname}_${parsedUrl.port}`
    : parsedUrl.hostname;
  const hash = getDomainHash(hostKey);

  if (!forceRefresh) {
    const existing = findExistingCachedFile(hash);
    if (existing) return existing;
  }

  const candidates = [];

  // 1. Tenter /favicon.ico directement sur l'origine (fonctionne aussi pour les services LAN)
  candidates.push(`${parsedUrl.origin}/favicon.ico`);

  // 2. Si le domaine est public, ajouter les services de fallback fiables
  if (!isPrivateOrLocalHost(parsedUrl.hostname)) {
    candidates.push(
      `https://www.google.com/s2/favicons?domain=${encodeURIComponent(parsedUrl.hostname)}&sz=64`
    );
    candidates.push(
      `https://icons.duckduckgo.com/ip3/${encodeURIComponent(parsedUrl.hostname)}.ico`
    );
  }

  // Essai n°1 : /favicon.ico direct
  let result = await fetchImageBuffer(candidates[0]);

  // Essai n°2 : balise <link rel="icon"> dans le HTML (très utile pour les apps auto-hébergées)
  if (!result) {
    const discoveredUrl = await discoverIconFromHtml(parsedUrl.toString());
    if (discoveredUrl) {
      result = await fetchImageBuffer(discoveredUrl);
    }
  }

  // Essai n°3 : fallbacks publics (Google S2 puis DuckDuckGo)
  if (!result && candidates.length > 1) {
    for (let i = 1; i < candidates.length; i += 1) {
      result = await fetchImageBuffer(candidates[i]);
      if (result) break;
    }
  }

  if (!result) return null;

  removeExistingCachedFiles(hash);
  const filename = `${hash}.${result.ext}`;
  fs.writeFileSync(path.join(FAVICONS_DIR, filename), result.buffer);
  return filename;
}

function isSafeFaviconFilename(filename) {
  return /^[a-f0-9]{16}\.(png|ico|jpg|jpeg|gif|webp|svg)$/i.test(filename);
}

module.exports = {
  fetchAndCacheFavicon,
  isSafeFaviconFilename
};