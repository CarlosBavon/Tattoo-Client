// Files and data kept in Cloudinary (free plan, no card). Needed on hosts whose disk is wiped on every restart,
// such as Render's free plan. Turned on by setting CLOUDINARY_URL.
const fsp = require("fs/promises");
const { v2: cloudinary } = require("cloudinary");

cloudinary.config({ secure: true }); // everything else comes from CLOUDINARY_URL

const publicId = (folder, id) => `saxon/${folder}/${id}`;

// Cloudinary reports problems as plain objects ({ error: { message, http_code } }). Turn them into real
// Errors so logs show what happened and callers can check err.http_code.
function toError(e) {
  if (e instanceof Error) return e;
  const err = new Error(e?.error?.message || e?.message || "Cloudinary request failed");
  err.http_code = e?.error?.http_code ?? e?.http_code;
  return err;
}
const guard = (fn) => async (...args) => {
  try { return await fn(...args); } catch (e) { throw toError(e); }
};

const streamUpload = (buffer, options) =>
  new Promise((resolve, reject) => cloudinary.uploader.upload_stream(options, (err, res) => (err ? reject(err) : resolve(res))).end(buffer));

// upload_large is callback based (it returns a stream, not a promise), so wrap it
const chunkedUpload = (filePath, options) =>
  new Promise((resolve, reject) => cloudinary.uploader.upload_large(filePath, options, (err, res) => (err ? reject(err) : resolve(res))));

module.exports = {
  mode: "cloud",

  // The artist and gallery lists are saved as small JSON files in Cloudinary.
  // Only a genuine "not found" counts as empty. Any other failure throws, so a network
  // hiccup can never cause the list to be overwritten with a blank one.
  readDoc: guard(async (name) => {
    let info;
    try {
      info = await cloudinary.api.resource(`saxon/data/${name}.json`, { resource_type: "raw" });
    } catch (e) {
      if ((e?.error?.http_code ?? e?.http_code) === 404) return null;
      throw e;
    }
    const resp = await fetch(info.secure_url);
    if (!resp.ok) throw new Error(`Could not download ${name}.json (HTTP ${resp.status})`);
    return resp.json();
  }),
  writeDoc: guard(async (name, data) => {
    await streamUpload(Buffer.from(JSON.stringify(data)), { resource_type: "raw", public_id: `saxon/data/${name}.json`, overwrite: true, invalidate: true });
  }),

  saveMedia: guard(async (folder, id, tmpPath, { kind }) => {
    const resourceType = kind === "video" ? "video" : "image";
    const options = { public_id: publicId(folder, id), resource_type: resourceType, overwrite: true };
    try {
      const r = kind === "video"
        ? await chunkedUpload(tmpPath, { ...options, chunk_size: 6000000 })
        : await cloudinary.uploader.upload(tmpPath, options);
      if (!r?.public_id || !r?.secure_url) throw new Error("Cloudinary did not return the uploaded file's address");
      return { file: r.public_id, url: r.secure_url, resourceType };
    } finally {
      await fsp.unlink(tmpPath).catch(() => {});
    }
  }),
  async removeMedia(_folder, rec) {
    if (!rec?.file) return;
    try {
      await cloudinary.uploader.destroy(rec.file, { resource_type: rec.resourceType || "image", invalidate: true });
    } catch (e) {
      console.error("Cloudinary delete failed:", toError(e).message);
    }
  },

  // Reference pictures are stored as "authenticated": only a link signed by this server can open them.
  saveRef: guard(async (ref, buffer) => {
    await streamUpload(buffer, { resource_type: "image", type: "authenticated", public_id: `saxon/refs/${ref}`, overwrite: true });
  }),
  readRef: guard(async (ref) => {
    const url = cloudinary.url(`saxon/refs/${ref}`, { resource_type: "image", type: "authenticated", sign_url: true, secure: true });
    const r = await fetch(url);
    if (!r.ok) return null;
    return { buffer: Buffer.from(await r.arrayBuffer()), type: r.headers.get("content-type") || "image/jpeg" };
  }),
};
