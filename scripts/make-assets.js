/*
 * Builds every icon and search/share file in /public from YOUR logo.
 *
 *   npm i -D sharp
 *   npm run make-assets -- --site=https://your-domain.com
 *
 * Uses src/assets/images/icon.png if it exists (best: a square mark),
 * otherwise src/assets/images/logo.png. Safe to run as often as you like.
 */
const fs = require("fs");
const path = require("path");
let sharp;
try { sharp = require("sharp"); } catch { console.error("Missing 'sharp'. Run:  npm i -D sharp"); process.exit(1); }

const root = path.resolve(__dirname, "..");
const pub = path.join(root, "public");
const arg = (process.argv.find((a) => a.startsWith("--site=")) || "").slice(7);
const SITE = (arg || process.env.SITE_URL || process.env.REACT_APP_SITE_URL || "https://YOUR-DOMAIN").replace(/\/$/, "");
const NAME = "Saxon Tattoo";
const COPPER = "#c28749";

const src = ["src/assets/images/icon.png", "src/assets/images/logo.png"].map((p) => path.join(root, p)).find(fs.existsSync);
if (!src) { console.error("No logo found. Put your logo at src/assets/images/logo.png (or a square icon.png) and run again."); process.exit(1); }

const transparent = { r: 0, g: 0, b: 0, alpha: 0 };
const black = { r: 0, g: 0, b: 0, alpha: 1 };
const write = (name, buf) => { fs.writeFileSync(path.join(pub, name), buf); console.log("  wrote", name); };

// Logo centred on a black square. `fill` is how much of the square the logo may use.
async function square(size, fill) {
  const inner = Math.round(size * fill);
  const logo = await sharp(src).resize({ width: inner, height: inner, fit: "contain", background: transparent }).png().toBuffer();
  return sharp({ create: { width: size, height: size, channels: 4, background: black } }).composite([{ input: logo, gravity: "center" }]).png().toBuffer();
}

// An .ico file is a small directory followed by PNG images
function ico(images) {
  const head = Buffer.alloc(6);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(images.length, 4);
  let offset = 6 + 16 * images.length;
  const entries = images.map(({ size, buf }) => {
    const e = Buffer.alloc(16);
    e.writeUInt8(size >= 256 ? 0 : size, 0);
    e.writeUInt8(size >= 256 ? 0 : size, 1);
    e.writeUInt16LE(1, 4);
    e.writeUInt16LE(32, 6);
    e.writeUInt32LE(buf.length, 8);
    e.writeUInt32LE(offset, 12);
    offset += buf.length;
    return e;
  });
  return Buffer.concat([head, ...entries, ...images.map((i) => i.buf)]);
}

async function ogImage() {
  const W = 1200, H = 630;
  const { data, info } = await sharp(src).resize({ width: 700, height: 250, fit: "contain", background: transparent }).png().toBuffer({ resolveWithObject: true });
  const frame = Buffer.from(`<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${W}" height="${H}" fill="#000"/>
    <rect x="36" y="36" width="${W - 72}" height="${H - 72}" fill="none" stroke="${COPPER}" stroke-width="2"/>
    <text x="${W / 2}" y="510" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="32" letter-spacing="8" fill="${COPPER}">CUSTOM TATTOOS  ·  UTAWALA, NAIROBI</text>
  </svg>`);
  return sharp(frame).composite([{ input: data, left: Math.round((W - info.width) / 2), top: Math.round(215 - info.height / 2) + 40 }]).png().toBuffer();
}

(async () => {
  fs.mkdirSync(pub, { recursive: true });
  console.log(`Using ${path.relative(root, src)} for ${NAME}\n`);

  const p16 = await square(16, 0.9), p32 = await square(32, 0.9), p48 = await square(48, 0.88);
  write("favicon-16x16.png", p16);
  write("favicon-32x32.png", p32);
  write("favicon.ico", ico([{ size: 16, buf: p16 }, { size: 32, buf: p32 }, { size: 48, buf: p48 }]));
  write("apple-touch-icon.png", await square(180, 0.8));
  write("icon-192.png", await square(192, 0.82));
  write("icon-512.png", await square(512, 0.82));
  write("icon-maskable-512.png", await square(512, 0.56)); // extra padding so Android can crop it into any shape
  write("og-image.png", await ogImage());

  fs.writeFileSync(path.join(pub, "manifest.json"), JSON.stringify({
    short_name: "Saxon",
    name: NAME,
    description: "Custom tattoos in Utawala, Nairobi. Clean lines, bold designs, made by artists who care.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    theme_color: "#000000",
    background_color: "#0d0b0b",
    lang: "en",
    icons: [
      { src: "icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  }, null, 2) + "\n");
  console.log("  wrote manifest.json");

  fs.writeFileSync(path.join(pub, "robots.txt"), `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /cancel\n\nSitemap: ${SITE}/sitemap.xml\n`);
  console.log("  wrote robots.txt");

  const today = new Date().toISOString().slice(0, 10);
  const pages = [["/", "1.0"], ["/booking", "0.9"], ["/gallery", "0.8"], ["/artists", "0.8"], ["/services", "0.8"], ["/aftercare", "0.6"], ["/about", "0.6"], ["/contact", "0.7"]];
  fs.writeFileSync(path.join(pub, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map(([p, pr]) => `  <url><loc>${SITE}${p === "/" ? "/" : p}</loc><lastmod>${today}</lastmod><priority>${pr}</priority></url>`).join("\n")}\n</urlset>\n`);
  console.log("  wrote sitemap.xml");

  // Lets hosts like Netlify open /gallery directly instead of showing "page not found"
  fs.writeFileSync(path.join(pub, "_redirects"), "/*    /index.html   200\n");
  console.log("  wrote _redirects");

  if (SITE.includes("YOUR-DOMAIN")) console.log("\nNote: sitemap/robots use a placeholder address. Re-run with --site=https://your-real-domain.com when you know it.");
  console.log("\nDone. Hard-refresh the browser (Ctrl+Shift+R) to see the new favicon.");
})().catch((e) => { console.error("Failed:", e.message); process.exit(1); });
