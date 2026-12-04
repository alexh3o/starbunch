const FETCH_TIMEOUT_MS = 8000;
const MAX_FEED_BYTES = 2 * 1024 * 1024; // 2 Mo max
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_ITEMS_LIMIT = 50;
const DEFAULT_MAX_ITEMS = 15;
const USER_AGENT = 'Mozilla/5.0 (compatible; StartBunch/1.0)';

const feedCache = new Map();

function decodeXmlEntities(str) {
  if (!str) return '';
  return String(str)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function stripTags(str) {
  return decodeXmlEntities(str).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}

function extractTagContent(block, tagName) {
  const re = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const match = block.match(re);
  return match ? match[1] : '';
}

function sanitizeHttpUrl(rawUrl, baseUrl) {
  const cleaned = decodeXmlEntities(rawUrl).trim();
  if (!cleaned) return null;
  try {
    const parsed = baseUrl ? new URL(cleaned, baseUrl) : new URL(cleaned);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function extractAtomLink(entryBlock, baseUrl) {
  const linkTags = entryBlock.match(/<link\b[^>]*>/gi) || [];
  let fallback = null;
  for (const tag of linkTags) {
    const hrefMatch = tag.match(/\bhref=["']([^"']+)["']/i);
    if (!hrefMatch) continue;
    const relMatch = tag.match(/\brel=["']([^"']+)["']/i);
    const rel = relMatch ? relMatch[1].toLowerCase() : 'alternate';
    const url = sanitizeHttpUrl(hrefMatch[1], baseUrl);
    if (!url) continue;
    if (rel === 'alternate') return url;
    if (!fallback) fallback = url;
  }
  if (fallback) return fallback;
  return sanitizeHttpUrl(extractTagContent(entryBlock, 'link'), baseUrl);
}

function parseFeedXml(xml, feedUrl) {
  const items = [];

  // RSS 2.0 / RDF <item>
  const rssItems = xml.match(/<item\b[\s\S]*?<\/item>/gi) || [];
  for (const block of rssItems) {
    if (items.length >= MAX_ITEMS_LIMIT) break;
    const title = stripTags(extractTagContent(block, 'title'));
    const link =
      sanitizeHttpUrl(extractTagContent(block, 'link'), feedUrl) ||
      sanitizeHttpUrl(extractTagContent(block, 'guid'), feedUrl);
    const pubDate = stripTags(
      extractTagContent(block, 'pubDate') || extractTagContent(block, 'dc:date')
    );
    if (title && link) {
      items.push({ title, link, pubDate: pubDate || null });
    }
  }

  // Atom <entry>
  if (items.length === 0) {
    const atomEntries = xml.match(/<entry\b[\s\S]*?<\/entry>/gi) || [];
    for (const block of atomEntries) {
      if (items.length >= MAX_ITEMS_LIMIT) break;
      const title = stripTags(extractTagContent(block, 'title'));
      const link = extractAtomLink(block, feedUrl);
      const pubDate = stripTags(
        extractTagContent(block, 'published') || extractTagContent(block, 'updated')
      );
      if (title && link) {
        items.push({ title, link, pubDate: pubDate || null });
      }
    }
  }

  const headerPart = xml.split(/<(?:item|entry)\b/i)[0] || xml;
  const feedTitle = stripTags(extractTagContent(headerPart, 'title'));

  return { feedTitle, items };
}

async function fetchRssFeed(feedUrl, { forceRefresh = false, maxItems = DEFAULT_MAX_ITEMS } = {}) {
  const limit = Math.min(MAX_ITEMS_LIMIT, Math.max(1, Number(maxItems) || DEFAULT_MAX_ITEMS));
  const cached = feedCache.get(feedUrl);
  if (!forceRefresh && cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return {
      feedTitle: cached.data.feedTitle,
      items: cached.data.items.slice(0, limit)
    };
  }

  const response = await fetch(feedUrl, {
    redirect: 'follow',
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8'
    }
  });

  if (!response.ok) {
    throw new Error(`Le flux a répondu avec le statut ${response.status}.`);
  }

  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length > MAX_FEED_BYTES) {
    throw new Error('Le flux RSS est trop volumineux.');
  }

  const xml = buffer.toString('utf8');
  const data = parseFeedXml(xml, feedUrl);

  feedCache.set(feedUrl, { fetchedAt: Date.now(), data });
  return {
    feedTitle: data.feedTitle,
    items: data.items.slice(0, limit)
  };
}

module.exports = {
  fetchRssFeed,
  parseFeedXml
};
