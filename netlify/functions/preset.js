const {
  getVideoInfo,
  getComments,
  collectCommentTexts,
  extractPresetLinks,
  mapVideo
} = require('../lib/tikwm');

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return json(405, { ok: false, error: 'Gunakan metode POST.' });
  }
  try {
    const body = JSON.parse(event.body || '{}');
    const videoUrl = String(body.url || '').trim();
    const video = mapVideo(await getVideoInfo(videoUrl));
    const comments = await getComments(videoUrl);
    const commentTexts = collectCommentTexts(comments);
    const links = extractPresetLinks([video.title, ...commentTexts]);

    return json(200, {
      ok: true,
      platform: 'tiktok',
      caption: video.title,
      creator: video.author,
      music: video.music ? { url: video.music, title: video.music_info.title, author: video.music_info.author } : null,
      video: {
        play: video.play,
        hdplay: video.hdplay,
        cover: video.cover,
        images: video.images,
        ytId: ''
      },
      stats: { comments: comments.length, replies: commentTexts.length, views: video.stats.views },
      links: { all: links },
      scan: { caption: true, comments: comments.length > 0, bio: false }
    });
  } catch (error) {
    return json(400, { ok: false, error: error.message || 'Gagal memindai preset TikTok.' });
  }
};

function json(statusCode, body) {
  return {
    statusCode,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
    body: JSON.stringify(body)
  };
}
