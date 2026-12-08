// Sends an email either through a Google Apps Script relay (works on Render's free plan, which blocks SMTP)
// or through normal SMTP (your computer, or a paid host). Set EMAIL_RELAY_URL to use the relay.
let smtp;
function smtpTransport() {
  if (!smtp) {
    const nodemailer = require("nodemailer");
    smtp = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 465),
      secure: process.env.SMTP_SECURE !== "false",
      auth: { user: process.env.SMTP_USER, pass: String(process.env.SMTP_PASS || "").replace(/\s/g, "") },
    });
  }
  return smtp;
}

const b64 = (c) => (Buffer.isBuffer(c) ? c : Buffer.from(String(c))).toString("base64");

async function viaRelay(m) {
  const attachments = [
    ...(m.attachments || []).map((a) => ({ filename: a.filename, mimeType: a.contentType || "application/octet-stream", base64: b64(a.content) })),
    ...(m.icalEvent ? [{ filename: m.icalEvent.filename || "invite.ics", mimeType: "text/calendar", base64: b64(m.icalEvent.content) }] : []),
  ];
  const res = await fetch(process.env.EMAIL_RELAY_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({
      token: process.env.EMAIL_RELAY_TOKEN,
      to: m.to, replyTo: m.replyTo, subject: m.subject, html: m.html,
      name: process.env.STUDIO_NAME || "Saxon Tattoo",
      attachments,
    }),
    redirect: "follow", // Apps Script answers through a redirect
    signal: AbortSignal.timeout(30000),
  });
  const text = await res.text();
  let out;
  try { out = JSON.parse(text); } catch {
    throw new Error("The email relay gave an unexpected reply. Check that the Apps Script web app is deployed with access set to 'Anyone'.");
  }
  if (!out.ok) throw new Error(`Email relay refused the message: ${out.error}`);
}

const sendMail = (m) => (process.env.EMAIL_RELAY_URL ? viaRelay(m) : smtpTransport().sendMail(m));
const mode = () => (process.env.EMAIL_RELAY_URL ? "relay" : "smtp");

module.exports = { sendMail, mode, smtpTransport };
