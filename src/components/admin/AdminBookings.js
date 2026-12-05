import { useCallback, useEffect, useMemo, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faWhatsapp } from "@fortawesome/free-brands-svg-icons";
import { faArrowsRotate, faImage, faXmark } from "@fortawesome/free-solid-svg-icons";
import { useAuth } from "../../context/AuthContext";

const fmt = (iso) =>
  new Date(iso).toLocaleString("en-KE", { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Africa/Nairobi" });
const waNumber = (phone) => {
  const d = String(phone).replace(/\D/g, "");
  return d.startsWith("254") ? d : d.startsWith("0") ? `254${d.slice(1)}` : `254${d}`;
};

function RefImage({ bookingRef, onClose }) {
  const { request } = useAuth();
  const [url, setUrl] = useState("");
  const [err, setErr] = useState("");
  useEffect(() => {
    let revoke = "";
    let off = false;
    request(`/api/admin/bookings/${bookingRef}/image`, { as: "blob" })
      .then((blob) => { if (off) return; revoke = URL.createObjectURL(blob); setUrl(revoke); })
      .catch((e) => { if (!off) setErr(e.message); });
    return () => { off = true; if (revoke) URL.revokeObjectURL(revoke); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookingRef]);
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="lightbox" role="dialog" aria-modal="true" aria-label="Reference photo" onClick={onClose}>
      <button className="lb-btn lb-close" onClick={onClose} aria-label="Close"><FontAwesomeIcon icon={faXmark} /></button>
      <figure onClick={(e) => e.stopPropagation()}>
        {url ? <img className="media" src={url} alt={`Client reference for booking ${bookingRef}`} /> : <p className="muted pad">{err || "Loading photo…"}</p>}
        <figcaption><strong>Reference photo</strong><span>Booking {bookingRef}</span></figcaption>
      </figure>
    </div>
  );
}

function AdminBookings() {
  const { request } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [range, setRange] = useState("upcoming");
  const [q, setQ] = useState("");
  const [working, setWorking] = useState("");
  const [cancelFor, setCancelFor] = useState("");
  const [reason, setReason] = useState("");
  const [photo, setPhoto] = useState("");
  const [note, setNote] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const d = await request("/api/admin/bookings");
      setBookings(d.bookings);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [request]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, []);

  const shown = useMemo(() => {
    const now = Date.now();
    const term = q.trim().toLowerCase();
    return bookings
      .filter((b) => (range === "all" ? true : range === "upcoming" ? new Date(b.end) > now : new Date(b.end) <= now))
      .filter((b) => !term || [b.name, b.ref, b.phone, b.email, b.service, b.artist].join(" ").toLowerCase().includes(term))
      .sort((a, b) => (range === "past" ? new Date(b.start) - new Date(a.start) : new Date(a.start) - new Date(b.start)));
  }, [bookings, range, q]);

  const setStatus = async (b, status) => {
    setWorking(b.ref); setNote(""); setError("");
    try {
      await request(`/api/admin/bookings/${b.ref}/status`, { method: "POST", json: { status } });
      setBookings((all) => all.map((x) => (x.ref === b.ref ? { ...x, status } : x)));
    } catch (e) { setError(e.message); } finally { setWorking(""); }
  };

  const cancel = async (b) => {
    setWorking(b.ref); setNote(""); setError("");
    try {
      await request(`/api/admin/bookings/${b.ref}/cancel`, { method: "POST", json: { reason } });
      setBookings((all) => all.filter((x) => x.ref !== b.ref));
      setCancelFor(""); setReason("");
      setNote(`Booking ${b.ref} cancelled. ${b.name} has been emailed.`);
    } catch (e) { setError(e.message); } finally { setWorking(""); }
  };

  const counts = useMemo(() => {
    const now = Date.now();
    return { upcoming: bookings.filter((b) => new Date(b.end) > now).length, past: bookings.filter((b) => new Date(b.end) <= now).length, all: bookings.length };
  }, [bookings]);

  return (
    <div className="admin-panel">
      <div className="admin-toolbar">
        <div className="chips" role="group" aria-label="Show bookings">
          {[["upcoming", "Upcoming"], ["past", "Past"], ["all", "All"]].map(([k, l]) => (
            <button key={k} className={`chip ${range === k ? "active" : ""}`} aria-pressed={range === k} onClick={() => setRange(k)}>{l} ({counts[k]})</button>
          ))}
        </div>
        <div className="admin-tools">
          <label className="sr-only" htmlFor="b-search">Search bookings</label>
          <input id="b-search" className="admin-search" type="search" placeholder="Search name, phone, reference…" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className="btn btn-outline small" onClick={load} disabled={loading}><FontAwesomeIcon icon={faArrowsRotate} /> Refresh</button>
        </div>
      </div>

      {note && <p className="admin-note" role="status">{note}</p>}
      {error && <p className="server-error" role="alert">{error}</p>}
      {loading && <p className="muted" role="status">Loading bookings…</p>}
      {!loading && !error && shown.length === 0 && <p className="empty">No bookings here yet.</p>}

      <ul className="booking-list">
        {shown.map((b) => {
          const finished = new Date(b.end) <= Date.now();
          const started = new Date(b.start) <= Date.now();
          return (
            <li key={b.ref} className="booking-card">
              <div className="booking-head">
                <div>
                  <p className="booking-when">{fmt(b.start)}</p>
                  <h3 className="booking-title">{b.service} <span className="muted">with {b.artist}</span></h3>
                </div>
                <span className={`badge ${b.status}`}>{b.status === "no-show" ? "No-show" : b.status[0].toUpperCase() + b.status.slice(1)}</span>
              </div>

              <dl className="booking-details">
                <div><dt>Client</dt><dd>{b.name}</dd></div>
                <div><dt>Phone</dt><dd><a href={`tel:${b.phone}`}>{b.phone}</a></dd></div>
                <div><dt>Email</dt><dd><a href={`mailto:${b.email}`}>{b.email}</a></dd></div>
                <div><dt>Reference</dt><dd>{b.ref}</dd></div>
                <div><dt>Size</dt><dd>{b.size || "Not given"}</dd></div>
                {b.placement && <div><dt>Placement</dt><dd>{b.placement}</dd></div>}
                {b.agreedPrice && <div><dt>Agreed price</dt><dd>KES {Number(b.agreedPrice).toLocaleString("en-KE")}</dd></div>}
              </dl>
              <p className="booking-idea"><span className="muted">Idea: </span>{b.idea}</p>

              <div className="booking-actions">
                <a className="btn btn-outline small" href={`https://wa.me/${waNumber(b.phone)}`} target="_blank" rel="noopener noreferrer"><FontAwesomeIcon icon={faWhatsapp} /> WhatsApp</a>
                {b.hasImage && <button className="btn btn-outline small" onClick={() => setPhoto(b.ref)}><FontAwesomeIcon icon={faImage} /> Reference photo</button>}
                {b.link && <a className="btn btn-outline small" href={b.link} target="_blank" rel="noopener noreferrer">Open in Calendar</a>}
                {started && b.status !== "completed" && <button className="btn small" disabled={working === b.ref} onClick={() => setStatus(b, "completed")}>Mark completed</button>}
                {started && b.status !== "no-show" && <button className="btn btn-outline small" disabled={working === b.ref} onClick={() => setStatus(b, "no-show")}>No-show</button>}
                {b.status !== "booked" && <button className="btn btn-outline small" disabled={working === b.ref} onClick={() => setStatus(b, "booked")}>Reset status</button>}
                {!finished && cancelFor !== b.ref && <button className="btn btn-danger small" onClick={() => { setCancelFor(b.ref); setReason(""); }}>Cancel booking</button>}
              </div>

              {cancelFor === b.ref && (
                <div className="confirm-box" role="alertdialog" aria-label={`Cancel booking ${b.ref}`}>
                  <p><strong>Cancel this booking?</strong> {b.name} will get a cancellation email and the calendar slot will be freed.</p>
                  <div className="field">
                    <label htmlFor={`r-${b.ref}`}>Message to client (optional)</label>
                    <textarea id={`r-${b.ref}`} rows="2" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. The artist is unwell. Please rebook." />
                  </div>
                  <div className="booking-actions">
                    <button className="btn btn-danger small" onClick={() => cancel(b)} disabled={working === b.ref}>{working === b.ref ? "Cancelling…" : "Yes, cancel and notify"}</button>
                    <button className="btn btn-outline small" onClick={() => setCancelFor("")} disabled={working === b.ref}>Keep it</button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {photo && <RefImage bookingRef={photo} onClose={() => setPhoto("")} />}
    </div>
  );
}

export default AdminBookings;
