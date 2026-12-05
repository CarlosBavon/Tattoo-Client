const crypto = require("crypto");
const fs = require("fs");
const fsp = fs.promises;
const path = require("path");
const express = require("express");
const multer = require("multer");
const rateLimit = require("express-rate-limit");
const { ARTISTS, STYLES } = require("./config");
const { isAllowed, verifyGoogle, makeSession, requireAdmin } = require("./adminAuth");
const { findByRef, deleteEvent, listBookingEvents, patchPrivate } = require("./calendar");
const { sendCancellationEmails } = require("./mailer");
const { sniffMedia } = require("./media");
const gallery = require("./gallery");
const { GALLERY_DIR, REFS_DIR, TMP_DIR } = require("./storage");

const router = express.Router();
const SITE = () => (process.env.SITE_URL || (process.env.CLIENT_URL || "http://localhost:3000").split(",")[0]).trim().replace(/\/$/, "");
const MAX_IMAGE = 10 * 1024 * 1024;
const MAX_VIDEO = 60 * 1024 * 1024;

const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 15, standardHeaders: true, legacyHeaders: false });

// ---------- sign in with Google ----------
// Plain-English reason for a failed sign-in. Only sent while developing, never in production.
function signInHint(err) {
  if (process.env.NODE_ENV === "production") return undefined;
  const m = String(err.message);
  if (/GOOGLE_CLIENT_ID is missing/i.test(m)) return "The server has no GOOGLE_CLIENT_ID. Add it to server/.env and restart the server.";
  if (/ADMIN_SESSION_SECRET/i.test(m)) return "The server has no ADMIN_SESSION_SECRET. Add it to server/.env and restart the server.";
  if (/wrong recipient|audience/i.test(m)) return "The server's GOOGLE_CLIENT_ID does not match the website's REACT_APP_GOOGLE_CLIENT_ID. They must be the exact same value.";
  if (/certificates|ENOTFOUND|ETIMEDOUT|fetch failed|ECONNRESET/i.test(m)) return "The server could not reach Google to check your sign-in. Check the internet connection or firewall on the computer running the server.";
  if (/too late|too early/i.test(m)) return "The computer's clock is wrong. Turn on automatic date and time.";
  return `Details: ${m}`;
}

router.post("/auth/google", loginLimiter, async (req, res) => {
  try {
    const p = await verifyGoogle(String(req.body?.credential || ""));
    if (!p || !isAllowed(p)) {
      console.warn(`Admin login denied for ${p?.email} (Google ID ${p?.sub}). To allow them, add the email to ADMIN_EMAILS or the ID to ADMIN_GOOGLE_IDS.`);
      return res.status(403).json({ error: "This Google account does not have admin access." });
    }
    const user = { sub: p.sub, email: p.email, name: p.name || p.email, picture: p.picture || "" };
    res.json({ token: makeSession(user), user });
  } catch (err) {
    console.error("Google sign-in error:", err.message);
    res.status(401).json({ error: "Google sign-in failed.", hint: signInHint(err) });
  }
});

router.get("/auth/me", requireAdmin, (req, res) => {
  const { sub, email, name, picture } = req.admin;
  res.json({ admin: true, user: { sub, email, name, picture } });
});

// ---------- bookings ----------
const validRef = (r) => (/^[A-Fa-f0-9]{6}$/.test(String(r)) ? String(r).toUpperCase() : null);

function toBooking(ev) {
  const p = ev.extendedProperties?.private || {};
  return {
    ref: p.ref, name: p.clientName || "", email: p.clientEmail || "", phone: p.clientPhone || "",
    service: p.service || "", artist: p.artist || "", size: p.size || "", placement: p.placement || "",
    idea: p.idea || "", agreedPrice: p.agreedPrice || "", status: p.status || "booked", hasImage: !!p.refImg,
    start: ev.start.dateTime, end: ev.end.dateTime, link: ev.htmlLink,
  };
}

router.get("/admin/bookings", requireAdmin, async (_req, res) => {
  try {
    const events = await listBookingEvents(new Date(Date.now() - 90 * 86400000), new Date(Date.now() + 365 * 86400000));
    res.json({ bookings: events.map(toBooking) });
  } catch (err) {
    console.error("Admin bookings error:", err.message);
    res.status(502).json({ error: "Could not load bookings from Google Calendar." });
  }
});

router.get("/admin/bookings/:ref/image", requireAdmin, async (req, res) => {
  const ref = validRef(req.params.ref);
  if (!ref) return res.status(400).json({ error: "Invalid reference." });
  for (const ext of ["jpg", "png", "webp"]) {
    const file = path.join(REFS_DIR, `${ref}.${ext}`);
    try {
      await fsp.access(file);
      res.set({ "Cache-Control": "private, max-age=300", "X-Content-Type-Options": "nosniff" });
      return res.sendFile(file);
    } catch { /* try next extension */ }
  }
  res.status(404).json({ error: "No reference photo for this booking." });
});

