/**
 * Saxon Tattoo email relay
 *
 * Your website's server sends its emails through this script, which sends them from YOUR Google account.
 * (Render's free plan blocks normal email sending, but it can call a web address like this one.)
 *
 * SETUP (about 5 minutes):
 *  1. Sign in to the Gmail account that should send the emails, then open https://script.google.com and click "New project".
 *  2. Delete the sample code and paste ALL of this file in. Click Save.
 *  3. Left menu > Project Settings (gear) > Script Properties > Add script property:
 *       Property: RELAY_TOKEN     Value: a long random secret (see DEPLOY.md for how to make one)
 *  4. Click Deploy > New deployment > the gear icon > "Web app".
 *       Execute as: Me          Who has access: Anyone
 *     Click Deploy, then "Authorize access" and allow it. (If Google says the app is unverified, choose
 *     Advanced > "Go to ... (unsafe)". That warning appears because you wrote the script yourself.)
 *  5. Copy the "Web app" URL (it ends in /exec). That is your EMAIL_RELAY_URL.
 *
 * If you ever change this code, use Deploy > Manage deployments > Edit > New version > Deploy.
 *
 * Limit: a normal Gmail account can send to 100 recipients per day (a booking sends 2).
 */

function doPost(e) {
  try {
    var token = PropertiesService.getScriptProperties().getProperty("RELAY_TOKEN");
    var body = JSON.parse(e.postData.contents);

    if (!token || body.token !== token) return reply({ ok: false, error: "unauthorized" });
    if (!body.to || !body.subject || !body.html) return reply({ ok: false, error: "missing to, subject or html" });
    if (/[,;\s]/.test(String(body.to).trim())) return reply({ ok: false, error: "one recipient per message" });

    var attachments = (body.attachments || []).map(function (a) {
      return Utilities.newBlob(Utilities.base64Decode(a.base64), a.mimeType || "application/octet-stream", a.filename || "file");
    });

    MailApp.sendEmail({
      to: String(body.to).trim(),
      subject: String(body.subject).slice(0, 200),
      body: htmlToText(body.html),
      htmlBody: body.html,
      name: body.name,
      replyTo: body.replyTo,
      attachments: attachments,
    });
    return reply({ ok: true, remainingToday: MailApp.getRemainingDailyQuota() });
  } catch (err) {
    return reply({ ok: false, error: String(err) });
  }
}

// Opening the web address in a browser is a quick way to check the deployment is alive
function doGet() {
  return reply({ ok: true, info: "Saxon email relay is running" });
}

function htmlToText(html) {
  return String(html).replace(/<style[\s\S]*?<\/style>/gi, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
