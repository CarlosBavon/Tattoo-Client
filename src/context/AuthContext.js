import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { initGoogle, setCredentialHandler } from "../utils/googleIdentity";

const API = process.env.REACT_APP_API_URL || "";
const KEY = "saxon_admin"; // the admin session
const DEVICE = "saxon_admin_device"; // marks a browser that has signed in as admin before
const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const put = (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage unavailable */ } };
const del = (k) => { try { localStorage.removeItem(k); } catch { /* storage unavailable */ } };
const loadSession = () => { try { return JSON.parse(get(KEY) || "null"); } catch { return null; } };

export function AuthProvider({ children }) {
  const [session, setSession] = useState(loadSession);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [authError, setAuthError] = useState("");
  const pending = useRef(null);

  // Session ended (expired or rejected) but this is still a known admin browser
  const expire = useCallback(() => { setSession(null); del(KEY); }, []);

  // Full sign-out: forget this browser too, so it stops signing itself in
  const signOut = useCallback(() => {
    setSession(null); del(KEY); del(DEVICE);
    try { window.google?.accounts?.id?.disableAutoSelect(); } catch { /* not loaded */ }
  }, []);

  const signIn = useCallback(async (credential) => {
    let res;
    try {
      res = await fetch(`${API}/api/auth/google`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ credential }) });
    } catch {
      throw new Error("Could not reach the booking server. Is it running?");
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error([data.error || "Sign-in failed.", data.hint].filter(Boolean).join(" "));
    const next = { token: data.token, user: data.user };
    setSession(next);
    put(KEY, JSON.stringify(next));
    put(DEVICE, "1");
  }, []);

  // Whenever Google returns a credential (button click or automatic), sign in with it
  useEffect(() => {
    setCredentialHandler(async (credential) => {
      setBusy(true); setAuthError("");
      try { await signIn(credential); } catch (e) { setAuthError(e.message); } finally {
        setBusy(false);
        if (pending.current) { pending.current(); pending.current = null; }
      }
    });
  }, [signIn]);

  // Quietly ask Google "who is signed in on this browser?" and let the server decide if they are an admin
  const silent = useCallback(
    () => new Promise((resolve) => {
      const finish = () => { clearTimeout(timer); pending.current = null; resolve(); };
      const timer = setTimeout(finish, 5000);
      pending.current = finish;
      initGoogle()
        .then((g) => g.prompt((n) => {
          if (n.isNotDisplayed?.() || n.isSkippedMoment?.() || n.isDismissedMoment?.()) { if (!pending.current) return; finish(); }
        }))
        .catch(finish);
    }),
    []
  );

  // On every page load: confirm a saved session, otherwise try the automatic sign-in on known admin browsers.
  // Regular visitors have neither, so they never see any prompt.
  useEffect(() => {
    let off = false;
    (async () => {
      if (session) {
        try {
          const r = await fetch(`${API}/api/auth/me`, { headers: { Authorization: `Bearer ${session.token}` } });
          if (r.status !== 401) { if (!off) setReady(true); return; }
          expire();
        } catch {
          if (!off) setReady(true);
          return;
        }
      }
      if (get(DEVICE)) await silent();
      if (!off) setReady(true);
    })();
    return () => { off = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const call = useCallback(async (path, { method = "GET", json, form, as = "json" } = {}) => {
    const headers = { Authorization: `Bearer ${session?.token}` };
    let body;
    if (json !== undefined) { headers["Content-Type"] = "application/json"; body = JSON.stringify(json); }
    else if (form !== undefined) body = form; // browser sets the multipart header itself
    let res;
    try { res = await fetch(`${API}${path}`, { method, headers, body }); } catch { throw new Error("Could not reach the server."); }
    if (res.status === 401) expire();
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      throw new Error(d.error || "Something went wrong.");
    }
    return as === "blob" ? res.blob() : res.json();
  }, [session, expire]);

  const value = useMemo(
    () => ({ user: session?.user || null, token: session?.token || "", isAdmin: !!session, ready, busy, authError, signIn, signOut, expire, request: call, apiBase: API }),
    [session, ready, busy, authError, signIn, signOut, expire, call]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
