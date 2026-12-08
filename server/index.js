const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env") });
const crypto = require("crypto");
const fs = require("fs");
const { GALLERY_DIR, ARTISTS_DIR } = require("./storage");
const store = require("./store");
const artistStore = require("./artists");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const multer = require("multer");
const { SERVICES, SLOT_TIMES, SIZES, CLOSE_HOUR, startOf, closingOf } = require("./config");
const { takenSlots, isFree, createEvent, getEvent, deleteEvent, findByRef } = require("./calendar");
const { makeToken, readToken } = require("./token");
const { sendEmails, sendCancellationEmails } = require("./mailer");

const app = express();
app.set("trust proxy", 1);
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
// Website addresses allowed to talk to this server. Trailing slashes and blanks are ignored, so
// "https://site.com/" and "https://site.com" both work.
const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:3000").split(",").map((o) => o.trim().replace(/\/+$/, "")).filter(Boolean);
app.use(cors({ origin: allowedOrigins, methods: ["GET", "POST", "PATCH", "DELETE"] }));
app.use(express.json({ limit: "10kb" }));
app.use("/api/", rateLimit({ windowMs: 15 * 60 * 1000, limit: 600, standardHeaders: true, legacyHeaders: false }));
const bookingLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false });

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } });
const handleUpload = (req, res, next) =>
  upload.single("reference")(req, res, (err) => {
    if (err) return res.status(400).json({ field: "file", error: err.code === "LIMIT_FILE_SIZE" ? "Image is too large. Maximum size is 5MB." : "The image could not be uploaded." });
    next();
  });

// Check the real file signature, not just the filename the browser claims
function sniffImage(buf) {
  if (!buf || buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: "jpg", type: "image/jpeg" };
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { ext: "png", type: "image/png" };
  if (buf.subarray(0, 4).toString() === "RIFF" && buf.subarray(8, 12).toString() === "WEBP") return { ext: "webp", type: "image/webp" };
  return null;
}

const PHONE = /^(?:\+?254|0)?[17]\d{8}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function validate(b, artistNames) {
  const fail = (field, error) => ({ field, error });
  if (!SERVICES[b.service]) return fail("service", "Choose a valid service.");
  if (b.artist !== "any" && !artistNames[b.artist]) return fail("artist", "Choose a valid artist.");
  if (!DATE.test(b.date || "") || Number.isNaN(startOf(b.date, "12:00").getTime())) return fail("date", "Choose a valid date.");
  if (!SLOT_TIMES.includes(b.time)) return fail("time", "Choose a valid start time.");
  const start = startOf(b.date, b.time);
  if (start <= new Date()) return fail("time", "That time has already passed. Pick a later slot.");
  if (new Date(`${b.date}T12:00:00+03:00`).getUTCDay() === 0) return fail("date", "We are closed on Sundays.");
  if (!SIZES.includes(b.size)) return fail("size", "Choose a size.");
  if ((b.idea || "").trim().length < 10) return fail("idea", "Describe your idea in a few words.");
  if ((b.idea || "").length > 1500 || (b.placement || "").length > 120) return fail("idea", "Your text is too long.");
  if ((b.name || "").trim().length < 2 || b.name.length > 80) return fail("name", "Enter your name.");
  if (!PHONE.test((b.phone || "").replace(/[\s-]/g, ""))) return fail("phone", "Enter a valid Kenyan phone number.");
  if (!EMAIL.test(b.email || "") || b.email.length > 120) return fail("email", "Enter a valid email address.");
  if (b.adult !== "true") return fail("adult", "You must be 18 or older to book.");
  if (b.priceAck !== "true") return fail("priceAck", "Please confirm you have discussed the price with the manager.");
  if (b.agreedPrice && !/^\d{3,7}$/.test(b.agreedPrice)) return fail("agreedPrice", "Enter the agreed price as a number, e.g. 5000.");
  return null;
}

app.get("/api/health", (_req, res) => res.json({ ok: true }));

app.get("/api/availability", async (req, res) => {
  const date = String(req.query.date || "");
  if (!DATE.test(date)) return res.status(400).json({ error: "Invalid date." });
  try {
    res.json({ taken: await takenSlots(date) });
  } catch (err) {
    console.error("Availability error:", err.message);
    res.status(503).json({ error: "Availability is unavailable right now." });
  }
});

