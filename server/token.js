const crypto = require("crypto");

function secret() {
  if (!process.env.CANCEL_SECRET) throw new Error("CANCEL_SECRET is missing in .env");
  return process.env.CANCEL_SECRET;
}
const sign = (id) => crypto.createHmac("sha256", secret()).update(id).digest("base64url");

// A cancel link carries the calendar event id plus a signature only this server can make
function makeToken(eventId) {
  return `${Buffer.from(eventId).toString("base64url")}.${sign(eventId)}`;
}

function readToken(t) {
  if (typeof t !== "string" || t.length > 300) return null;
  const [a, sig] = t.split(".");
  if (!a || !sig) return null;
  const id = Buffer.from(a, "base64url").toString("utf8");
  const A = Buffer.from(sig);
  const B = Buffer.from(sign(id));
  if (A.length !== B.length || !crypto.timingSafeEqual(A, B)) return null;
  return id;
}

module.exports = { makeToken, readToken };
