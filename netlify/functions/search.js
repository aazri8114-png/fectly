const { searchVideos, mapVideo } = require('../lib/tikwm');

exports.handler = async (event) => {
  if (event.httpMethod !== 'GET') {
    return json(405, { ok: false, error: 'Gunakan metode GET.' });
  }
  try {
    const rawQuery = event.rawQuery || new URL(event.rawUrl || 'https://local.invalid/').search.slice(1);
    const params = new URLSearchParams(rawQuery);
    const query = (params.get('q') || event.queryStringParameters?.q || '').trim();
    const source = (params.get('src') || event.queryStringParameters?.src || 'all').toLowerCase();
    if (!query) return json(400, { ok: false, error: 'Kata kunci pencarian kosong.' });
    if (!['all', 'tiktok'].includes(source)) {
      return json(200, { ok: true, items: [], source, note: 'Pencarian otomatis melalui API saat ini tersedia untuk TikTok.' });
    }

    const result = await searchVideos(query, 12);
    const rawItems = result.videos || result.items || result.list || [];
    const items = (Array.isArray(rawItems) ? rawItems : []).map((raw) => {
      const video = mapVideo(raw);
      const id = video.id || raw.aweme_id || raw.video_id || '';
      const url = raw.share_url || raw.url || (id ? `https://www.tiktok.com/@${encodeURIComponent(video.author.unique_id || 'video')}/video/${encodeURIComponent(id)}` : '');
      return {
        title: video.title || 'Video TikTok',
        url,
        cover: video.cover,
        platform: 'tiktok',
        author: video.author
      };
    }).filter(item => item.url);

    return json(200, { ok: true, items });
  } catch (error) {
    return json(502, { ok: false, error: error.message || 'Pencarian TikTok sedang tidak tersedia.' });
  }
};

function json(statusCode, body) {
  return {
    statusCode,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
    body: JSON.stringify(body)
  };
}
