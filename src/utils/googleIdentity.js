// One shared Google Sign-In setup for the whole site.
export const CLIENT_ID = process.env.REACT_APP_GOOGLE_CLIENT_ID;
const SRC = "https://accounts.google.com/gsi/client";

let scriptPromise;
function loadGoogle() {
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise((resolve, reject) => {
    if (window.google?.accounts?.id) return resolve();
    const s = document.createElement("script");
    s.src = SRC; s.async = true; s.defer = true;
    s.onload = resolve;
    s.onerror = () => { scriptPromise = undefined; reject(new Error("Could not load Google sign-in.")); };
    document.head.appendChild(s);
    return undefined;
  });
  return scriptPromise;
}

let handler = () => {};
let initialised = false;

// AuthProvider registers what should happen when Google hands back a sign-in
export function setCredentialHandler(fn) { handler = fn; }

export async function initGoogle() {
  if (!CLIENT_ID) throw new Error("REACT_APP_GOOGLE_CLIENT_ID is missing in the website's .env file. Add it and restart npm start.");
  await loadGoogle();
  if (!initialised) {
    window.google.accounts.id.initialize({
      client_id: CLIENT_ID,
      auto_select: true,
      cancel_on_tap_outside: false,
      callback: (r) => handler(r.credential),
    });
    initialised = true;
  }
  return window.google.accounts.id;
}
