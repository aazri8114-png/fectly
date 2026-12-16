const crypto = require("crypto");

function b64url(value) {
  return Buffer.from(value).toString("base64url");
}

exports.handler = async (event) => {
  const headers = {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS"
  };
  if (event.httpMethod === "OPTIONS") return { statusCode: 204, headers, body: "" };
  if (event.httpMethod !== "POST") return { statusCode: 405, headers, body: JSON.stringify({ ok:false, error:"Method not allowed" }) };

  const owner = process.env.OWNER_USERNAME || "azrinotdev";
  const password = process.env.OWNER_PASSWORD;
  const secret = process.env.SESSION_SECRET;
  if (!password || !secret) {
    return { statusCode: 503, headers, body: JSON.stringify({ ok:false, error:"Login Owner belum dikonfigurasi di Netlify Environment Variables." }) };
  }

  let body;
  try { body = JSON.parse(event.body || "{}"); } catch {
    return { statusCode: 400, headers, body: JSON.stringify({ ok:false, error:"Request tidak valid." }) };
  }

  const username = String(body.username || "").trim();
  const supplied = String(body.password || "");
  const a = Buffer.from(username.toLowerCase());
  const b = Buffer.from(owner.toLowerCase());
  const p = Buffer.from(supplied);
  const expected = Buffer.from(password);
  const userOk = a.length === b.length && crypto.timingSafeEqual(a, b);
  const passOk = p.length === expected.length && crypto.timingSafeEqual(p, expected);
  if (!userOk || !passOk) {
    return { statusCode: 401, headers, body: JSON.stringify({ ok:false, error:"Username atau password Owner salah." }) };
  }

  const now = Math.floor(Date.now() / 1000);
  const payload = { sub: owner, role:"owner", iat:now, exp:now + 60 * 60 * 24 * 7 };
  const encoded = b64url(JSON.stringify(payload));
  const signature = crypto.createHmac("sha256", secret).update(encoded).digest("base64url");
  const token = encoded + "." + signature;
  return {
    statusCode: 200,
    headers,
    body: JSON.stringify({ ok:true, token, user:{ name:owner, username:owner, role:"owner", avatar:"" } })
  };
};