app.post("/api/bookings", bookingLimiter, handleUpload, async (req, res) => {
  if (!process.env.CANCEL_SECRET) {
    console.error("CANCEL_SECRET is missing in .env, so bookings are disabled.");
    return res.status(500).json({ error: "Booking is not set up yet. Please message us on WhatsApp." });
  }
  const b = req.body || {};
  if (b.fax) return res.status(400).json({ error: "Your browser filled a hidden field. Refresh the page and try again." }); // honeypot

  const artistNames = await artistStore.nameMap();
  const problem = validate(b, artistNames);
  if (problem) return res.status(400).json(problem);

  let image = null;
  if (req.file) {
    const kind = sniffImage(req.file.buffer);
    if (!kind) return res.status(400).json({ field: "file", error: "Upload a JPG, PNG or WebP image." });
    image = { ...kind, buffer: req.file.buffer };
  }

  const service = SERVICES[b.service];
  const start = startOf(b.date, b.time);
  const end = new Date(start.getTime() + service.minutes * 60000);
  if (end > closingOf(b.date)) {
    return res.status(400).json({ field: "time", error: `This service takes about ${service.minutes / 60} hours and would run past closing at ${CLOSE_HOUR - 12} PM. Pick an earlier start.` });
  }

  try {
    if (!(await isFree(start, end))) {
      return res.status(409).json({ field: "time", error: "Sorry, that time was just taken. Please pick another slot." });
    }

    const id = crypto.randomBytes(3).toString("hex").toUpperCase();
    const booking = {
      id, start, end, image,
      serviceName: service.name, artistName: b.artist === "any" ? "Any available artist" : artistNames[b.artist],
      name: b.name.trim(), phone: b.phone.trim(), email: b.email.trim(),
      size: b.size, placement: (b.placement || "").trim(), idea: b.idea.trim(),
      agreedPrice: b.agreedPrice || "",
      location: process.env.STUDIO_LOCATION || "Saxon Tattoo",
    };
    booking.summary = `Tattoo: ${booking.serviceName} (${booking.name})`;
    booking.description = [
      `Ref: ${id}`, `Artist: ${booking.artistName}`, `Client: ${booking.name}`, `Phone: ${booking.phone}`, `Email: ${booking.email}`,
      `Size: ${booking.size}`, booking.placement && `Placement: ${booking.placement}`, `Idea: ${booking.idea}`,
      booking.agreedPrice && `Agreed price: KES ${booking.agreedPrice}`,
    ].filter(Boolean).join("\n");

    const event = await createEvent({
      summary: booking.summary, description: booking.description, location: booking.location, start, end,
      privateProps: {
        ref: id, status: "booked", clientName: booking.name, clientEmail: booking.email.toLowerCase(), clientPhone: booking.phone,
        service: booking.serviceName, artist: booking.artistName, size: booking.size, placement: booking.placement.slice(0, 120),
        idea: booking.idea.slice(0, 900), agreedPrice: booking.agreedPrice, refImg: image ? `${id}.${image.ext}` : "",
      },
    });
    booking.eventLink = event.htmlLink;
    if (image) {
      try { await store.saveRef(id, image.buffer, image.ext); }
      catch (e) { console.error("Could not save reference image:", e.message); }
    }
    booking.cancelToken = makeToken(event.id);
    booking.cancelUrl = `${SITE()}/cancel?t=${booking.cancelToken}`;

    let emails = { client: false, admin: false, gcal: undefined };
    try {
      emails = await sendEmails(booking);
    } catch (err) {
      console.error("Email error:", err.message);
    }

    res.status(201).json({
      ok: true, id,
      when: { start: start.toISOString(), end: end.toISOString() },
      emails: { client: emails.client, admin: emails.admin },
      calendarUrl: emails.gcal,
      cancelToken: booking.cancelToken,
    });
  } catch (err) {
    console.error("Booking error:", err.message, err.errors || "");
    res.status(502).json({ error: "We could not reserve that time right now. Please try again or message us on WhatsApp." });
  }
});

// ---------- gallery files + admin API ----------
const staticOpts = { maxAge: "7d", index: false, setHeaders: (r) => r.set("X-Content-Type-Options", "nosniff") };
app.use("/media/artists", express.static(ARTISTS_DIR, staticOpts));
app.use("/media", express.static(GALLERY_DIR, { maxAge: "7d", index: false, setHeaders: (r) => r.set("X-Content-Type-Options", "nosniff") }));
app.use("/api", require("./adminRoutes"));

// ---------- cancel a booking ----------
const SITE = () => (process.env.SITE_URL || (process.env.CLIENT_URL || "http://localhost:3000").split(",")[0]).trim().replace(/\/$/, "");
const CANCEL_HOURS = () => Number(process.env.CANCEL_HOURS_BEFORE || 24);
const GENERIC_NOT_FOUND = "We could not find a booking with those details.";

