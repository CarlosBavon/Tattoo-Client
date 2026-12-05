const path = require("path");
const { google } = require("googleapis");
const { TZ, UTC_OFFSET, SLOT_TIMES, startOf, overlaps } = require("./config");

let client;
function getCalendar() {
  if (client) return client;
  let creds;
  if (process.env.GOOGLE_SERVICE_ACCOUNT_BASE64) {
    creds = JSON.parse(Buffer.from(process.env.GOOGLE_SERVICE_ACCOUNT_BASE64, "base64").toString("utf8"));
  } else {
    creds = require(path.resolve(__dirname, process.env.GOOGLE_SERVICE_ACCOUNT_FILE || "./service-account.json"));
  }
  const auth = new google.auth.JWT({
    email: creds.client_email,
    key: String(creds.private_key).replace(/\\n/g, "\n"),
    scopes: ["https://www.googleapis.com/auth/calendar"],
  });
  client = google.calendar({ version: "v3", auth });
  return client;
}

const calendarId = () => process.env.GOOGLE_CALENDAR_ID;

async function getBusy(timeMin, timeMax) {
  const res = await getCalendar().freebusy.query({
    requestBody: { timeMin: timeMin.toISOString(), timeMax: timeMax.toISOString(), timeZone: TZ, items: [{ id: calendarId() }] },
  });
  const busy = res.data.calendars?.[calendarId()]?.busy || [];
  return busy.map((b) => ({ start: new Date(b.start), end: new Date(b.end) }));
}

// Returns slot times (e.g. "14:00") that already have something booked
async function takenSlots(date) {
  const dayStart = new Date(`${date}T00:00:00${UTC_OFFSET}`);
  const dayEnd = new Date(`${date}T23:59:59${UTC_OFFSET}`);
  const busy = await getBusy(dayStart, dayEnd);
  return SLOT_TIMES.filter((t) => {
    const s = startOf(date, t);
    const e = new Date(s.getTime() + 60 * 60000);
    return busy.some((b) => overlaps(s, e, b.start, b.end));
  });
}

async function isFree(start, end) {
  const busy = await getBusy(start, end);
  return !busy.some((b) => overlaps(start, end, b.start, b.end));
}

async function createEvent({ summary, description, location, start, end, privateProps }) {
  const res = await getCalendar().events.insert({
    calendarId: calendarId(),
    requestBody: {
      summary,
      description,
      location,
      extendedProperties: { private: privateProps || {} },
      start: { dateTime: start.toISOString(), timeZone: TZ },
      end: { dateTime: end.toISOString(), timeZone: TZ },
      reminders: { useDefault: false, overrides: [{ method: "popup", minutes: 60 }] },
    },
  });
  return res.data;
}

async function getEvent(id) {
  try {
    const r = await getCalendar().events.get({ calendarId: calendarId(), eventId: id });
    return r.data;
  } catch (e) {
    if (e.code === 404 || e.code === 410) return null;
    throw e;
  }
}

async function deleteEvent(id) {
  try {
    await getCalendar().events.delete({ calendarId: calendarId(), eventId: id });
  } catch (e) {
    if (e.code === 404 || e.code === 410) return;
    throw e;
  }
}

async function findByRef(ref, sinceDays = 1) {
  const r = await getCalendar().events.list({
    calendarId: calendarId(),
    privateExtendedProperty: `ref=${ref}`,
    timeMin: new Date(Date.now() - sinceDays * 86400000).toISOString(),
    maxResults: 5,
    singleEvents: true,
  });
  return (r.data.items || []).find((e) => e.status !== "cancelled") || null;
}

async function listBookingEvents(timeMin, timeMax) {
  const r = await getCalendar().events.list({
    calendarId: calendarId(),
    timeMin: timeMin.toISOString(),
    timeMax: timeMax.toISOString(),
    singleEvents: true,
    orderBy: "startTime",
    maxResults: 250,
  });
  return (r.data.items || []).filter((e) => e.status !== "cancelled" && e.extendedProperties?.private?.ref);
}

async function patchPrivate(eventId, props) {
  await getCalendar().events.patch({ calendarId: calendarId(), eventId, requestBody: { extendedProperties: { private: props } } });
}

module.exports = { takenSlots, isFree, createEvent, getEvent, deleteEvent, findByRef, listBookingEvents, patchPrivate };
