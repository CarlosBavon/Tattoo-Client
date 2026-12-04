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
    creds = require(path.resolve(process.env.GOOGLE_SERVICE_ACCOUNT_FILE || "./service-account.json"));
  }
  const auth = new google.auth.JWT({
    email: creds.client_email,
    key: creds.private_key,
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

async function createEvent({ summary, description, location, start, end }) {
  const res = await getCalendar().events.insert({
    calendarId: calendarId(),
    requestBody: {
      summary,
      description,
      location,
      start: { dateTime: start.toISOString(), timeZone: TZ },
      end: { dateTime: end.toISOString(), timeZone: TZ },
      reminders: { useDefault: false, overrides: [{ method: "popup", minutes: 60 }] },
    },
  });
  return res.data;
}

module.exports = { takenSlots, isFree, createEvent };
