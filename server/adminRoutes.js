const crypto = require("crypto");
const fs = require("fs");
const fsp = fs.promises;
const path = require("path");
const express = require("express");
const multer = require("multer");
const rateLimit = require("express-rate-limit");
const { STYLES } = require("./config");
const { isAllowed, verifyGoogle, makeSession, requireAdmin } = require("./adminAuth");
const { findByRef, deleteEvent, listBookingEvents, patchPrivate } = require("./calendar");
const { sendCancellationEmails } = require("./mailer");
const { sniffMedia } = require("./media");
const gallery = require("./gallery");
const artists = require("./artists");
const { TMP_DIR } = require("./storage");
const store = require("./store");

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
  try {
    const found = await store.readRef(ref);
    if (!found) return res.status(404).json({ error: "No reference photo for this booking." });
    res.set({ "Content-Type": found.type, "Cache-Control": "private, max-age=300", "X-Content-Type-Options": "nosniff" });
    res.send(found.buffer);
  } catch (err) {
    console.error("Reference picture error:", err.message);
    res.status(502).json({ error: "Could not load the reference photo." });
  }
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
const publicItem = (i) => ({ id: i.id, type: i.type, title: i.title, style: i.style, artist: i.artist, url: i.url || `/media/${i.file}`, createdAt: i.createdAt });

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
      if (artist && !(await artists.get(artist))) { await discard(); return res.status(400).json({ error: "Invalid artist." }); }

      const id = crypto.randomBytes(6).toString("hex");
      const saved = await store.saveMedia("gallery", id, file.path, { ext: kind.ext, kind: kind.kind, type: kind.type });
      const item = await gallery.add({ id, file: saved.file, url: saved.url, resourceType: saved.resourceType, type: kind.kind, title: String(req.body.title || "").trim().slice(0, 80) || "Untitled", style, artist, createdAt: new Date().toISOString() });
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
    await store.removeMedia("gallery", item);
    res.json({ ok: true });
  } catch (err) {
    console.error("Gallery delete error:", err.message);
    res.status(500).json({ error: "Could not delete the item." });
  }
});

// ---------- artists ----------
const publicArtist = (a) => ({ id: a.id, name: a.name, role: a.role, bio: a.bio, styles: a.styles, photoUrl: a.photo ? (a.photoUrl || `/media/artists/${a.photo}`) : null });

router.get("/artists", async (_req, res) => {
  try {
    res.set("Cache-Control", "no-cache");
    res.json({ artists: (await artists.list()).map(publicArtist) });
  } catch (err) {
    console.error("Artists list error:", err.message);
    res.status(500).json({ error: "Could not load the artists." });
  }
});

const artistUpload = multer({
  storage: multer.diskStorage({ destination: TMP_DIR, filename: (_r, _f, cb) => cb(null, crypto.randomBytes(12).toString("hex")) }),
  limits: { fileSize: MAX_IMAGE / 2, files: 1 },
});
const takeArtistPhoto = (req, res, next) =>
  artistUpload.single("photo")(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.code === "LIMIT_FILE_SIZE" ? "Photo is too large. Maximum size is 5MB." : "Upload failed." });
    next();
  });

function parseArtist(b) {
  const name = String(b.name || "").trim();
  const role = String(b.role || "").trim();
  const bio = String(b.bio || "").trim();
  const styles = String(b.styles || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (name.length < 2 || name.length > 40) return { error: "Name must be 2 to 40 characters." };
  if (role.length > 60) return { error: "Role can be up to 60 characters." };
  if (bio.length > 600) return { error: "Bio can be up to 600 characters." };
  if (styles.length > 8 || styles.some((s) => s.length > 30)) return { error: "Use up to 8 styles, each up to 30 characters." };
  return { value: { name, role, bio, styles } };
}

// Checks the real file type, then stores it under a fresh random name (so a replaced photo is never cached)
async function storeArtistPhoto(file) {
  const fh = await fsp.open(file.path, "r");
  const head = Buffer.alloc(16);
  await fh.read(head, 0, 16, 0);
  await fh.close();
  const kind = sniffMedia(head);
  if (!kind || kind.kind !== "image") return { error: "Photo must be a JPG, PNG or WebP image." };
  const id = crypto.randomBytes(8).toString("hex");
  const saved = await store.saveMedia("artists", id, file.path, { ext: kind.ext, kind: "image", type: kind.type });
  return { name: saved.file, url: saved.url };
}
const dropUpload = (file) => (file ? fsp.unlink(file.path).catch(() => {}) : Promise.resolve());
const dropArtistPhoto = (name) => (name ? store.removeMedia("artists", { file: name, resourceType: "image" }) : Promise.resolve());

router.post("/admin/artists", requireAdmin, takeArtistPhoto, async (req, res) => {
  try {
    const parsed = parseArtist(req.body || {});
    if (parsed.error) { await dropUpload(req.file); return res.status(400).json({ error: parsed.error }); }
    let photo = "";
    let photoUrl = "";
    if (req.file) {
      const stored = await storeArtistPhoto(req.file);
      if (stored.error) { await dropUpload(req.file); return res.status(400).json({ error: stored.error }); }
      photo = stored.name;
      photoUrl = stored.url;
    }
    const item = await artists.add({ ...parsed.value, photo, photoUrl });
    res.status(201).json({ artist: publicArtist(item) });
  } catch (err) {
    console.error("Artist add error:", err.message);
    await dropUpload(req.file);
    res.status(500).json({ error: "Could not save the artist." });
  }
});

router.patch("/admin/artists/:id", requireAdmin, takeArtistPhoto, async (req, res) => {
  try {
    if (!/^[a-z0-9-]{1,40}$/.test(req.params.id) || !(await artists.get(req.params.id))) { await dropUpload(req.file); return res.status(404).json({ error: "Artist not found." }); }
    const parsed = parseArtist(req.body || {});
    if (parsed.error) { await dropUpload(req.file); return res.status(400).json({ error: parsed.error }); }
    const patch = { ...parsed.value };
    if (req.file) {
      const stored = await storeArtistPhoto(req.file);
      if (stored.error) { await dropUpload(req.file); return res.status(400).json({ error: stored.error }); }
      patch.photo = stored.name;
      patch.photoUrl = stored.url;
    } else if (req.body.removePhoto === "true") {
      patch.photo = "";
      patch.photoUrl = "";
    }
    const done = await artists.update(req.params.id, patch);
    if (!done) return res.status(404).json({ error: "Artist not found." });
    if (patch.photo !== undefined && patch.photo !== done.oldPhoto) await dropArtistPhoto(done.oldPhoto);
    res.json({ artist: publicArtist(done.item) });
  } catch (err) {
    console.error("Artist update error:", err.message);
    await dropUpload(req.file);
    res.status(500).json({ error: "Could not update the artist." });
  }
});

router.delete("/admin/artists/:id", requireAdmin, async (req, res) => {
  try {
    if (!/^[a-z0-9-]{1,40}$/.test(req.params.id)) return res.status(400).json({ error: "Invalid id." });
    const item = await artists.remove(req.params.id);
    if (!item) return res.status(404).json({ error: "Artist not found." });
    await dropArtistPhoto(item.photo);
    res.json({ ok: true });
  } catch (err) {
    console.error("Artist delete error:", err.message);
    res.status(500).json({ error: "Could not delete the artist." });
  }
});

module.exports = router;
