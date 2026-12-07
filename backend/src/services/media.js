const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { LARGE_ICONS_DIR, SCREENSHOTS_DIR, BACKGROUNDS_DIR } = require('../db');

const SMALL_ICON_MIN_PX = 16;
const LARGE_ICON_MIN_PX = 128;
const LARGE_ICON_MAX_PX = 512;
const MAX_LARGE_ICON_BYTES = 4 * 1024 * 1024;
const MAX_SCREENSHOT_BYTES = 8 * 1024 * 1024;
const MAX_BG_IMAGE_BYTES = 4 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 8000;
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Starbunch/1.0';

function createBadRequestError(message) {
  const err = new Error(message);
  err.status = 400;
  return err;
}

function isSafeMediaFilename(filename) {
  return /^[a-f0-9]{32}\.(png|jpg|gif|webp)$/i.test(String(filename || ''));
}

function detectRasterFormat(buffer) {
  if (!buffer || buffer.length < 16) return null;

  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return 'png';
  }
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpg';
  }
  if (buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x38) {
    return 'gif';
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

function getJpegDimensions(buffer) {
  let pos = 2;
  while (pos + 1 < buffer.length) {
    if (buffer[pos] !== 0xff) {
      pos += 1;
      continue;
    }
    while (pos < buffer.length && buffer[pos] === 0xff) {
      pos += 1;
    }
    if (pos >= buffer.length) break;

    const marker = buffer[pos];
    pos += 1;

    if (marker === 0x00 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd9)) {
      continue;
    }
    if (marker === 0xda) {
      break;
    }

    if (pos + 2 > buffer.length) break;
    const segmentLength = buffer.readUInt16BE(pos);
    if (segmentLength < 2 || pos + segmentLength > buffer.length) break;

    const isSof =
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf);

    if (isSof && segmentLength >= 7 && pos + 7 <= buffer.length) {
      const height = buffer.readUInt16BE(pos + 3);
      const width = buffer.readUInt16BE(pos + 5);
      return width > 0 && height > 0 ? { width, height } : null;
    }

    pos += segmentLength;
  }
  return null;
}

function getWebpDimensions(buffer) {
  if (buffer.length < 30) return null;
  if (buffer.subarray(0, 4).toString('ascii') !== 'RIFF' || buffer.subarray(8, 12).toString('ascii') !== 'WEBP') {
    return null;
  }
  const chunkType = buffer.subarray(12, 16).toString('ascii');

  if (chunkType === 'VP8 ' && buffer.length >= 30) {
    const width = buffer.readUInt16LE(26) & 0x3fff;
    const height = buffer.readUInt16LE(28) & 0x3fff;
    return width > 0 && height > 0 ? { width, height } : null;
  }

  if (chunkType === 'VP8L' && buffer.length >= 25 && buffer[20] === 0x2f) {
    const bits = buffer.readUInt32LE(21);
    const width = (bits & 0x3fff) + 1;
    const height = ((bits >> 14) & 0x3fff) + 1;
    return width > 0 && height > 0 ? { width, height } : null;
  }

  if (chunkType === 'VP8X' && buffer.length >= 30) {
    const width = 1 + buffer[24] + (buffer[25] << 8) + (buffer[26] << 16);
    const height = 1 + buffer[27] + (buffer[28] << 8) + (buffer[29] << 16);
    return width > 0 && height > 0 ? { width, height } : null;
  }

  return null;
}

function getImageDimensions(buffer, ext) {
  if (!buffer) return null;
  if (ext === 'png') {
    if (buffer.length < 24) return null;
    const width = buffer.readUInt32BE(16);
    const height = buffer.readUInt32BE(20);
    return width > 0 && height > 0 ? { width, height } : null;
  }
  if (ext === 'gif') {
    if (buffer.length < 10) return null;
    const width = buffer.readUInt16LE(6);
    const height = buffer.readUInt16LE(8);
    return width > 0 && height > 0 ? { width, height } : null;
  }
  if (ext === 'jpg') {
    return getJpegDimensions(buffer);
  }
  if (ext === 'webp') {
    return getWebpDimensions(buffer);
  }
  return null;
}

function decodeDataUrlImage(dataUrl, maxBytes) {
  const str = String(dataUrl || '').trim();
  const match = str.match(/^data:image\/[^;]+;base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) {
    throw createBadRequestError('Invalid image file format (base64 data URL expected).');
  }

  const buffer = Buffer.from(match[1].replace(/\s+/g, ''), 'base64');
  if (!buffer.length || buffer.length > maxBytes) {
    const maxMb = Math.round((maxBytes / (1024 * 1024)) * 10) / 10;
    throw createBadRequestError(`Image exceeds the maximum allowed size (${maxMb} MB).`);
  }

  const ext = detectRasterFormat(buffer);
  if (!ext) {
    throw createBadRequestError('Unsupported image format (PNG, JPEG, WebP, or GIF required).');
  }

  return { buffer, ext };
}

