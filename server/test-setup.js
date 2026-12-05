// Run with:  npm run test-setup
// Checks .env, Google Calendar access and email sending, one at a time.
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env") });
const { google } = require("googleapis");
const nodemailer = require("nodemailer");

const ok = (m) => console.log("  OK   ", m);
const bad = (m) => console.log("  FAIL ", m);
const hint = (m) => console.log("        ->", m);

async function envCheck() {
  console.log("\n1) .env values");
  let good = true;
  for (const k of ["GOOGLE_CALENDAR_ID", "ADMIN_EMAIL", "SMTP_HOST", "SMTP_USER", "SMTP_PASS", "CANCEL_SECRET"]) {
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
  const tx = nodemailer.createTransport({
    host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT || 465), secure: process.env.SMTP_SECURE !== "false",
    auth: { user: process.env.SMTP_USER, pass: String(process.env.SMTP_PASS || "").replace(/\s/g, "") },
  });
  try {
    await tx.verify();
    ok("logged in to the mail server");
  } catch (e) {
    bad("mail login failed: " + e.message);
    if (/Invalid login|535|Username and Password/i.test(e.message)) hint("Use a Gmail APP PASSWORD (not your normal password). 2-step verification must be on: myaccount.google.com/apppasswords");
    if (/ECONNREFUSED|ETIMEDOUT|ENOTFOUND/i.test(e.message)) hint("Check SMTP_HOST/SMTP_PORT, and that your network or antivirus is not blocking port 465.");
    return;
  }
  try {
    await tx.sendMail({ from: process.env.SMTP_USER, to: process.env.ADMIN_EMAIL, subject: "Saxon booking test email", text: "If you can read this, email sending works." });
    ok(`test email sent to ${process.env.ADMIN_EMAIL} (check inbox and spam)`);
  } catch (e) {
    bad("could not send: " + e.message);
  }
}

(async () => {
  if (await envCheck()) { await calendarCheck(); await mailCheck(); }
  console.log("\nDone.\n");
})();