async function loadByToken(t) {
  const id = readToken(t);
  if (!id) return { status: 400, error: "This cancel link is not valid." };
  const ev = await getEvent(id);
  if (!ev || ev.status === "cancelled") return { status: 404, error: "This booking was already cancelled or can't be found." };
  return { id, ev, priv: ev.extendedProperties?.private || {}, start: new Date(ev.start.dateTime), end: new Date(ev.end.dateTime) };
}

app.get("/api/bookings/lookup", async (req, res) => {
  try {
    const r = await loadByToken(String(req.query.t || ""));
    if (r.error) return res.status(r.status).json({ error: r.error });
    const hoursLeft = (r.start.getTime() - Date.now()) / 3600000;
    res.json({
      ref: r.priv.ref, name: r.priv.clientName, service: r.priv.service, artist: r.priv.artist,
      start: r.start.toISOString(), end: r.end.toISOString(),
      past: hoursLeft <= 0, canCancel: hoursLeft >= CANCEL_HOURS(), cancelHours: CANCEL_HOURS(),
    });
  } catch (err) {
    console.error("Lookup error:", err.message);
    res.status(502).json({ error: "We could not load your booking right now. Please try again." });
  }
});

app.post("/api/bookings/cancel", async (req, res) => {
  try {
    const r = await loadByToken(String(req.body?.t || ""));
    if (r.error) return res.status(r.status).json({ error: r.error });
    const hoursLeft = (r.start.getTime() - Date.now()) / 3600000;
    if (hoursLeft <= 0) return res.status(400).json({ error: "This appointment has already passed." });
    if (hoursLeft < CANCEL_HOURS()) {
      return res.status(403).json({ tooLate: true, error: `Bookings can only be cancelled online at least ${CANCEL_HOURS()} hours before. Please message us on WhatsApp.` });
    }
    await deleteEvent(r.id);
    sendCancellationEmails({
      ref: r.priv.ref, name: r.priv.clientName || "there", email: r.priv.clientEmail,
      serviceName: r.priv.service, artistName: r.priv.artist, start: r.start, end: r.end,
      reason: String(req.body?.reason || "").trim().slice(0, 500), siteUrl: SITE(),
    }).catch((e) => console.error("Cancellation email error:", e.message));
    res.json({ ok: true });
  } catch (err) {
    console.error("Cancel error:", err.message);
    res.status(502).json({ error: "We could not cancel right now. Please try again or message us on WhatsApp." });
  }
});

// Lost your email? Reference code + email address gets you back to your booking
const findLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false });
app.post("/api/bookings/find", findLimiter, async (req, res) => {
  try {
    const ref = String(req.body?.ref || "").trim().toUpperCase();
    const email = String(req.body?.email || "").trim().toLowerCase();
    if (!/^[A-F0-9]{6}$/.test(ref) || !EMAIL.test(email)) return res.status(404).json({ error: GENERIC_NOT_FOUND });
    const ev = await findByRef(ref);
    if (!ev || (ev.extendedProperties?.private?.clientEmail || "") !== email) return res.status(404).json({ error: GENERIC_NOT_FOUND });
    res.json({ token: makeToken(ev.id) });
  } catch (err) {
    console.error("Find error:", err.message);
    res.status(502).json({ error: "We could not look that up right now. Please try again." });
  }
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: "Something went wrong." });
});

const port = process.env.PORT || 5000;
const needed = ["GOOGLE_CALENDAR_ID", "ADMIN_EMAIL", "CANCEL_SECRET", "GOOGLE_CLIENT_ID", "ADMIN_SESSION_SECRET", ...(process.env.EMAIL_RELAY_URL ? ["EMAIL_RELAY_TOKEN"] : ["SMTP_USER", "SMTP_PASS"])];
const missing = needed.filter((k) => !process.env[k]);
if (missing.length) console.warn("WARNING: missing in .env:", missing.join(", "));
app.listen(port, () => {
  console.log(`Booking server running on port ${port}`);
  console.log(`Allowed website origins: ${allowedOrigins.join(", ")}`);
  console.log(`Storage: ${store.mode} | Email: ${require("./transport").mode()}`);
  // Render sets RENDER=true. These two mistakes silently lose data / emails on its free plan, so shout about them.
  if (process.env.RENDER && !process.env.CLOUDINARY_URL) console.warn("WARNING: on Render without CLOUDINARY_URL. Uploads and the artist/gallery lists will be LOST on every restart.");
  if (process.env.RENDER && !process.env.EMAIL_RELAY_URL) console.warn("WARNING: on Render without EMAIL_RELAY_URL. The free plan blocks SMTP, so booking emails will fail.");
});
