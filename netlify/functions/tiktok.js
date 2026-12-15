const { getVideoInfo, mapVideo } = require('../lib/tikwm');

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return json(405, { ok: false, error: 'Gunakan metode POST.' });
  }
  try {
    const body = JSON.parse(event.body || '{}');
    const video = mapVideo(await getVideoInfo(body.url));
    if (!video.play && !video.hdplay && !video.images.length && !video.music) {
      throw new Error('TikTok tidak menyediakan file media untuk video ini.');
    }
    return json(200, {
      ok: true,
      title: video.title,
      cover: video.cover,
      hdplay: video.hdplay,
      play: video.play,
      music: video.music,
      images: video.images,
      creator: video.author,
      stats: video.stats
    });
  } catch (error) {
    return json(400, { ok: false, error: error.message || 'Gagal mengambil video TikTok.' });
  }
};

function json(statusCode, body) {
  return {
    statusCode,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
    body: JSON.stringify(body)
  };
}
