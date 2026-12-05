const nodemailer = require("nodemailer");
const { TZ } = require("./config");

let transporter;
function getTransporter() {
  if (transporter) return transporter;
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 465),
    secure: process.env.SMTP_SECURE !== "false",
    auth: { user: process.env.SMTP_USER, pass: String(process.env.SMTP_PASS || "").replace(/\s/g, "") },
  });
  return transporter;
}

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const icsEsc = (s) => String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const icsDate = (d) => d.toISOString().replace(/[-:]|\.\d{3}/g, "");

function buildIcs({ id, summary, description, location, start, end, cancel }) {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Saxon Tattoo//Booking//EN",
    "CALSCALE:GREGORIAN",
    cancel ? "METHOD:CANCEL" : "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${id}@saxon-tattoo`,
    `DTSTAMP:${icsDate(new Date())}`,
    `DTSTART:${icsDate(start)}`,
    `DTEND:${icsDate(end)}`,
    `SEQUENCE:${cancel ? 1 : 0}`,
    cancel ? "STATUS:CANCELLED" : "STATUS:CONFIRMED",
    `SUMMARY:${icsEsc(summary)}`,
    `DESCRIPTION:${icsEsc(description)}`,
    `LOCATION:${icsEsc(location)}`,
    "BEGIN:VALARM",
    "TRIGGER:-PT1H",
    "ACTION:DISPLAY",
    "DESCRIPTION:Tattoo appointment in 1 hour",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

function googleCalendarUrl({ summary, description, location, start, end }) {
  const q = new URLSearchParams({
    action: "TEMPLATE",
    text: summary,
    dates: `${icsDate(start)}/${icsDate(end)}`,
    details: description,
    location,
    ctz: TZ,
  });
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}

const fmtWhen = (start, end) => {
  const d = start.toLocaleDateString("en-KE", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: TZ });
  const t = (x) => x.toLocaleTimeString("en-KE", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: TZ });
  return `${d}, ${t(start)} to ${t(end)}`;
};

const row = (k, v) => `<tr><td style="padding:6px 16px 6px 0;color:#777;vertical-align:top">${esc(k)}</td><td style="padding:6px 0"><strong>${esc(v)}</strong></td></tr>`;
const shell = (title, inner) => `<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:auto;color:#111">
  <div style="background:#000;color:#fff;padding:18px 24px"><span style="letter-spacing:4px;font-size:20px">${esc(process.env.STUDIO_NAME || "SAXON TATTOO")}</span></div>
  <div style="border:1px solid #e5e5e5;border-top:0;padding:24px"><h2 style="margin:0 0 16px;font-size:20px">${esc(title)}</h2>${inner}</div></div>`;

