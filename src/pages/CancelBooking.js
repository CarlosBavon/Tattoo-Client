import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faWhatsapp } from "@fortawesome/free-brands-svg-icons";
import { waLink } from "../data/siteData";
import { PageHeader } from "../components/Ui";
import "../styles/Booking.css";
import Seo from "../components/Seo";

const API = process.env.REACT_APP_API_URL || "";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const fmt = (iso) =>
  new Date(iso).toLocaleString("en-KE", { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Africa/Nairobi" });

function CancelBooking() {
  const [params] = useSearchParams();
  const [token, setToken] = useState(params.get("t") || "");
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(!!params.get("t"));
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [ref, setRef] = useState("");
  const [email, setEmail] = useState("");
  const [findErrors, setFindErrors] = useState({});

  // Load the booking whenever we have a token
  useEffect(() => {
    if (!token) return undefined;
    const ctrl = new AbortController();
    setLoading(true);
    setError("");
    fetch(`${API}/api/bookings/lookup?t=${encodeURIComponent(token)}`, { signal: ctrl.signal })
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.error || "We could not load your booking.");
        setBooking(d);
      })
      .catch((e) => {
        if (e.name === "AbortError") return;
        setBooking(null);
        setToken("");
        setError(e.message);
      })
      .finally(() => setLoading(false));
    return () => ctrl.abort();
  }, [token]);

  const find = async (ev) => {
    ev.preventDefault();
    const errs = {};
    if (!/^[A-Fa-f0-9]{6}$/.test(ref.trim())) errs.ref = "Your reference is 6 letters and numbers, like A1B2C3.";
    if (!EMAIL.test(email.trim())) errs.email = "Enter the email you booked with.";
    setFindErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    setError("");
    try {
      const r = await fetch(`${API}/api/bookings/find`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ref: ref.trim(), email: email.trim() }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "We could not find that booking.");
      setToken(d.token);
    } catch (e) {
      setError(e.message === "Failed to fetch" ? "Could not reach the server. Check your connection and try again." : e.message);
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    setBusy(true);
    setError("");
    try {
      const r = await fetch(`${API}/api/bookings/cancel`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ t: token, reason }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "We could not cancel your booking.");
      setDone(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setError(e.message === "Failed to fetch" ? "Could not reach the server. Check your connection and try again." : e.message);
      setConfirming(false);
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <main className="page">
      <Seo title="Manage Booking" noindex path="/cancel" />
        <div className="container">
          <PageHeader caption="ALL DONE" title="CANCELLED" />
          <section className="section success" role="status">
            <p>Your booking <strong>{booking?.ref}</strong> has been cancelled and the time is free again. We've emailed you a confirmation.</p>
            <div className="card-actions">
              <Link className="btn" to="/booking">Book a new time</Link>
              <Link className="btn btn-outline" to="/">Back to home</Link>
            </div>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="page">
      <Seo title="Manage Booking" noindex path="/cancel" />
      <div className="container">
        <PageHeader caption="MANAGE BOOKING" title="CANCEL BOOKING" text="Plans changed? You can cancel your appointment here. This frees up the time and we'll email you a confirmation." />

        <section className="section manage">
          {loading && <p className="muted" role="status">Loading your booking…</p>}
          {error && <p className="server-error" role="alert">{error}</p>}

          {!loading && booking && (
            <div className="card card-body">
              <h2 className="card-title">Your appointment</h2>
              <dl className="meta stack">
                <div><dt>Reference</dt><dd>{booking.ref}</dd></div>
                <div><dt>Service</dt><dd>{booking.service}</dd></div>
                <div><dt>Artist</dt><dd>{booking.artist}</dd></div>
                <div><dt>When</dt><dd>{fmt(booking.start)}</dd></div>
              </dl>

              {booking.past ? (
                <p className="muted">This appointment has already passed, so it can't be cancelled.</p>
              ) : !booking.canCancel ? (
                <>
                  <p className="muted">Bookings can only be cancelled online at least {booking.cancelHours} hours before the appointment. Please message us and we'll sort it out.</p>
                  <div className="card-actions">
                    <a className="btn" href={waLink(`Hi, I need help with booking ${booking.ref}.`)} target="_blank" rel="noopener noreferrer"><FontAwesomeIcon icon={faWhatsapp} /> Message us</a>
                  </div>
                </>
              ) : !confirming ? (
                <>
                  <div className="field">
                    <label htmlFor="c-reason">Reason (optional)</label>
                    <textarea id="c-reason" rows="3" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Let us know why, if you like" />
                  </div>
                  <div className="card-actions">
                    <button className="btn btn-danger" onClick={() => setConfirming(true)}>Cancel this booking</button>
                    <Link className="btn btn-outline" to="/">Keep my booking</Link>
                  </div>
                </>
              ) : (
                <div className="confirm-box" role="alertdialog" aria-labelledby="sure">
                  <p id="sure"><strong>Cancel this appointment?</strong> This can't be undone, but you can always book a new time.</p>
                  <div className="card-actions">
                    <button className="btn btn-danger" onClick={cancel} disabled={busy}>{busy ? "Cancelling…" : "Yes, cancel booking"}</button>
                    <button className="btn btn-outline" onClick={() => setConfirming(false)} disabled={busy}>Keep my booking</button>
                  </div>
                </div>
              )}
            </div>
          )}

          {!loading && !booking && (
            <form className="form find-form" onSubmit={find} noValidate>
              <h2 className="card-title">Find your booking</h2>
              <p className="muted">Enter the reference code and email from your confirmation. You can also use the "Cancel this booking" link in that email.</p>
              <div className={`field ${findErrors.ref ? "has-error" : ""}`}>
                <label htmlFor="f-ref">Reference code</label>
                <input id="f-ref" value={ref} onChange={(e) => { setRef(e.target.value.toUpperCase()); setFindErrors((x) => ({ ...x, ref: undefined })); }} placeholder="A1B2C3" maxLength={6} autoComplete="off" aria-invalid={!!findErrors.ref} />
                {findErrors.ref && <p className="error" role="alert">{findErrors.ref}</p>}
              </div>
              <div className={`field ${findErrors.email ? "has-error" : ""}`}>
                <label htmlFor="f-email">Email you booked with</label>
                <input id="f-email" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); setFindErrors((x) => ({ ...x, email: undefined })); }} aria-invalid={!!findErrors.email} />
                {findErrors.email && <p className="error" role="alert">{findErrors.email}</p>}
              </div>
              <button className="btn" type="submit" disabled={busy}>{busy ? "Looking…" : "Find my booking"}</button>
            </form>
          )}
        </section>
      </div>
    </main>
  );
}

export default CancelBooking;
