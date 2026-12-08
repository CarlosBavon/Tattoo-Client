# Deploying for free: Vercel (website) + Render (server)

    tattoo-client/
      src/, public/, scripts/, package.json   -> the WEBSITE        -> Vercel (free)
      server/                                 -> the SERVER (API)   -> Render (free)
      email-relay/Code.gs                     -> a tiny Google script that sends your emails

## Why this setup (and what the free plans limit)
Render's free plan has two limits that would break booking, so the server is set up to work around both:

| Render free limit | What we use instead |
|---|---|
| Disk is wiped on every restart or redeploy | **Cloudinary** (free, no card) keeps photos, videos, reference pictures and the artist/gallery lists |
| Blocks email over SMTP (ports 25, 465, 587) | A **Google Apps Script relay** sends the emails from your own Gmail over the web |
| Sleeps after 15 minutes without visitors | The website wakes it as soon as someone opens it. The first visit after a quiet spell may take about a minute. |

Other limits to know:
- **Cloudinary free:** about 25 "credits" a month (roughly 25 GB of storage and bandwidth combined). Photos up to 10 MB, videos up to 100 MB (this site caps videos at 60 MB). Keep gallery videos short and compressed: every play uses bandwidth.
- **Email relay:** a normal Gmail account sends to 100 recipients a day. One booking sends 2.
- **Render free:** 750 hours a month, enough for one server running all month.
- **Vercel Hobby (free):** Vercel's terms say Hobby is for non-commercial personal use. A business website may be asked to move to a paid plan. The site is plain static files, so Netlify or Cloudflare Pages are alternatives (check their terms too).

---
## Part A: create the two free helper accounts (do once)

### A1. Cloudinary (photos, videos, data)
1. Sign up at cloudinary.com (free, no card).
2. Open the Dashboard, then **Settings (gear) > API Keys**. Copy the **API environment variable**. It looks like
   `cloudinary://123456789012345:AbCdEf...@your-cloud-name`
3. Put it in `server/.env` as `CLOUDINARY_URL=...` (one line, no quotes).

### A2. Email relay (Google Apps Script)
1. Sign in to the Gmail account that should send the emails. Open script.google.com > **New project**.
2. Delete the sample code, paste in everything from `email-relay/Code.gs`, click Save.
3. Make a secret (in PowerShell or any terminal with Node):
   `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
4. In Apps Script: **Project Settings (gear) > Script Properties > Add script property**. Name `RELAY_TOKEN`, value = the secret.
5. **Deploy > New deployment > (gear) Web app.** Execute as: **Me**. Who has access: **Anyone**. Click Deploy, then Authorize.
   If Google warns the app is unverified, choose Advanced > "Go to ... (unsafe)". That is your own script.
6. Copy the Web app URL (ends in `/exec`). Put these in `server/.env`:
   `EMAIL_RELAY_URL=https://script.google.com/macros/s/.../exec`
   `EMAIL_RELAY_TOKEN=the same secret from step 3`
7. Open the `/exec` address in a browser. You should see `{"ok":true,"info":"Saxon email relay is running"}`.

### A3. Check it all from your computer
    cd server
    npm install
    npm run test-setup

You want OK on the calendar, the email test (a test email arrives in your ADMIN_EMAIL inbox) and file storage
(saves a data file, a photo and a private picture to Cloudinary, then cleans up). Fix anything marked FAIL first.

---
## Part B: GitHub
Add these lines to the ROOT `.gitignore`:

    /build
    .env
    server/.env
    server/service-account.json
    server/data
    server/node_modules

Create an empty PRIVATE repository on github.com, then in PowerShell:

    cd C:\Users\Lenovo\Documents\tattoo-client
    git init
    git add .
    git ls-files | Select-String "service-account|\.env$"
    git commit -m "Saxon Tattoo website"
    git branch -M main
    git remote add origin https://github.com/YOUR-USER/YOUR-REPO.git
    git push -u origin main

The `Select-String` line must print NOTHING. If it prints a file name, stop and fix `.gitignore`.

---
## Part C: Render (the server), free plan
Render dashboard > New > Web Service > pick your repo (or New > Blueprint to use `render.yaml`).