async function sendEmails(b) {
  const ics = buildIcs(b);
  const when = fmtWhen(b.start, b.end);
  const gcal = googleCalendarUrl(b);
  const from = `"${process.env.STUDIO_NAME || "Saxon Tattoo"}" <${process.env.SMTP_USER}>`;
  const tx = getTransporter();

  const details = [
    row("Reference", b.id), row("Service", b.serviceName), row("Artist", b.artistName), row("When", when),
    row("Size", b.size), b.placement && row("Placement", b.placement), row("Idea", b.idea),
    b.agreedPrice && row("Price agreed with manager", `KES ${b.agreedPrice}`),
  ].filter(Boolean).join("");

  const clientHtml = shell("Your appointment is booked", `
    <p>Hi ${esc(b.name)}, your appointment is on our calendar.</p>
    <table style="border-collapse:collapse;font-size:15px">${details}</table>
    <p style="margin:20px 0"><a href="${esc(gcal)}" style="background:#c28749;color:#000;padding:12px 18px;text-decoration:none;font-weight:bold">Add to Google Calendar</a></p>
    <p style="font-size:14px;color:#555">The attached invite works with Apple, Outlook and other calendars too. Tattoos start from KES 1,000, and your final price is the one agreed with the manager. Need to change something? Reply to this email or message us on WhatsApp.</p>
    <p style="font-size:14px"><a href="${esc(b.cancelUrl)}" style="color:#865c2f">Cancel this booking</a> <span style="color:#555">(free up to ${esc(String(process.env.CANCEL_HOURS_BEFORE || 24))} hours before your appointment)</span></p>
    <p style="font-size:14px;color:#555">Please bring a valid ID, eat beforehand and arrive on time.<br>${esc(b.location)}</p>`);

  const adminHtml = shell("New tattoo booking", `
    <table style="border-collapse:collapse;font-size:15px">${details}
      ${row("Client", b.name)}${row("Phone", b.phone)}${row("Email", b.email)}
      ${row("Reference photo", b.image ? "Attached to this email" : "None")}
    </table>
    <p style="margin:20px 0"><a href="${esc(b.eventLink || gcal)}" style="background:#c28749;color:#000;padding:12px 18px;text-decoration:none;font-weight:bold">Open in Google Calendar</a></p>
    <p style="font-size:14px;color:#555">Reply to this email to reach the client directly.</p>`);

  const imageAttachment = b.image ? [{ filename: `reference.${b.image.ext}`, content: b.image.buffer, contentType: b.image.type }] : [];

  const results = await Promise.allSettled([
    tx.sendMail({
      from, to: b.email, replyTo: process.env.ADMIN_EMAIL,
      subject: `Appointment booked: ${when}`, html: clientHtml,
      icalEvent: { filename: "appointment.ics", method: "PUBLISH", content: ics },
    }),
    tx.sendMail({
      from, to: process.env.ADMIN_EMAIL, replyTo: b.email,
      subject: `New booking: ${b.name} (${b.id})`, html: adminHtml,
      attachments: imageAttachment,
      icalEvent: { filename: "appointment.ics", method: "PUBLISH", content: ics },
    }),
  ]);
  results.forEach((r, i) => { if (r.status === "rejected") console.error(`Email to ${i === 0 ? "client" : "admin"} failed:`, r.reason?.message); });
  return { client: results[0].status === "fulfilled", admin: results[1].status === "fulfilled", gcal };
}

async function sendCancellationEmails(b) {
  const when = fmtWhen(b.start, b.end);
  const from = `"${process.env.STUDIO_NAME || "Saxon Tattoo"}" <${process.env.SMTP_USER}>`;
  const tx = getTransporter();
  const rows = [row("Reference", b.ref), row("Service", b.serviceName), row("Artist", b.artistName), row("Was booked for", when)].join("");

  const clientHtml = shell("Your appointment was cancelled", `
    <p>Hi ${esc(b.name)}, your booking has been cancelled and the time is free again.</p>
    <table style="border-collapse:collapse;font-size:15px">${rows}</table>
    <p style="margin:20px 0"><a href="${esc(b.siteUrl)}/booking" style="background:#c28749;color:#000;padding:12px 18px;text-decoration:none;font-weight:bold">Book a new time</a></p>
    <p style="font-size:14px;color:#555">We hope to see you soon. Reply to this email if you need anything.</p>`);

  const adminHtml = shell("Booking cancelled", `
    <table style="border-collapse:collapse;font-size:15px">${rows}${row("Client", b.name)}${row("Email", b.email)}${b.reason ? row("Reason", b.reason) : ""}</table>
    <p style="font-size:14px;color:#555">The calendar event has been removed.</p>`);

  const ics = buildIcs({ id: b.ref, summary: `Tattoo: ${b.serviceName}`, description: "Cancelled", location: process.env.STUDIO_LOCATION || "Saxon Tattoo", start: b.start, end: b.end, cancel: true });

  const results = await Promise.allSettled([
    tx.sendMail({ from, to: b.email, replyTo: process.env.ADMIN_EMAIL, subject: "Your appointment was cancelled", html: clientHtml, icalEvent: { filename: "cancelled.ics", method: "CANCEL", content: ics } }),
    tx.sendMail({ from, to: process.env.ADMIN_EMAIL, replyTo: b.email, subject: `Booking cancelled: ${b.name} (${b.ref})`, html: adminHtml }),
  ]);
  results.forEach((r, i) => { if (r.status === "rejected") console.error(`Cancellation email to ${i === 0 ? "client" : "admin"} failed:`, r.reason?.message); });
}

module.exports = { sendEmails, sendCancellationEmails };
