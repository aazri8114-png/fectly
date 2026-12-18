const BASE_URL = 'https://templateviral.web.id/id';
const ORIGIN_URL = 'https://templateviral.web.id';
const USER_AGENT = 'Mozilla/5.0 (compatible; FectlyPresetBot/1.0; +https://fectly.netlify.app)';

function json(statusCode, body, extraHeaders = {}) {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': statusCode === 200 ? 'public, max-age=60, s-maxage=120' : 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...extraHeaders
    },
    body: JSON.stringify(body)
  };
}

function decodeHtml(value) {
  return String(value || '')
    .replace(/&amp;/gi, '&').replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
}

function textFromHtml(value) {
  return decodeHtml(String(value || '').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function attr(tag, name) {
  const safe = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = String(tag || "").match(new RegExp("(?:^|\\s)" + safe + "\\s*=\\s*([\"\\'])([\\s\\S]*?)\\1", "i"));
  return match ? decodeHtml(match[2]) : '';
}

function safeSourceUrl(value) {
  try {
    const url = new URL(value, BASE_URL);
    if (!['http:', 'https:'].includes(url.protocol) || url.hostname !== 'templateviral.web.id') return null;
    return url.toString();
  } catch (_) { return null; }
}

function safeMediaUrl(value) {
  try {
    const url = new URL(value, ORIGIN_URL);
    return ['http:', 'https:'].includes(url.protocol) ? url.toString() : null;
  } catch (_) { return null; }
}

function inferCategory(url, title, description = '') {
  const value = `${url} ${title} ${description}`.toLowerCase();
  if (value.includes('capcut')) return 'capcut';
  if (value.includes('alight motion') || value.includes('alight-motion') || value.includes('preset')) return 'alight-motion';
  return 'general';
}

async function fetchHtml(url, timeoutMs = 14000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'id-ID,id;q=0.9,en;q=0.7',
        'Referer': ORIGIN_URL + '/'
      }
    });
    const html = await response.text();
    if (!response.ok) {
      const error = new Error(`Template Viral merespons HTTP ${response.status}.`);
      error.statusCode = response.status;
      throw error;
    }
    if (/just a moment|cf-browser-verification|access denied/i.test(html.slice(0, 5000))) {
      const error = new Error('Template Viral sedang membatasi akses otomatis. Coba lagi nanti atau buka situs sumber langsung.');
      error.statusCode = 503;
      throw error;
    }
    return html;
  } finally {
    clearTimeout(timer);
  }
}

function parseTemplates(html) {
  const found = new Map();
  const anchorRegex = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  let match;
  while ((match = anchorRegex.exec(html || '')) !== null) {
    const href = safeSourceUrl(attr(match[1], 'href'));
    if (!href) continue;
    const parsed = new URL(href);
    const idMatch = parsed.pathname.match(/\/(?:id\/)?t\/([^/?#]+)/i);
    if (!idMatch) continue;
    const id = decodeURIComponent(idMatch[1]);
    if (!id || id.length > 100) continue;
    const title = textFromHtml(match[2]) || `Template ${id}`;
    const item = {
      id,
      title,
      category: inferCategory(href, title),
      url: href,
      coverUrl: `${ORIGIN_URL}/api/t/${encodeURIComponent(id)}/cover`,
      previewUrl: `${ORIGIN_URL}/api/t/${encodeURIComponent(id)}/preview`
    };
    if (!found.has(id) || (found.get(id).title.startsWith('Template ') && !title.startsWith('Template '))) found.set(id, item);
  }
  return Array.from(found.values());
}

function readMeta(html, key) {
  const tags = String(html || '').match(/<meta\b[^>]*>/gi) || [];
  for (const tag of tags) {
    const name = (attr(tag, 'property') || attr(tag, 'name') || '').toLowerCase();
    if (name === key.toLowerCase()) return attr(tag, 'content');
  }
  return '';
}

async function addDetails(items) {
  const output = [...items];
  for (let i = 0; i < Math.min(output.length, 8); i++) {
    try {
      const html = await fetchHtml(output[i].url, 9000);
      const title = readMeta(html, 'og:title') || textFromHtml((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '');
      const description = readMeta(html, 'og:description') || readMeta(html, 'description');
      const image = safeMediaUrl(readMeta(html, 'og:image'));
      const video = safeMediaUrl(readMeta(html, 'og:video') || readMeta(html, 'og:video:url'));
      if (title) output[i].title = title.replace(/\s*\|.*$/, '').trim();
      if (description) output[i].description = description;
      if (image) output[i].coverUrl = image;
      if (video) output[i].previewUrl = video;
      output[i].category = inferCategory(output[i].url, output[i].title, output[i].description || '');
    } catch (_) {
      // Keep the listing data if an individual detail page is unavailable.
    }
  }
  return output;
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: { 'Allow': 'GET, OPTIONS' }, body: '' };
  if (event.httpMethod !== 'GET') return json(405, { ok: false, error: 'Gunakan metode GET.' }, { Allow: 'GET, OPTIONS' });

  const rawQuery = event.rawQuery || new URLSearchParams(event.queryStringParameters || {}).toString();
  const params = new URLSearchParams(rawQuery);
  const query = String(params.get('q') || '').trim().toLowerCase().slice(0, 100);
  const category = String(params.get('category') || 'all').trim().toLowerCase();
  const requestedLimit = Number.parseInt(params.get('limit') || '30', 10);
  const limit = Number.isFinite(requestedLimit) ? Math.max(1, Math.min(requestedLimit, 60)) : 30;
  const includeDetails = params.get('details') !== 'false';

  if (!['all', 'capcut', 'alight-motion', 'general'].includes(category)) {
    return json(400, { ok: false, error: 'Kategori tidak dikenal.' });
  }

  try {
    const html = await fetchHtml(BASE_URL);
    let templates = parseTemplates(html);
    if (category !== 'all') templates = templates.filter(item => item.category === category);
    if (query) templates = templates.filter(item => `${item.title} ${item.category} ${item.id}`.toLowerCase().includes(query));
    templates = templates.slice(0, limit);
    if (includeDetails && templates.length) templates = await addDetails(templates);

    return json(200, {
      ok: true,
      source: 'Template Viral',
      sourceUrl: BASE_URL,
      query,
      category,
      total: templates.length,
      templates
    });
  } catch (error) {
    const status = Number.isInteger(error.statusCode) ? error.statusCode : 502;
    return json(status, {
      ok: false,
      source: 'Template Viral',
      error: error.message || 'Gagal mengambil data Template Viral.'
    });
  }
};
