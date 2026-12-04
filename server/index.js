require("dotenv").config();
const crypto = require("crypto");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const multer = require("multer");
const { SERVICES, ARTISTS, SLOT_TIMES, SIZES, CLOSE_HOUR, startOf, closingOf } = require("./config");
const { takenSlots, isFree, createEvent } = require("./calendar");
const { sendEmails } = require("./mailer");

const app = express();
app.set("trust proxy", 1);
app.use(helmet());
app.use(cors({ origin: (process.env.CLIENT_URL || "http://localhost:3000").split(",").map((s) => s.trim()), methods: ["GET", "POST"] }));
app.use(express.json({ limit: "10kb" }));
app.use("/api/", rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false }));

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

function validate(b) {
  const fail = (field, error) => ({ field, error });
  if (!SERVICES[b.service]) return fail("service", "Choose a valid service.");
  if (!ARTISTS[b.artist]) return fail("artist", "Choose a valid artist.");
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

app.post("/api/bookings", handleUpload, async (req, res) => {
  const b = req.body || {};
  if (b.website) return res.status(201).json({ ok: true }); // honeypot: bots fill this in

  const problem = validate(b);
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
      serviceName: service.name, artistName: ARTISTS[b.artist],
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

    const event = await createEvent({ summary: booking.summary, description: booking.description, location: booking.location, start, end });
    booking.eventLink = event.htmlLink;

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
    });
  } catch (err) {
    console.error("Booking error:", err.message);
    res.status(502).json({ error: "We could not reserve that time right now. Please try again or message us on WhatsApp." });
  }
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: "Something went wrong." });
});

const port = process.env.PORT || 5000;
app.listen(port, () => console.log(`Booking server running on port ${port}`));