async function fetchExternalImage(rawUrl, maxBytes) {
  let parsed;
  try {
    parsed = new URL(String(rawUrl || '').trim());
  } catch {
    throw createBadRequestError('Invalid icon URL.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw createBadRequestError('Icon URL must use http:// or https://.');
  }

  let response;
  try {
    response = await fetch(parsed.toString(), {
      redirect: 'follow',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'image/png,image/webp,image/jpeg,image/gif,image/*;q=0.8'
      }
    });
  } catch {
    throw createBadRequestError('Unable to download the icon from this URL.');
  }

  if (!response.ok) {
    throw createBadRequestError(`Failed to download icon (HTTP ${response.status}).`);
  }

  const arrayBuffer = await response.arrayBuffer();
  if (!arrayBuffer || arrayBuffer.byteLength < 16 || arrayBuffer.byteLength > maxBytes) {
    const maxMb = Math.round((maxBytes / (1024 * 1024)) * 10) / 10;
    throw createBadRequestError(`Downloaded icon is invalid or exceeds ${maxMb} MB.`);
  }

  const buffer = Buffer.from(arrayBuffer);
  const ext = detectRasterFormat(buffer);
  if (!ext) {
    throw createBadRequestError('Downloaded file is not a valid PNG, JPEG, WebP, or GIF image.');
  }

  return { buffer, ext };
}

async function saveIcon({ dataUrl, url, minPx, maxPx, label }) {
  const { buffer, ext } = dataUrl
    ? decodeDataUrlImage(dataUrl, MAX_LARGE_ICON_BYTES)
    : await fetchExternalImage(url, MAX_LARGE_ICON_BYTES);

  const dims = getImageDimensions(buffer, ext);
  if (!dims) {
    throw createBadRequestError('Unable to read icon dimensions.');
  }
  if (dims.width !== dims.height) {
    throw createBadRequestError(
      `${label} must be square (received: ${dims.width}×${dims.height} px).`
    );
  }
  if (dims.width < minPx || dims.width > maxPx) {
    throw createBadRequestError(
      `${label} must be between ${minPx}×${minPx} and ${maxPx}×${maxPx} px (received: ${dims.width}×${dims.height} px).`
    );
  }

  const filename = `${crypto.randomBytes(16).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(LARGE_ICONS_DIR, filename), buffer);
  return filename;
}

async function saveLargeIcon(opts) {
  return saveIcon({ ...opts, minPx: LARGE_ICON_MIN_PX, maxPx: LARGE_ICON_MAX_PX, label: 'Large icon' });
}

async function saveSmallIcon(opts) {
  return saveIcon({ ...opts, minPx: SMALL_ICON_MIN_PX, maxPx: LARGE_ICON_MAX_PX, label: 'Small icon' });
}

function saveScreenshotFromDataUrl(dataUrl) {
  const { buffer, ext } = decodeDataUrlImage(dataUrl, MAX_SCREENSHOT_BYTES);
  const dims = getImageDimensions(buffer, ext);
  if (!dims || dims.width <= 0 || dims.height <= 0) {
    throw createBadRequestError('Unable to read screenshot dimensions.');
  }

  const filename = `${crypto.randomBytes(16).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(SCREENSHOTS_DIR, filename), buffer);
  return filename;
}

function saveBackgroundImageFromDataUrl(dataUrl) {
  const { buffer, ext } = decodeDataUrlImage(dataUrl, MAX_BG_IMAGE_BYTES);
  const dims = getImageDimensions(buffer, ext);
  if (!dims || dims.width <= 0 || dims.height <= 0) {
    throw createBadRequestError('Unable to read background image dimensions.');
  }

  const filename = `${crypto.randomBytes(16).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(BACKGROUNDS_DIR, filename), buffer);
  return filename;
}

function deleteMediaFile(type, filename) {
  if (!filename || !isSafeMediaFilename(filename)) return;
  const dir =
    type === 'icon'
      ? LARGE_ICONS_DIR
      : type === 'background'
        ? BACKGROUNDS_DIR
        : SCREENSHOTS_DIR;
  const fullPath = path.join(dir, filename);
  if (fs.existsSync(fullPath)) {
    try {
      fs.unlinkSync(fullPath);
    } catch {
      // Ignorer les erreurs de suppression mineures
    }
  }
}

module.exports = {
  SMALL_ICON_MIN_PX,
  LARGE_ICON_MIN_PX,
  LARGE_ICON_MAX_PX,
  isSafeMediaFilename,
  getImageDimensions,
  saveLargeIcon,
  saveSmallIcon,
  saveScreenshotFromDataUrl,
  saveBackgroundImageFromDataUrl,
  deleteMediaFile
};
