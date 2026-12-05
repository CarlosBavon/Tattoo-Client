// Identify a file by its first bytes, not by the name or type the browser claims.
const VIDEO_BRANDS = ["isom", "iso2", "iso4", "iso5", "iso6", "mp41", "mp42", "avc1", "M4V ", "M4VH", "dash"];

function sniffMedia(buf) {
  if (!buf || buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { kind: "image", ext: "jpg", type: "image/jpeg" };
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { kind: "image", ext: "png", type: "image/png" };
  if (buf.subarray(0, 4).toString() === "RIFF" && buf.subarray(8, 12).toString() === "WEBP") return { kind: "image", ext: "webp", type: "image/webp" };
  if (buf.subarray(4, 8).toString() === "ftyp") {
    const brand = buf.subarray(8, 12).toString();
    if (brand === "qt  ") return { kind: "video", ext: "mov", type: "video/quicktime" };
    if (VIDEO_BRANDS.includes(brand)) return { kind: "video", ext: "mp4", type: "video/mp4" };
    return null; // e.g. HEIC/AVIF images also use "ftyp"
  }
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return { kind: "video", ext: "webm", type: "video/webm" };
  return null;
}

module.exports = { sniffMedia };
