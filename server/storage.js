const fs = require("fs");
const path = require("path");

// Everything the admin uploads lives under DATA_DIR. On a host with a persistent disk, point DATA_DIR at it.
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, "data"));
const GALLERY_DIR = path.join(DATA_DIR, "gallery"); // public: served at /media
const REFS_DIR = path.join(DATA_DIR, "refs"); // private: client reference photos, admin only
const TMP_DIR = path.join(DATA_DIR, "tmp");
const GALLERY_JSON = path.join(DATA_DIR, "gallery.json");

for (const d of [GALLERY_DIR, REFS_DIR, TMP_DIR]) fs.mkdirSync(d, { recursive: true });

module.exports = { DATA_DIR, GALLERY_DIR, REFS_DIR, TMP_DIR, GALLERY_JSON };
