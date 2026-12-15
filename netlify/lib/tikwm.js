const BASE = 'https://www.tikwm.com';
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function normalizeMediaUrl(value) {
  if (!value || typeof value !== 'string') return '';
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith('//')) return `https:${value}`;
  if (value.startsWith('/')) return `${BASE}${value}`;
  return value;
}

async function requestJson(path, { method = 'GET', params = {}, timeoutMs = 25000 } = {}) {
  const endpoint = new URL(path, BASE);
  const headers = {
    'User-Agent': USER_AGENT,
    'Accept': 'application/json, text/plain, */*',
    'Referer': 'https://www.tikwm.com/'
  };
  const options = { method, headers };

  if (method === 'POST') {
    headers['Content-Type'] = 'application/x-www-form-urlencoded;charset=UTF-8';
    options.body = new URLSearchParams(params).toString();
  } else {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') endpoint.searchParams.set(key, String(value));
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  options.signal = controller.signal;

  try {
    const response = await fetch(endpoint, options);
    const raw = await response.text();
    let json;
    try { json = JSON.parse(raw); }
    catch { throw new Error(`Layanan TikWM mengirim respons yang tidak valid (HTTP ${response.status}).`); }

    if (!response.ok) {
      throw new Error(json?.msg || json?.message || `Layanan TikWM gagal (HTTP ${response.status}).`);
    }
    if (typeof json?.code === 'number' && json.code !== 0) {
      throw new Error(json.msg || 'TikTok tidak dapat diproses oleh layanan ekstraktor.');
    }
    if (!json?.data) throw new Error(json?.msg || 'Data video tidak ditemukan. Pastikan video TikTok bersifat publik.');
    return json.data;
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('Layanan ekstraktor terlalu lama merespons. Coba lagi beberapa saat.');
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

function validateTikTokUrl(value) {
  let parsed;
  try { parsed = new URL(String(value || '').trim()); }
  catch { throw new Error('Masukkan URL TikTok yang valid.'); }
  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  const allowed = ['tiktok.com', 'm.tiktok.com', 'vm.tiktok.com', 'vt.tiktok.com'];
  if (!['http:', 'https:'].includes(parsed.protocol) || !allowed.includes(host) && !host.endsWith('.tiktok.com')) {
    throw new Error('Link harus berasal dari TikTok (tiktok.com, vt.tiktok.com, atau vm.tiktok.com).');
  }
  return parsed.toString();
}

async function getVideoInfo(url) {
  const safeUrl = validateTikTokUrl(url);
  const payload = { url: safeUrl, hd: 1, web: 1 };
  try {
    return await requestJson('/api/', { method: 'POST', params: payload, timeoutMs: 30000 });
  } catch (postError) {
    // The provider has historically accepted GET as well; use it as a fallback.
    try {
      return await requestJson('/api/', { method: 'GET', params: payload, timeoutMs: 30000 });
    } catch (getError) {
      throw new Error(getError.message || postError.message || 'Gagal mengambil data TikTok.');
    }
  }
}

async function getComments(url) {
  try {
    const data = await requestJson('/api/comment/list', {
      method: 'GET',
      params: { url: validateTikTokUrl(url), count: 30, cursor: 0 },
      timeoutMs: 18000
    });
    const list = data.comments || data.comment_list || data.list || data.items || [];
    return Array.isArray(list) ? list : [];
  } catch (_) {
    return [];
  }
}

function collectCommentTexts(commentList) {
  const out = [];
  const visit = (node, depth = 0) => {
    if (!node || depth > 3) return;
    if (typeof node === 'string') { out.push(node); return; }
    if (Array.isArray(node)) { node.forEach(item => visit(item, depth + 1)); return; }
    if (typeof node !== 'object') return;
    for (const key of ['text', 'content', 'share_text', 'desc', 'comment_text']) {
      if (typeof node[key] === 'string') out.push(node[key]);
    }
    for (const key of ['replies', 'reply_comment', 'comments', 'comment_list']) {
      if (node[key]) visit(node[key], depth + 1);
    }
  };
  visit(commentList);
  return out;
}

function classifyPresetKind(url) {
  const value = String(url || '').toLowerCase();
  if (/\.xml(?:[?#]|$)|\/xml(?:[/?#]|$)/i.test(value) || /preset[-_ ]?xml/.test(value)) return 'XML';
  if (/alight\.link|alightcreative\.com|\b5mb\b|5mb/i.test(value)) return 'AM 5MB';
  if (/\.zip(?:[?#]|$)|\.amproj(?:[?#]|$)|\.aep(?:[?#]|$)/i.test(value)) return 'FILE';
  return 'LINK';
}

function extractPresetLinks(texts) {
  const combined = (Array.isArray(texts) ? texts : [texts]).filter(Boolean).join('\n');
  const matches = combined.match(/(?:https?:\/\/|www\.)[^\s<>{}\[\]"'`]+/gi) || [];
  const seen = new Set();
  const links = [];
  for (let raw of matches) {
    raw = raw.replace(/[),.!?;:]+$/g, '').replace(/&amp;/gi, '&');
    if (raw.startsWith('www.')) raw = `https://${raw}`;
    try {
      const parsed = new URL(raw);
      const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
      if (host.endsWith('tiktok.com') || host.endsWith('youtube.com') || host === 'youtu.be') continue;
      const url = parsed.toString();
      const key = url.replace(/\/$/, '').toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      links.push({ url, source: 'Caption / Komentar', kind: classifyPresetKind(url), ratio: '' });
    } catch (_) {}
  }
  return links;
}

function mapVideo(data) {
  const author = data.author || {};
  const musicInfo = data.music_info || data.musicInfo || {};
  const musicValue = data.music || data.music_url || '';
  const musicUrl = typeof musicValue === 'string' ? normalizeMediaUrl(musicValue) : normalizeMediaUrl(musicValue?.play || musicValue?.url || '');
  const images = Array.isArray(data.images)
    ? data.images.map(item => normalizeMediaUrl(typeof item === 'string' ? item : item?.url || item?.src)).filter(Boolean)
    : [];

  return {
    id: String(data.id || data.video_id || ''),
    title: data.title || data.desc || '',
    cover: normalizeMediaUrl(data.cover || data.origin_cover || data.dynamic_cover || ''),
    play: normalizeMediaUrl(data.play || data.video_url || ''),
    hdplay: normalizeMediaUrl(data.hdplay || data.play || data.video_url || ''),
    music: musicUrl,
    music_info: {
      title: musicInfo.title || data.music_title || '',
      author: musicInfo.author || musicInfo.author_name || data.music_author || ''
    },
    images,
    author: {
      unique_id: author.unique_id || author.uniqueId || author.username || '',
      nickname: author.nickname || author.name || author.unique_id || 'Kreator TikTok',
      avatar: normalizeMediaUrl(author.avatar || author.avatar_thumb || author.avatar_medium || '')
    },
    stats: {
      comments: Number(data.comment_count || data.comments || 0),
      views: Number(data.play_count || data.views || 0),
      likes: Number(data.digg_count || data.likes || 0)
    }
  };
}

async function searchVideos(query, count = 12) {
  return requestJson('/api/feed/search', {
    method: 'GET',
    params: { keywords: query, count, cursor: 0, web: 1, hd: 1 },
    timeoutMs: 25000
  });
}

module.exports = {
  BASE,
  normalizeMediaUrl,
  validateTikTokUrl,
  getVideoInfo,
  getComments,
  collectCommentTexts,
  classifyPresetKind,
  extractPresetLinks,
  mapVideo,
  searchVideos
};
