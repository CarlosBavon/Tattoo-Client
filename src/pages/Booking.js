import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faWhatsapp } from "@fortawesome/free-brands-svg-icons";
import { faCheck, faImage, faXmark, faCalendarPlus } from "@fortawesome/free-solid-svg-icons";
import { SERVICES, SIZES, SLOTS, waLink } from "../data/siteData";
import { useArtists } from "../hooks/useArtists";
import { PageHeader } from "../components/Ui";
import "../styles/Booking.css";
import Seo from "../components/Seo";

const API = process.env.REACT_APP_API_URL || "";
const STEPS = ["Service", "Artist", "Date & time", "Your tattoo", "Your details"];
const FIELD_STEP = { service: 0, artist: 1, date: 2, time: 2, size: 3, idea: 3, file: 3, priceAck: 3, agreedPrice: 3, name: 4, phone: 4, email: 4, adult: 4 };
const ANY = { id: "any", name: "Any available artist", role: "We match you to the best fit" };
const PHONE = /^(?:\+?254|0)?[17]\d{8}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_MB = 5;

const todayISO = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
};
const parseDate = (iso) => new Date(`${iso}T12:00:00`);
const prettyDate = (iso) => parseDate(iso).toLocaleDateString("en-KE", { weekday: "short", day: "numeric", month: "short", year: "numeric" });

const INITIAL = {
  service: "", artist: "", date: "", time: "", size: "", placement: "", idea: "",
  agreedPrice: "", priceAck: false, name: "", phone: "", email: "", adult: false, fax: "",
};

function validate(step, f) {
  const e = {};
  if (step === 0 && !f.service) e.service = "Choose a service to continue.";
  if (step === 1 && !f.artist) e.artist = "Choose an artist, or pick any available artist.";
  if (step === 2) {
    if (!f.date) e.date = "Pick a date.";
    else if (f.date < todayISO()) e.date = "Pick today or a later date.";
    else if (parseDate(f.date).getDay() === 0) e.date = "We are closed on Sundays. Pick Monday to Saturday.";
    if (!f.time) e.time = "Pick a start time.";
  }
  if (step === 3) {
    if (!f.size) e.size = "Choose a rough size.";
    if (f.idea.trim().length < 10) e.idea = "Describe your idea in a few words (10+ characters).";
    if (f.agreedPrice && !/^\d{3,7}$/.test(f.agreedPrice)) e.agreedPrice = "Enter numbers only, e.g. 5000.";
    if (!f.priceAck) e.priceAck = "Please confirm you have discussed the price with the manager.";
  }
  if (step === 4) {
    if (f.name.trim().length < 2) e.name = "Enter your name.";
    if (!PHONE.test(f.phone.replace(/[\s-]/g, ""))) e.phone = "Enter a valid Kenyan number, like 0712 345 678.";
    if (!EMAIL.test(f.email)) e.email = "Enter a valid email address.";
    if (!f.adult) e.adult = "You must be 18 or older to book.";
  }
  return e;
}

