// Files and data kept on the server's own disk. Used on your computer, or on a host with a persistent disk.
const fsp = require("fs/promises");
const path = require("path");
const { DATA_DIR, GALLERY_DIR, ARTISTS_DIR, REFS_DIR } = require("./storage");

const dirs = { gallery: GALLERY_DIR, artists: ARTISTS_DIR };
const urlFor = (folder, name) => (folder === "gallery" ? `/media/${name}` : `/media/${folder}/${name}`);
const docPath = (name) => path.join(DATA_DIR, `${name}.json`);

module.exports = {
  mode: "disk",

  // small JSON documents (the artist list and the gallery list)
  async readDoc(name) {
    try {
      return JSON.parse(await fsp.readFile(docPath(name), "utf8"));
    } catch (e) {
      if (e.code === "ENOENT") return null;
      throw e;
    }
  },
  async writeDoc(name, data) {
    const tmp = `${docPath(name)}.tmp`;
    await fsp.writeFile(tmp, JSON.stringify(data, null, 2));
    await fsp.rename(tmp, docPath(name));
  },

  // public photos and videos (gallery, artist portraits)
  async saveMedia(folder, id, tmpPath, { ext }) {
    const file = `${id}.${ext}`;
    await fsp.rename(tmpPath, path.join(dirs[folder], file));
    return { file, url: urlFor(folder, file), resourceType: null };
  },
  async removeMedia(folder, rec) {
    if (rec?.file) await fsp.unlink(path.join(dirs[folder], rec.file)).catch(() => {});
  },

  // private client reference pictures (admin only)
  async saveRef(ref, buffer, ext) {
    await fsp.writeFile(path.join(REFS_DIR, `${ref}.${ext}`), buffer);
  },
  async readRef(ref) {
    for (const ext of ["jpg", "png", "webp"]) {
      try {
        const buffer = await fsp.readFile(path.join(REFS_DIR, `${ref}.${ext}`));
        return { buffer, type: `image/${ext === "jpg" ? "jpeg" : ext}` };
      } catch { /* try the next extension */ }
    }
    return null;
  },
};
