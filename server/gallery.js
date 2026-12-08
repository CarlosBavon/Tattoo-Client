const store = require("./store");

// The gallery list is one small document. It is cached in memory, and every change is saved through
// the store (disk or Cloudinary). Writes are queued so two uploads can't overwrite each other.
let cache = null;
let queue = Promise.resolve();
const lock = (fn) => {
  const run = queue.then(fn, fn);
  queue = run.catch(() => {});
  return run;
};

async function readAll() {
  if (!cache) cache = (await store.readDoc("gallery")) || [];
  return cache;
}
async function writeAll(items) {
  await store.writeDoc("gallery", items);
  cache = items;
}

const list = async () => [...(await readAll())].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
const add = (item) => lock(async () => { const all = [...(await readAll()), item]; await writeAll(all); return item; });
const remove = (id) =>
  lock(async () => {
    const all = [...(await readAll())];
    const i = all.findIndex((x) => x.id === id);
    if (i < 0) return null;
    const [item] = all.splice(i, 1);
    await writeAll(all);
    return item;
  });

module.exports = { list, add, remove };
