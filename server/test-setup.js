// Run with:  npm run test-setup
// Checks .env, Google Calendar access and email sending, one at a time.
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env") });
const { google } = require("googleapis");

const ok = (m) => console.log("  OK   ", m);
const bad = (m) => console.log("  FAIL ", m);
const hint = (m) => console.log("        ->", m);

async function envCheck() {
  console.log("\n1) .env values");
  let good = true;
  const mailKeys = process.env.EMAIL_RELAY_URL ? ["EMAIL_RELAY_URL", "EMAIL_RELAY_TOKEN"] : ["SMTP_HOST", "SMTP_USER", "SMTP_PASS"];
  for (const k of ["GOOGLE_CALENDAR_ID", "ADMIN_EMAIL", ...mailKeys, "CANCEL_SECRET"]) {
    if (process.env[k]) ok(`${k} is set`);
    else { bad(`${k} is missing`); good = false; }
  }
  for (const k of ["GOOGLE_CLIENT_ID", "ADMIN_SESSION_SECRET"]) {
    if (process.env[k]) ok(`${k} is set (admin page)`);
    else { bad(`${k} is missing (needed for the admin page)`); good = false; }
  }
  if (!process.env.ADMIN_EMAILS && !process.env.ADMIN_GOOGLE_IDS) { bad("Set ADMIN_EMAILS (or ADMIN_GOOGLE_IDS) so someone can log in to the admin page"); good = false; }
  if (!process.env.CANCEL_SECRET) hint("Generate one: node -e \"console.log(require('crypto').randomBytes(32).toString('hex'))\" then paste it as CANCEL_SECRET=... in .env");
  if (!good) hint("Open server/.env (copy of .env.example, no .txt on the end) and fill the missing values.");
  return good;
}

async function calendarCheck() {
  console.log("\n2) Google Calendar");
  let creds;
  try {
    creds = process.env.GOOGLE_SERVICE_ACCOUNT_BASE64
      ? JSON.parse(Buffer.from(process.env.GOOGLE_SERVICE_ACCOUNT_BASE64, "base64").toString("utf8"))
      : require(path.resolve(__dirname, process.env.GOOGLE_SERVICE_ACCOUNT_FILE || "./service-account.json"));
    ok(`service account file found: ${creds.client_email}`);
  } catch (e) {
    bad("could not read the service account JSON: " + e.message);
    hint("Put the downloaded key at server/service-account.json (or fix GOOGLE_SERVICE_ACCOUNT_FILE).");
    return;
  }
  const auth = new google.auth.JWT({ email: creds.client_email, key: String(creds.private_key).replace(/\\n/g, "\n"), scopes: ["https://www.googleapis.com/auth/calendar"] });
  const cal = google.calendar({ version: "v3", auth });
  const id = process.env.GOOGLE_CALENDAR_ID;
  try {
    const info = await cal.calendars.get({ calendarId: id });
    ok(`calendar found: "${info.data.summary}"`);
  } catch (e) {
    bad("cannot open the calendar: " + (e.errors?.[0]?.message || e.message));
    if (/not found/i.test(e.message)) hint(`Share the calendar with ${creds.client_email} (permission: Make changes to events) and double-check GOOGLE_CALENDAR_ID.`);
    if (/has not been used|disabled|accessNotConfigured/i.test(e.message)) hint("Enable the Google Calendar API in your Google Cloud project.");
    if (/invalid_grant|DECODER|private key/i.test(e.message)) hint("The service account key looks wrong or the computer clock is off. Download a fresh JSON key.");
    return;
  }
  try {
    const start = new Date(Date.now() + 3600e3), end = new Date(start.getTime() + 900e3);
    const ev = await cal.events.insert({ calendarId: id, requestBody: { summary: "TEST (safe to delete)", start: { dateTime: start.toISOString() }, end: { dateTime: end.toISOString() } } });
    ok("created a test event");
    await cal.events.delete({ calendarId: id, eventId: ev.data.id });
    ok("deleted the test event (calendar write access works)");
  } catch (e) {
    bad("cannot write to the calendar: " + (e.errors?.[0]?.message || e.message));
    hint("The service account needs 'Make changes to events', not just 'See all event details'.");
  }
}

