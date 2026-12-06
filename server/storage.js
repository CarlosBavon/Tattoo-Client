const fs = require("fs");
const path = require("path");

// Everything the admin uploads lives under DATA_DIR. On a host with a persistent disk, point DATA_DIR at it.
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, "data"));
const GALLERY_DIR = path.join(DATA_DIR, "gallery"); // public: served at /media
const REFS_DIR = path.join(DATA_DIR, "refs"); // private: client reference photos, admin only
const ARTISTS_DIR = path.join(DATA_DIR, "artists"); // public: served at /media/artists
const TMP_DIR = path.join(DATA_DIR, "tmp");
const GALLERY_JSON = path.join(DATA_DIR, "gallery.json");
const ARTISTS_JSON = path.join(DATA_DIR, "artists.json");

for (const d of [GALLERY_DIR, REFS_DIR, ARTISTS_DIR, TMP_DIR]) fs.mkdirSync(d, { recursive: true });

module.exports = { DATA_DIR, GALLERY_DIR, REFS_DIR, ARTISTS_DIR, TMP_DIR, GALLERY_JSON, ARTISTS_JSON };