router.post("/admin/bookings/:ref/cancel", requireAdmin, async (req, res) => {
  const ref = validRef(req.params.ref);
  if (!ref) return res.status(400).json({ error: "Invalid reference." });
  try {
    const ev = await findByRef(ref, 120);
    if (!ev) return res.status(404).json({ error: "Booking not found. It may already be cancelled." });
    const b = toBooking(ev);
    const end = new Date(b.end);
    if (end < new Date()) return res.status(400).json({ error: "This appointment has already finished. Mark it completed or no-show instead." });
    await deleteEvent(ev.id);
    sendCancellationEmails({
      ref, name: b.name || "there", email: b.email, serviceName: b.service, artistName: b.artist,
      start: new Date(b.start), end, reason: String(req.body?.reason || "").trim().slice(0, 500), siteUrl: SITE(),
    }).catch((e) => console.error("Cancellation email error:", e.message));
    res.json({ ok: true });
  } catch (err) {
    console.error("Admin cancel error:", err.message);
    res.status(502).json({ error: "Could not cancel the booking. Please try again." });
  }
});

router.post("/admin/bookings/:ref/status", requireAdmin, async (req, res) => {
  const ref = validRef(req.params.ref);
  const status = String(req.body?.status || "");
  if (!ref || !["booked", "completed", "no-show"].includes(status)) return res.status(400).json({ error: "Invalid request." });
  try {
    const ev = await findByRef(ref, 120);
    if (!ev) return res.status(404).json({ error: "Booking not found." });
    await patchPrivate(ev.id, { status });
    res.json({ ok: true, status });
  } catch (err) {
    console.error("Admin status error:", err.message);
    res.status(502).json({ error: "Could not update the booking." });
  }
});

// ---------- gallery ----------
const publicItem = (i) => ({ id: i.id, type: i.type, title: i.title, style: i.style, artist: i.artist, url: `/media/${i.file}`, createdAt: i.createdAt });

router.get("/gallery", async (_req, res) => {
  try {
    res.set("Cache-Control", "public, max-age=30");
    res.json({ items: (await gallery.list()).map(publicItem) });
  } catch (err) {
    console.error("Gallery list error:", err.message);
    res.status(500).json({ error: "Could not load the gallery." });
  }
});

const upload = multer({
  storage: multer.diskStorage({ destination: TMP_DIR, filename: (_r, _f, cb) => cb(null, crypto.randomBytes(12).toString("hex")) }),
  limits: { fileSize: MAX_VIDEO, files: 1 },
});

router.post(
  "/admin/gallery",
  requireAdmin,
  (req, res, next) =>
    upload.single("media")(req, res, (err) => {
      if (err) return res.status(400).json({ error: err.code === "LIMIT_FILE_SIZE" ? "File too large. Photos up to 10MB, videos up to 60MB." : "Upload failed." });
      next();
    }),
  async (req, res) => {
    const file = req.file;
    const discard = () => (file ? fsp.unlink(file.path).catch(() => {}) : Promise.resolve());
    try {
      if (!file) return res.status(400).json({ error: "Choose a photo or video to upload." });
      const fh = await fsp.open(file.path, "r");
      const head = Buffer.alloc(16);
      await fh.read(head, 0, 16, 0);
      await fh.close();
      const kind = sniffMedia(head);
      if (!kind) { await discard(); return res.status(400).json({ error: "Unsupported file. Use JPG, PNG, WebP, MP4, WebM or MOV." }); }
      if (kind.kind === "image" && file.size > MAX_IMAGE) { await discard(); return res.status(400).json({ error: "Photos can be up to 10MB." }); }

      const style = String(req.body.style || "");
      const artist = String(req.body.artist || "");
      if (style && !STYLES.includes(style)) { await discard(); return res.status(400).json({ error: "Invalid style." }); }
      if (artist && (!ARTISTS[artist] || artist === "any")) { await discard(); return res.status(400).json({ error: "Invalid artist." }); }

      const id = crypto.randomBytes(6).toString("hex");
      const stored = `${id}.${kind.ext}`;
      await fsp.rename(file.path, path.join(GALLERY_DIR, stored));
      const item = await gallery.add({ id, file: stored, type: kind.kind, title: String(req.body.title || "").trim().slice(0, 80) || "Untitled", style, artist, createdAt: new Date().toISOString() });
      res.status(201).json({ item: publicItem(item) });
    } catch (err) {
      console.error("Gallery upload error:", err.message);
      await discard();
      res.status(500).json({ error: "Could not save the upload." });
    }
  }
);

router.delete("/admin/gallery/:id", requireAdmin, async (req, res) => {
  try {
    if (!/^[a-f0-9]{12}$/.test(req.params.id)) return res.status(400).json({ error: "Invalid id." });
    const item = await gallery.remove(req.params.id);
    if (!item) return res.status(404).json({ error: "Item not found." });
    await fsp.unlink(path.join(GALLERY_DIR, item.file)).catch(() => {});
    res.json({ ok: true });
  } catch (err) {
    console.error("Gallery delete error:", err.message);
    res.status(500).json({ error: "Could not delete the item." });
  }
});

module.exports = router;
