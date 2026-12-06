const fs = require("fs/promises");
const { ARTISTS_JSON } = require("./storage");

// First run only: the artists the site started with. After that the admin page owns this list.
const DEFAULTS = [
  { id: "saxon", name: "Saxon", role: "Owner & lead artist", styles: ["Blackwork", "Lettering", "Cover-up"], bio: "Bold, high-contrast pieces built to age well. Saxon runs the studio and takes on the bigger custom projects.", photo: "" },
  { id: "amani", name: "Amani", role: "Fine line artist", styles: ["Fine line", "Minimal", "Botanical"], bio: "Delicate single-needle work, small symbols and flowing botanical pieces with clean, even lines.", photo: "" },
  { id: "kito", name: "Kito", role: "Realism artist", styles: ["Black & grey realism", "Portraits"], bio: "Smooth shading and sharp detail for portraits, animals and memorial pieces.", photo: "" },
  { id: "zuri", name: "Zuri", role: "Traditional & colour", styles: ["Traditional", "Colour", "Flash"], bio: "Heavy outlines and saturated colour. Zuri also keeps a rotating sheet of ready-to-tattoo flash designs.", photo: "" },
];

let queue = Promise.resolve();
const lock = (fn) => {
  const run = queue.then(fn, fn);
  queue = run.catch(() => {});
  return run;
};

async function writeAll(items) {
  const tmp = `${ARTISTS_JSON}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(items, null, 2));
  await fs.rename(tmp, ARTISTS_JSON);
}
async function readAll() {
  try {
    return JSON.parse(await fs.readFile(ARTISTS_JSON, "utf8"));
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
    const seeded = DEFAULTS.map((a) => ({ ...a, styles: [...a.styles], createdAt: new Date().toISOString() }));
    await writeAll(seeded);
    return seeded;
  }
}

const slug = (name) => name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30) || "artist";

const list = () => readAll();
const get = async (id) => (await readAll()).find((a) => a.id === id) || null;
const nameMap = async () => Object.fromEntries((await readAll()).map((a) => [a.id, a.name]));

const add = (data) =>
  lock(async () => {
    const all = await readAll();
    let id = slug(data.name), n = 2;
    while (all.some((a) => a.id === id)) id = `${slug(data.name)}-${n++}`;
    const item = { id, ...data, createdAt: new Date().toISOString() };
    all.push(item);
    await writeAll(all);
    return item;
  });

// Returns the updated artist and the photo file that was replaced (so it can be deleted)
const update = (id, patch) =>
  lock(async () => {
    const all = await readAll();
    const i = all.findIndex((a) => a.id === id);
    if (i < 0) return null;
    const oldPhoto = all[i].photo;
    all[i] = { ...all[i], ...patch };
    await writeAll(all);
    return { item: all[i], oldPhoto };
  });

const remove = (id) =>
  lock(async () => {
    const all = await readAll();
    const i = all.findIndex((a) => a.id === id);
    if (i < 0) return null;
    const [item] = all.splice(i, 1);
    await writeAll(all);
    return item;
  });

module.exports = { list, get, nameMap, add, update, remove };