- Name `saxon-api`, Region Frankfurt, Branch `main`
- **Root Directory: `server`**
- Build Command `npm install`, Start Command `npm start`
- **Instance Type: Free**
- Health Check Path `/api/health` (under Advanced)
- Do NOT add a disk (the free plan has none)

Environment variables:

| Name | Value |
|---|---|
| NODE_ENV | production |
| CLIENT_URL | your website address, https, no trailing slash. Use a placeholder until Part D. |
| SITE_URL | your main website address |
| ADMIN_EMAIL | the inbox that receives booking emails |
| ADMIN_EMAILS | Google account(s) allowed into /admin |
| GOOGLE_CLIENT_ID | same value as in the website |
| GOOGLE_CALENDAR_ID | your calendar ID |
| GOOGLE_SERVICE_ACCOUNT_BASE64 | see below |
| CLOUDINARY_URL | from A1 |
| EMAIL_RELAY_URL | from A2 |
| EMAIL_RELAY_TOKEN | from A2 |
| CANCEL_SECRET, ADMIN_SESSION_SECRET | two different long random values (same command as A2 step 3) |
| STUDIO_NAME, STUDIO_LOCATION | Saxon Tattoo, Utawala, Shooters, Nairobi |
| CANCEL_HOURS_BEFORE | 24 |

You do NOT need any SMTP_ variables on Render.

Google key without uploading the file (PowerShell, copies the value to your clipboard):

    [Convert]::ToBase64String([IO.File]::ReadAllBytes("server\service-account.json")) | Set-Clipboard

When it is live, open `https://YOUR-SERVICE.onrender.com/api/health`. You should see `{"ok":true}`.
(The first request after it has been asleep takes up to a minute.)

**Check the Render Logs.** You must see this line, with no WARNING lines under it:

    Storage: cloud | Email: relay

If it says `Storage: disk` or `Email: smtp`, a variable is missing or misspelled. The server prints a loud WARNING in that case.

---
## Part D: Vercel (the website)
Vercel > Add New > Project > import the repo. Framework: Create React App. Root Directory: `./`. `vercel.json` sets the rest.

Environment Variables (all three required; the build stops with a clear message if one is missing):

| Name | Value |
|---|---|
| REACT_APP_API_URL | your Render address, https, no trailing slash |
| REACT_APP_SITE_URL | your website address, https, no trailing slash |
| REACT_APP_GOOGLE_CLIENT_ID | the Google Client ID |

These are baked in when the site builds, so redeploy after changing any of them.

## Part E: connect them
1. Render: set CLIENT_URL and SITE_URL to your real website address. Render redeploys.
2. Google Cloud Console > APIs & Services > Credentials > your OAuth client > Authorized JavaScript origins: add your website address (and the www version, if you use one).

## Part F: test the live site
- Open /gallery directly and refresh. It should load, not show a 404.
- Make a test booking with your own email. Check the calendar event and both emails (look in spam too).
- Open the cancel link from the email.
- Visit /admin?signin, sign in, add an artist with a photo, and upload a gallery photo.
- On Render choose **Manual Deploy > Deploy latest commit**. When it is back, confirm the artist and photo are still there. That proves Cloudinary is doing its job.

## Optional: keep the server awake
Create a free monitor at uptimerobot.com that opens `https://YOUR-SERVICE.onrender.com/api/health` every 5 minutes.
This removes the slow first visit. It uses nearly all of Render's 750 free hours, which is fine for one server.

## When something goes wrong
| Symptom | Likely cause |
|---|---|
| Artists or gallery look empty or slow for about a minute | The free server was asleep. Wait, or use the keep-awake monitor. |
| Booking says it cannot reach the server | REACT_APP_API_URL is wrong, or CLIENT_URL on Render does not match your website address exactly |
| Bookings work but no emails | Render Logs show `Email relay ...`. "unauthorized" means the tokens differ. "deployed with access set to 'Anyone'" means redeploy the Apps Script as a Web app for Anyone. "too many times" means the 100-a-day limit. |
| Uploads work but vanish later | CLOUDINARY_URL is missing on Render (Logs say `Storage: disk`) |
| Admin sign-in fails | Your website address is missing from Authorized JavaScript origins, or GOOGLE_CLIENT_ID differs between Vercel and Render |
| Share previews show `%REACT_APP_SITE_URL%` | REACT_APP_SITE_URL was not set on Vercel before the build |
