const cors = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: cors, body: '' };
  if (event.httpMethod !== 'POST') return json(405, { ok: false, error: 'Gunakan POST.' });
  try {
    const body = JSON.parse(event.body || '{}');
    const action = String(body.action || '');
    if (['chat','caption','hashtags','bio','rewrite'].includes(action)) return await textAI(body, action);
    if (action === 'image') return await imageAI(body);
    if (action === 'remove-bg') return await removeBackground(body);
    if (action === 'transcribe') return await transcribe(body);
    return json(400, { ok: false, error: 'Jenis proses tidak dikenal.' });
  } catch (e) {
    return json(500, { ok: false, error: e.message || 'Proses AI gagal.' });
  }
};

async function textAI(body, action) {
  const account = process.env.CLOUDFLARE_ACCOUNT_ID;
  const token = process.env.CLOUDFLARE_API_TOKEN;
  if (!account || !token) return json(503, { ok: false, error: 'Cloudflare belum dikonfigurasi. Tambahkan CLOUDFLARE_ACCOUNT_ID dan CLOUDFLARE_API_TOKEN di Netlify Environment Variables.' });
  const input = String(body.prompt || body.text || '').trim();
  if (!input) return json(400, { ok: false, error: 'Isi teks atau prompt terlebih dahulu.' });
  const instructions = {
    chat: 'Jawab dengan jelas, akurat, dan dalam bahasa yang digunakan pengguna.',
    caption: 'Buat 5 pilihan caption media sosial yang menarik berdasarkan konteks pengguna.',
    hashtags: 'Buat 15 hashtag relevan. Keluarkan hashtag saja, dikelompokkan dengan spasi.',
    bio: 'Buat 5 pilihan bio profil singkat, menarik, dan sesuai konteks.',
    rewrite: 'Tulis ulang teks agar lebih jelas, natural, dan enak dibaca. Pertahankan makna aslinya.'
  }[action];
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/ai/run/@cf/meta/llama-3.1-8b-instruct`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages: [{ role: 'system', content: instructions }, { role: 'user', content: input }] })
  });
  const data = await r.json();
  if (!r.ok || data.success === false) throw new Error(data.errors?.[0]?.message || data.message || 'Cloudflare AI gagal memproses permintaan.');
  const result = data.result?.response || data.result?.choices?.[0]?.message?.content || data.response || '';
  return json(200, { ok: true, result });
}

async function imageAI(body) {
  const account = process.env.CLOUDFLARE_ACCOUNT_ID;
  const token = process.env.CLOUDFLARE_API_TOKEN;
  if (!account || !token) return json(503, { ok: false, error: 'Cloudflare belum dikonfigurasi. Tambahkan CLOUDFLARE_ACCOUNT_ID dan CLOUDFLARE_API_TOKEN di Netlify Environment Variables.' });
  const prompt = String(body.prompt || '').trim();
  if (!prompt) return json(400, { ok: false, error: 'Tulis deskripsi gambar terlebih dahulu.' });
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/ai/run/@cf/black-forest-labs/flux-1-schnell`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, steps: 4 })
  });
  const type = r.headers.get('content-type') || '';
  if (!r.ok) {
    let msg = 'Image Generator gagal.';
    try { const e = await r.json(); msg = e.errors?.[0]?.message || e.message || msg; } catch (_) {}
    throw new Error(msg);
  }
  if (type.includes('application/json')) {
    const data = await r.json();
    const image = data.result?.image || data.result?.output || data.image;
    if (image) return json(200, { ok: true, image: image.startsWith('data:') ? image : `data:image/jpeg;base64,${image}` });
  }
  const b64 = Buffer.from(await r.arrayBuffer()).toString('base64');
  return json(200, { ok: true, image: `data:${type.includes('image/png') ? 'image/png' : 'image/jpeg'};base64,${b64}` });
}

async function removeBackground(body) {
  const account = process.env.CLOUDFLARE_ACCOUNT_ID;
  const token = process.env.CLOUDFLARE_API_TOKEN;
  if (!account || !token) return json(503, { ok: false, error: 'Cloudflare belum dikonfigurasi. Tambahkan CLOUDFLARE_ACCOUNT_ID dan CLOUDFLARE_API_TOKEN di Netlify.' });
  if (!body.image) return json(400, { ok: false, error: 'Pilih gambar terlebih dahulu.' });
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/ai/run`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'bria/rmbg-3.0', input: { image: body.image, preserve_alpha: true } })
  });
  const data = await r.json();
  if (!r.ok || data.success === false) throw new Error(data.errors?.[0]?.message || 'Background Remover gagal.');
  const url = data.result?.image || data.result?.url;
  if (!url) throw new Error('Model tidak mengembalikan hasil gambar.');
  const img = await fetch(url);
  if (!img.ok) throw new Error('Gagal mengambil hasil background remover.');
  const b64 = Buffer.from(await img.arrayBuffer()).toString('base64');
  return json(200, { ok: true, image: `data:image/png;base64,${b64}` });
}

async function transcribe(body) {
  const key = process.env.GROQ_API_KEY;
  if (!key) return json(503, { ok: false, error: 'Groq belum dikonfigurasi. Tambahkan GROQ_API_KEY di Netlify Environment Variables.' });
  if (!body.file) return json(400, { ok: false, error: 'Pilih file audio atau video terlebih dahulu.' });
  const buffer = Buffer.from(String(body.file).replace(/^data:[^,]+;base64,/, ''), 'base64');
  if (buffer.length > 4 * 1024 * 1024) return json(413, { ok: false, error: 'Ukuran file maksimal 4 MB melalui Netlify Functions.' });
  const name = String(body.name || 'media.mp4').replace(/[^a-zA-Z0-9._-]/g, '_');
  const form = new FormData();
  form.append('file', new Blob([buffer], { type: body.mime || 'application/octet-stream' }), name);
  form.append('model', 'whisper-large-v3-turbo');
  form.append('response_format', 'verbose_json');
  if (body.language) form.append('language', String(body.language).slice(0, 8));
  const r = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: `Bearer ${key}` }, body: form });
  const data = await r.json();
  if (!r.ok) throw new Error(data.error?.message || 'Groq gagal membuat subtitle.');
  return json(200, { ok: true, text: data.text || '', segments: data.segments || [] });
}

function json(statusCode, body) { return { statusCode, headers: cors, body: JSON.stringify(body) }; }
