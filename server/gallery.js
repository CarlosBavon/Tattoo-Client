const fs = require("fs/promises");
const { GALLERY_JSON } = require("./storage");

// Tiny JSON "database". Writes are queued so two uploads can't overwrite each other.
let queue = Promise.resolve();
const lock = (fn) => {
  const run = queue.then(fn, fn);
  queue = run.catch(() => {});
  return run;
};

async function readAll() {
  try {
    return JSON.parse(await fs.readFile(GALLERY_JSON, "utf8"));
  } catch (e) {
    if (e.code === "ENOENT") return [];
    throw e;
  }
}
async function writeAll(items) {
  const tmp = `${GALLERY_JSON}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(items, null, 2));
  await fs.rename(tmp, GALLERY_JSON);
}

const list = async () => (await readAll()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
const add = (item) => lock(async () => { const all = await readAll(); all.push(item); await writeAll(all); return item; });
const remove = (id) =>
  lock(async () => {
    const all = await readAll();
    const i = all.findIndex((x) => x.id === id);
    if (i < 0) return null;
    const [item] = all.splice(i, 1);
    await writeAll(all);
    return item;
  });

module.exports = { list, add, remove };
