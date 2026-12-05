// Keep these ids in sync with src/data/siteData.js on the website.
const TZ = "Africa/Nairobi";
const UTC_OFFSET = "+03:00"; // Kenya has no daylight saving
const OPEN_HOUR = 10;
const CLOSE_HOUR = 20;

const SERVICES = {
  custom: { name: "Custom tattoo", minutes: 180 },
  "fine-line": { name: "Fine line", minutes: 90 },
  realism: { name: "Black & grey realism", minutes: 240 },
  "cover-up": { name: "Cover-up", minutes: 240 },
  flash: { name: "Flash design", minutes: 90 },
  "touch-up": { name: "Touch-up", minutes: 60 },
};

const ARTISTS = {
  saxon: "Saxon",
  amani: "Amani",
  kito: "Kito",
  zuri: "Zuri",
  any: "Any available artist",
};

const STYLES = ["Fine line", "Realism", "Blackwork", "Traditional", "Lettering", "Cover-up"];
const SLOT_TIMES = ["10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00", "18:00"];
const SIZES = ["Small (palm size or less)", "Medium (hand to forearm)", "Large (half sleeve or bigger)", "Not sure yet"];

const startOf = (date, time) => new Date(`${date}T${time}:00${UTC_OFFSET}`);
const closingOf = (date) => new Date(`${date}T${String(CLOSE_HOUR).padStart(2, "0")}:00:00${UTC_OFFSET}`);
const overlaps = (aStart, aEnd, bStart, bEnd) => aStart < bEnd && aEnd > bStart;

module.exports = { STYLES, TZ, UTC_OFFSET, OPEN_HOUR, CLOSE_HOUR, SERVICES, ARTISTS, SLOT_TIMES, SIZES, startOf, closingOf, overlaps };
