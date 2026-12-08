// Runs before every Vercel build (see vercel.json). Stops the build with a clear message if a setting is
// missing, instead of publishing a site that quietly can't reach its server.
const required = {
  REACT_APP_API_URL: "the address of your Render server, e.g. https://saxon-api.onrender.com",
  REACT_APP_SITE_URL: "the address of this website, e.g. https://your-domain.com",
  REACT_APP_GOOGLE_CLIENT_ID: "the Google OAuth Client ID used for admin sign-in",
};
const problems = [];
const e = process.env;

for (const [key, what] of Object.entries(required)) if (!e[key]) problems.push(`${key} is missing. Set it to ${what}.`);
for (const key of ["REACT_APP_API_URL", "REACT_APP_SITE_URL"]) {
  const v = e[key];
  if (!v) continue;
  if (!/^https:\/\//.test(v)) problems.push(`${key} must start with https:// (it is "${v}").`);
  if (/\/$/.test(v)) problems.push(`${key} must not end with a slash (it is "${v}").`);
  if (/localhost|127\.0\.0\.1/.test(v)) problems.push(`${key} points at your own computer ("${v}"). Use the real address.`);
}
if (e.REACT_APP_GOOGLE_CLIENT_ID && !/\.apps\.googleusercontent\.com$/.test(e.REACT_APP_GOOGLE_CLIENT_ID)) problems.push("REACT_APP_GOOGLE_CLIENT_ID should end with .apps.googleusercontent.com.");

if (problems.length) {
  console.error("\nCannot build: fix these in Vercel (Project > Settings > Environment Variables), then redeploy:\n");
  problems.forEach((p) => console.error("  - " + p));
  console.error("");
  process.exit(1);
}
console.log("Environment check passed.");