function Booking() {
  const [params] = useSearchParams();
  const { artists, loading: artistsLoading } = useArtists();
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState("");
  const [done, setDone] = useState(null);
  const [taken, setTaken] = useState([]);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [dragging, setDragging] = useState(false);
  const top = useRef(null);
  const fileInput = useRef(null);
  const [f, setF] = useState(() => ({
    ...INITIAL,
    service: SERVICES.some((s) => s.id === params.get("service")) ? params.get("service") : "",
    artist: params.get("artist") || "",
  }));

  const set = (k, v) => {
    setF((p) => ({ ...p, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  // Forget a preselected artist that no longer exists
  useEffect(() => {
    if (artistsLoading || !f.artist || f.artist === "any") return;
    if (!artists.some((a) => a.id === f.artist)) setF((p) => ({ ...p, artist: "" }));
  }, [artists, artistsLoading, f.artist]);

  // Preview of the uploaded picture
  useEffect(() => {
    if (!file) {
      setPreview("");
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // Slots that are already booked in the studio calendar
  useEffect(() => {
    if (!f.date || parseDate(f.date).getDay() === 0) {
      setTaken([]);
      return undefined;
    }
    const ctrl = new AbortController();
    fetch(`${API}/api/availability?date=${f.date}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : { taken: [] }))
      .then((d) => {
        const t = d.taken || [];
        setTaken(t);
        setF((p) => (t.includes(p.time) ? { ...p, time: "" } : p));
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, [f.date]);

  const pickFile = (picked) => {
    if (!picked) return;
    if (!TYPES.includes(picked.type)) {
      setErrors((e) => ({ ...e, file: "Use a JPG, PNG or WebP image." }));
      return;
    }
    if (picked.size > MAX_MB * 1024 * 1024) {
      setErrors((e) => ({ ...e, file: `That image is over ${MAX_MB}MB. Choose a smaller one.` }));
      return;
    }
    setErrors((e) => ({ ...e, file: undefined }));
    setFile(picked);
  };
  const removeFile = () => {
    setFile(null);
    if (fileInput.current) fileInput.current.value = "";
  };

  const service = SERVICES.find((s) => s.id === f.service);
  const artist = [ANY, ...artists].find((a) => a.id === f.artist);
  const slot = SLOTS.find((s) => s.value === f.time);
  const isToday = f.date === todayISO();
  const nowHour = new Date().getHours();

  const goTo = (n) => {
    setStep(n);
    top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const next = () => {
    const e = validate(step, f);
    setErrors(e);
    if (!Object.keys(e).length) goTo(step + 1);
  };

  const submit = async (ev) => {
    ev.preventDefault();
    const e = validate(4, f);
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    setServerError("");
    const body = new FormData();
    Object.entries(f).forEach(([k, v]) => body.append(k, String(v)));
    if (file) body.append("reference", file);
    try {
      const res = await fetch(`${API}/api/bookings`, { method: "POST", body });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setServerError(data.error || "Something went wrong. Please try again.");
        if (data.field && FIELD_STEP[data.field] !== undefined) {
          setErrors({ [data.field]: data.error });
          goTo(FIELD_STEP[data.field]);
        }
        return;
      }
      setDone(data);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setServerError("Could not reach the booking server. Check your connection and try again, or book on WhatsApp.");
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setDone(null);
    setStep(0);
    setErrors({});
    setServerError("");
    setF({ ...INITIAL });
    removeFile();
  };

  if (done) {
    const sent = done.emails?.client;
    return (
      <main className="page">
      <Seo title="Booking Confirmed" noindex path="/booking" />
        <div className="container">
          <PageHeader caption="BOOKING CONFIRMED" title="YOU'RE BOOKED" />
          <section className="section success" role="status">
            <p>Thanks {f.name.split(" ")[0]}! Your appointment is on our calendar for <strong>{prettyDate(f.date)}{slot ? ` at ${slot.label}` : ""}</strong>.</p>
            {done.id && <p>Your reference is <strong className="ref">{done.id}</strong>.</p>}
            {sent ? (
              <p>A confirmation with a calendar invite is on its way to <strong>{f.email}</strong>. Check your spam folder if you don't see it.</p>
            ) : (
              <p className="muted">We couldn't send your confirmation email, but your booking is saved. We'll contact you on WhatsApp to confirm.</p>
            )}
            <div className="card-actions">
              {done.calendarUrl && <a className="btn" href={done.calendarUrl} target="_blank" rel="noopener noreferrer"><FontAwesomeIcon icon={faCalendarPlus} /> Add to calendar</a>}
              <a className="btn btn-outline" href={waLink(`Hi, my booking reference is ${done.id}.`)} target="_blank" rel="noopener noreferrer"><FontAwesomeIcon icon={faWhatsapp} /> Message us</a>
              <button className="btn btn-outline" onClick={reset}>Book another</button>
              {done.cancelToken && <Link className="btn btn-outline" to={`/cancel?t=${encodeURIComponent(done.cancelToken)}`}>Cancel booking</Link>}
            </div>
          </section>
        </div>
      </main>
    );
  }

  const askManager = waLink("Hi, I'd like a price for my tattoo. Here is my idea: ");

  return (
    <main className="page">
      <Seo title="Book a Tattoo Appointment" description="Book your tattoo online with Saxon Tattoo in Nairobi. Choose your service, artist and time, upload your reference and get an email and calendar invite. Tattoos start from KES 1,000." path="/booking" />
      <div className="container">
        <PageHeader caption="BOOK YOUR SPOT" title="BOOKING" text="Pick a time, upload your reference and we'll email you and add the appointment to the studio calendar." />

        <div className="price-note" role="note">
          <strong>Tattoos start from KES 1,000.</strong>
          <span>Your price depends on size, detail and time, so please ask the manager for it first. Once you're comfortable with the price, book your appointment below.</span>
          <a href={askManager} target="_blank" rel="noopener noreferrer"><FontAwesomeIcon icon={faWhatsapp} /> Ask the manager for a price</a>
        </div>

        <ol className="stepper" ref={top} aria-label="Booking progress">
          {STEPS.map((s, i) => (
            <li key={s} className={i === step ? "current" : i < step ? "done" : ""} aria-current={i === step ? "step" : undefined}>
              <button type="button" disabled={i > step} onClick={() => goTo(i)}>
                <span className="dot">{i < step ? <FontAwesomeIcon icon={faCheck} /> : i + 1}</span>
                <span className="stepper-label">{s}</span>
              </button>
            </li>
          ))}
        </ol>

        <div className="booking-layout">
          <form className="form" onSubmit={submit} noValidate>
            <input className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" name="fax" value={f.fax} onChange={(e) => set("fax", e.target.value)} />

            {step === 0 && (
              <fieldset>
                <legend>What are you booking?</legend>
                <div className="choices">
                  {SERVICES.map((s) => (
                    <label key={s.id} className={`choice ${f.service === s.id ? "selected" : ""}`}>
                      <input type="radio" name="service" checked={f.service === s.id} onChange={() => set("service", s.id)} />
                      <span className="choice-title">{s.name}</span>
                      <span className="choice-meta">{s.length}</span>
                    </label>
                  ))}
                </div>
                {errors.service && <p className="error" role="alert">{errors.service}</p>}
              </fieldset>
            )}

            {step === 1 && (
              <fieldset>
                <legend>Who would you like to tattoo you?</legend>
                <div className="choices">
                  {[...artists, ANY].map((a) => (
                    <label key={a.id} className={`choice ${f.artist === a.id ? "selected" : ""}`}>
                      <input type="radio" name="artist" checked={f.artist === a.id} onChange={() => set("artist", a.id)} />
                      <span className="choice-title">{a.name}</span>
                      <span className="choice-meta">{a.role}</span>
                    </label>
                  ))}
                </div>
                {errors.artist && <p className="error" role="alert">{errors.artist}</p>}
              </fieldset>
            )}

            {step === 2 && (
              <fieldset>
                <legend>When works for you?</legend>
                <div className={`field ${errors.date ? "has-error" : ""}`}>
                  <label htmlFor="b-date">Date (Monday to Saturday)</label>
                  <input id="b-date" type="date" min={todayISO()} value={f.date} onChange={(e) => { set("date", e.target.value); set("time", ""); }} aria-invalid={!!errors.date} />
                  {errors.date && <p className="error" role="alert">{errors.date}</p>}
                </div>
                <p className="label">Start time</p>
                <div className="slots" role="group" aria-label="Start time">
                  {SLOTS.map((s) => {
                    const unavailable = (isToday && s.hour <= nowHour) || taken.includes(s.value);
                    return (
                      <button key={s.value} type="button" disabled={unavailable || !f.date} className={`slot ${f.time === s.value ? "active" : ""}`} aria-pressed={f.time === s.value} onClick={() => set("time", s.value)}>
                        {s.label}
                      </button>
                    );
                  })}
                </div>
                {!f.date && <p className="muted hint">Pick a date first to choose a time.</p>}
                {f.date && taken.length > 0 && <p className="muted hint">Greyed-out times are already booked.</p>}
                {errors.time && <p className="error" role="alert">{errors.time}</p>}
              </fieldset>
            )}

            {step === 3 && (
              <fieldset>
                <legend>Tell us about your tattoo</legend>
                <div className={`field ${errors.size ? "has-error" : ""}`}>
                  <label htmlFor="b-size">Rough size</label>
                  <select id="b-size" value={f.size} onChange={(e) => set("size", e.target.value)} aria-invalid={!!errors.size}>
                    <option value="">Choose a size</option>
                    {SIZES.map((s) => <option key={s}>{s}</option>)}
                  </select>
                  {errors.size && <p className="error" role="alert">{errors.size}</p>}
                </div>
                <div className="field">
                  <label htmlFor="b-place">Placement (optional)</label>
                  <input id="b-place" placeholder="e.g. inner forearm" value={f.placement} onChange={(e) => set("placement", e.target.value)} maxLength={120} />
                </div>
                <div className={`field ${errors.idea ? "has-error" : ""}`}>
                  <label htmlFor="b-idea">Your idea</label>
                  <textarea id="b-idea" rows="4" maxLength={1500} placeholder="Describe the design, style and what it means to you" value={f.idea} onChange={(e) => set("idea", e.target.value)} aria-invalid={!!errors.idea} />
                  {errors.idea && <p className="error" role="alert">{errors.idea}</p>}
                </div>

                <div className={`field ${errors.file ? "has-error" : ""}`}>
                  <span className="label" id="b-file-label">Picture of the tattoo you want (optional)</span>
                  {file && preview ? (
                    <div className="upload-preview">
                      <img src={preview} alt="Preview of your reference tattoo" />
                      <div>
                        <p className="file-name">{file.name}</p>
                        <p className="muted file-size">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                        <button type="button" className="btn btn-outline" onClick={removeFile}><FontAwesomeIcon icon={faXmark} /> Remove</button>
                      </div>
                    </div>
                  ) : (
                    <label
                      htmlFor="b-file"
                      className={`dropzone ${dragging ? "dragging" : ""}`}
                      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                      onDragLeave={() => setDragging(false)}
                      onDrop={(e) => { e.preventDefault(); setDragging(false); pickFile(e.dataTransfer.files?.[0]); }}
                    >
                      <FontAwesomeIcon icon={faImage} />
                      <span><strong>Tap to choose a photo</strong> or drag one here</span>
                      <span className="muted">JPG, PNG or WebP, up to {MAX_MB}MB</span>
                    </label>
                  )}
                  <input ref={fileInput} id="b-file" className="sr-only" type="file" accept={TYPES.join(",")} aria-labelledby="b-file-label" onChange={(e) => pickFile(e.target.files?.[0])} />
                  {errors.file && <p className="error" role="alert">{errors.file}</p>}
                </div>

                <div className="price-box">
                  <p><strong>About the price:</strong> tattoos start from KES 1,000. Ask the manager for your exact price before you book.</p>
                  <a href={askManager} target="_blank" rel="noopener noreferrer"><FontAwesomeIcon icon={faWhatsapp} /> Ask the manager on WhatsApp</a>
                </div>
                <div className={`field ${errors.agreedPrice ? "has-error" : ""}`}>
                  <label htmlFor="b-price">Price agreed with the manager, in KES (optional)</label>
                  <input id="b-price" inputMode="numeric" placeholder="e.g. 5000" value={f.agreedPrice} onChange={(e) => set("agreedPrice", e.target.value.replace(/\D/g, ""))} maxLength={7} />
                  {errors.agreedPrice && <p className="error" role="alert">{errors.agreedPrice}</p>}
                </div>
                <label className="check">
                  <input type="checkbox" checked={f.priceAck} onChange={(e) => set("priceAck", e.target.checked)} />
                  <span>I have discussed the price with the manager and I'm comfortable to book.</span>
                </label>
                {errors.priceAck && <p className="error" role="alert">{errors.priceAck}</p>}
              </fieldset>
            )}

            {step === 4 && (
              <fieldset>
                <legend>Where should we send your confirmation?</legend>
                <div className="field-row">
                  <div className={`field ${errors.name ? "has-error" : ""}`}>
                    <label htmlFor="b-name">Your name</label>
                    <input id="b-name" autoComplete="name" value={f.name} onChange={(e) => set("name", e.target.value)} aria-invalid={!!errors.name} maxLength={80} />
                    {errors.name && <p className="error" role="alert">{errors.name}</p>}
                  </div>
                  <div className={`field ${errors.phone ? "has-error" : ""}`}>
                    <label htmlFor="b-phone">Phone number</label>
                    <input id="b-phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="0712 345 678" value={f.phone} onChange={(e) => set("phone", e.target.value)} aria-invalid={!!errors.phone} />
                    {errors.phone && <p className="error" role="alert">{errors.phone}</p>}
                  </div>
                </div>
                <div className={`field ${errors.email ? "has-error" : ""}`}>
                  <label htmlFor="b-email">Email address</label>
                  <input id="b-email" type="email" inputMode="email" autoComplete="email" placeholder="you@example.com" value={f.email} onChange={(e) => set("email", e.target.value)} aria-invalid={!!errors.email} maxLength={120} />
                  {errors.email && <p className="error" role="alert">{errors.email}</p>}
                </div>
                <label className="check">
                  <input type="checkbox" checked={f.adult} onChange={(e) => set("adult", e.target.checked)} />
                  <span>I am 18 or older and will bring a valid ID.</span>
                </label>
                {errors.adult && <p className="error" role="alert">{errors.adult}</p>}
                {serverError && <p className="server-error" role="alert">{serverError}</p>}
              </fieldset>
            )}

            <div className="form-nav">
              {step > 0 && <button type="button" className="btn btn-outline" onClick={() => goTo(step - 1)} disabled={busy}>Back</button>}
              {step < STEPS.length - 1 ? (
                <button type="button" className="btn" onClick={next}>Continue</button>
              ) : (
                <button type="submit" className="btn" disabled={busy}>{busy ? "Booking…" : "Confirm booking"}</button>
              )}
            </div>
          </form>

          <aside className="summary" aria-label="Your booking">
            <h2 className="card-title">Your booking</h2>
            <dl>
              <div><dt>Service</dt><dd>{service?.name ?? "Not chosen"}</dd></div>
              <div><dt>Artist</dt><dd>{artist?.name ?? "Not chosen"}</dd></div>
              <div><dt>When</dt><dd>{f.date && slot ? `${prettyDate(f.date)}, ${slot.label}` : "Not chosen"}</dd></div>
              <div><dt>Price</dt><dd>From KES 1,000. Confirmed with the manager.</dd></div>
            </dl>
            {preview && <img className="summary-thumb" src={preview} alt="Your reference" />}
            <p className="muted">Have a question first? <Link to="/contact">Contact us</Link>.</p>
          </aside>
        </div>
      </div>
    </main>
  );
}

export default Booking;
