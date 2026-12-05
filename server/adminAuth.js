const crypto = require("crypto");
const { OAuth2Client } = require("google-auth-library");

const oauth = new OAuth2Client();
const SESSION_HOURS = 24 * 7;

const list = (v) => String(v || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);

// Only Google accounts listed in .env can ever be admin. Nothing listed = nobody is admin.
function isAllowed({ email, sub }) {
  const emails = list(process.env.ADMIN_EMAILS);
  const ids = list(process.env.ADMIN_GOOGLE_IDS);
  return (!!email && emails.includes(String(email).toLowerCase())) || (!!sub && ids.includes(String(sub).toLowerCase()));
}

async function verifyGoogle(credential) {
  if (!process.env.GOOGLE_CLIENT_ID) throw new Error("GOOGLE_CLIENT_ID is missing in .env");
  const ticket = await oauth.verifyIdToken({ idToken: credential, audience: process.env.GOOGLE_CLIENT_ID });
  const p = ticket.getPayload();
  return p && p.email_verified ? p : null;
}

function secret() {
  if (!process.env.ADMIN_SESSION_SECRET) throw new Error("ADMIN_SESSION_SECRET is missing in .env");
  return process.env.ADMIN_SESSION_SECRET;
}
const mac = (body) => crypto.createHmac("sha256", secret()).update(body).digest("base64url");

function makeSession(user) {
  const body = Buffer.from(JSON.stringify({ ...user, exp: Date.now() + SESSION_HOURS * 3600000 })).toString("base64url");
  return `${body}.${mac(body)}`;
}

function readSession(token) {
  try {
    const [body, sig] = String(token).split(".");
    if (!body || !sig) return null;
    const A = Buffer.from(sig), B = Buffer.from(mac(body));
    if (A.length !== B.length || !crypto.timingSafeEqual(A, B)) return null;
    const p = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    return p.exp > Date.now() ? p : null;
  } catch {
    return null;
  }
}

// Runs on every admin request, so removing someone from .env locks them out immediately
function requireAdmin(req, res, next) {
  const h = req.get("authorization") || "";
  const p = readSession(h.startsWith("Bearer ") ? h.slice(7) : "");
  if (!p || !isAllowed(p)) return res.status(401).json({ error: "Please sign in again." });
  req.admin = p;
  next();
}

module.exports = { isAllowed, verifyGoogle, makeSession, requireAdmin };
