const crypto = require("crypto");

const json = (statusCode, body) => ({
  statusCode,
  headers: {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS"
  },
  body: JSON.stringify(body)
});

const safeEqual = (left, right) => {
  const a = Buffer.from(String(left));
  const b = Buffer.from(String(right));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

exports.handler = async (event) => {
  if (event.httpMethod === "OPTIONS") return { statusCode: 204, headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type" }, body: "" };
  if (event.httpMethod !== "POST") return json(405, { ok: false, error: "Method not allowed" });

  let body;
  try { body = JSON.parse(event.body || "{}"); }
  catch { return json(400, { ok: false, error: "Request tidak valid." }); }

  const owner = process.env.OWNER_USERNAME || "azrinotdev";
  const password = process.env.OWNER_PASSWORD;
  const secret = process.env.SESSION_SECRET;
  if (!secret) return json(503, { ok: false, error: "SESSION_SECRET belum diatur di Netlify." });

  if (body.action === "verify") {
    const token = String(body.token || "");
    const parts = token.split(".");
    if (parts.length !== 2) return json(401, { ok: false, error: "Sesi tidak valid." });
    const expected = crypto.createHmac("sha256", secret).update(parts[0]).digest();
    let received;
    try { received = Buffer.from(parts[1], "base64url"); } catch { return json(401, { ok: false, error: "Sesi tidak valid." }); }
    if (expected.length !== received.length || !crypto.timingSafeEqual(expected, received)) return json(401, { ok: false, error: "Sesi tidak valid." });
    let payload;
    try { payload = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8")); }
    catch { return json(401, { ok: false, error: "Sesi tidak valid." }); }
    if (payload.role !== "owner" || payload.sub !== owner || !payload.exp || payload.exp <= Math.floor(Date.now() / 1000)) return json(401, { ok: false, error: "Sesi Owner sudah berakhir. Silakan login ulang." });
    return json(200, { ok: true, user: { name: owner, username: owner, role: "owner", avatar: "" } });
  }

  if (!password) return json(503, { ok: false, error: "OWNER_PASSWORD belum diatur di Netlify Environment Variables." });
  const username = String(body.username || "").trim().toLowerCase();
  const supplied = String(body.password || "");
  if (!safeEqual(username, owner.toLowerCase()) || !safeEqual(supplied, password)) return json(401, { ok: false, error: "Username atau password Owner salah." });

  const now = Math.floor(Date.now() / 1000);
  const payload = { sub: owner, role: "owner", iat: now, exp: now + 60 * 60 * 24 * 7 };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = crypto.createHmac("sha256", secret).update(encoded).digest("base64url");
  return json(200, { ok: true, token: encoded + "." + signature, user: { name: owner, username: owner, role: "owner", avatar: "" } });
};