async function mailCheck() {
  console.log("\n3) Email");
  const transport = require("./transport");
  if (transport.mode() === "relay") {
    ok("using the Google Apps Script email relay (works on Render's free plan)");
    try {
      await transport.sendMail({ to: process.env.ADMIN_EMAIL, replyTo: process.env.ADMIN_EMAIL, subject: "Saxon booking test email", html: "<p>If you can read this, email sending works.</p>" });
      ok(`test email sent to ${process.env.ADMIN_EMAIL} (check inbox and spam)`);
    } catch (e) {
      bad("could not send through the relay: " + e.message);
      if (/unauthorized/i.test(e.message)) hint("EMAIL_RELAY_TOKEN does not match the RELAY_TOKEN script property in Apps Script.");
      if (/Anyone|unexpected reply/i.test(e.message)) hint("In Apps Script: Deploy > Manage deployments, and make sure 'Who has access' is Anyone. Copy the URL ending in /exec.");
      if (/fetch failed|ENOTFOUND|ETIMEDOUT/i.test(e.message)) hint("Check EMAIL_RELAY_URL and your internet connection.");
    }
    return;
  }
  const tx = transport.smtpTransport();
  try {
    await tx.verify();
    ok("logged in to the mail server");
  } catch (e) {
    bad("mail login failed: " + e.message);
    if (/Invalid login|535|Username and Password/i.test(e.message)) hint("Use a Gmail APP PASSWORD (not your normal password). 2-step verification must be on: myaccount.google.com/apppasswords");
    if (/ECONNREFUSED|ETIMEDOUT|ENOTFOUND/i.test(e.message)) hint("Check SMTP_HOST/SMTP_PORT, and that your network or antivirus is not blocking port 465. (Render's free plan blocks SMTP: use EMAIL_RELAY_URL there.)");
    return;
  }
  try {
    await tx.sendMail({ from: process.env.SMTP_USER, to: process.env.ADMIN_EMAIL, subject: "Saxon booking test email", text: "If you can read this, email sending works." });
    ok(`test email sent to ${process.env.ADMIN_EMAIL} (check inbox and spam)`);
  } catch (e) {
    bad("could not send: " + e.message);
  }
}

async function storageCheck() {
  console.log("\n4) File storage");
  if (!process.env.CLOUDINARY_URL) {
    ok("no CLOUDINARY_URL, so files are kept on this computer's disk (fine for testing)");
    hint("On Render's free plan you MUST set CLOUDINARY_URL, or uploads vanish on every restart.");
    return;
  }
  const fs = require("fs"), os = require("os"), path = require("path");
  let cloudinary, store;
  try {
    cloudinary = require("cloudinary").v2;
    store = require("./store-cloud");
  } catch (e) {
    bad("CLOUDINARY_URL is not valid: " + e.message);
    hint("It must look exactly like: cloudinary://API_KEY:API_SECRET@CLOUD_NAME   (copy it from Cloudinary > Settings > API Keys)");
    return;
  }
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
  const cleanup = [];
  try {
    await store.writeDoc("setup-test", { ok: true });
    cleanup.push(() => cloudinary.uploader.destroy("saxon/data/setup-test.json", { resource_type: "raw", invalidate: true }));
    const doc = await store.readDoc("setup-test");
    if (doc?.ok) ok("saved a data file to Cloudinary and read it back"); else bad("data file did not read back correctly");

    const tmp = path.join(os.tmpdir(), "saxon-setup-test.png");
    fs.writeFileSync(tmp, png);
    const saved = await store.saveMedia("gallery", "setup-test", tmp, { kind: "image", ext: "png" });
    cleanup.push(() => store.removeMedia("gallery", saved));
    const pic = await fetch(saved.url);
    if (pic.ok) ok("uploaded a test photo and opened it from its public address"); else bad(`uploaded photo could not be opened (HTTP ${pic.status})`);

    await store.saveRef("SETUP0", png, "png");
    cleanup.push(() => cloudinary.uploader.destroy("saxon/refs/SETUP0", { resource_type: "image", type: "authenticated", invalidate: true }));
    const priv = await store.readRef("SETUP0");
    if (priv && priv.buffer.length > 0) ok("saved a private reference picture and opened it with a signed link"); else bad("private reference picture could not be opened with a signed link");
  } catch (e) {
    bad("Cloudinary problem: " + (e.message || e));
    if (/cloud_name|Invalid.*cloud/i.test(e.message)) hint("The cloud name in CLOUDINARY_URL looks wrong.");
    if (/api_key|api_secret|Invalid.*Signature|Unknown API key|Missing credentials|Must supply|401|403/i.test(e.message)) hint("The API key or secret in CLOUDINARY_URL is wrong. Copy it again from Cloudinary > Settings > API Keys.");
    if (/ENOTFOUND|ETIMEDOUT|fetch failed/i.test(e.message)) hint("Cannot reach Cloudinary. Check your internet connection.");
  } finally {
    for (const fn of cleanup.reverse()) { try { await fn(); } catch { /* best effort */ } }
  }
}

// Run everything:  npm run test-setup      Run one part:  node test-setup.js storage   (or: env calendar email)
const want = process.argv.slice(2);
const run = (name) => want.length === 0 || want.includes(name);
(async () => {
  if (want.length === 0 || want.includes("env")) { if (!(await envCheck()) && want.length === 0) { console.log("\nDone.\n"); return; } }
  if (run("calendar")) await calendarCheck();
  if (run("email")) await mailCheck();
  if (run("storage")) await storageCheck();
  console.log("\nDone.\n");
})();
