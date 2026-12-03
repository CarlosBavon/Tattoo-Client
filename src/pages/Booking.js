import { useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faWhatsapp } from "@fortawesome/free-brands-svg-icons";
import { faCheck, faCopy } from "@fortawesome/free-solid-svg-icons";
import { ARTISTS, SERVICES, SIZES, SLOTS, waLink } from "../data/siteData";
import { PageHeader } from "../components/Ui";

const STEPS = ["Service", "Artist", "Date & time", "Details"];
const ANY = { id: "any", name: "Any available artist", role: "We match you to the best fit" };
const PHONE = /^(?:\+?254|0)?[17]\d{8}$/;

const todayISO = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
};
const parseDate = (iso) => new Date(`${iso}T12:00:00`);
const prettyDate = (iso) => parseDate(iso).toLocaleDateString("en-KE", { weekday: "short", day: "numeric", month: "short", year: "numeric" });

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
    if (f.name.trim().length < 2) e.name = "Enter your name.";
    if (!PHONE.test(f.phone.replace(/[\s-]/g, ""))) e.phone = "Enter a valid Kenyan number, like 0712 345 678.";
    if (!f.size) e.size = "Choose a rough size.";
    if (f.idea.trim().length < 10) e.idea = "Describe your idea in a few words (10+ characters).";
    if (!f.adult) e.adult = "You must be 18 or older to book.";
  }
  return e;
}

function Booking() {
  const [params] = useSearchParams();
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState(false);
  const top = useRef(null);
  const [f, setF] = useState({
    service: SERVICES.some((s) => s.id === params.get("service")) ? params.get("service") : "",
    artist: ARTISTS.some((a) => a.id === params.get("artist")) ? params.get("artist") : "",
    date: "", time: "", size: "", placement: "", idea: "", name: "", phone: "", adult: false,
  });

  const set = (k, v) => { setF((p) => ({ ...p, [k]: v })); setErrors((e) => ({ ...e, [k]: undefined })); };
  const service = SERVICES.find((s) => s.id === f.service);
  const artist = [ANY, ...ARTISTS].find((a) => a.id === f.artist);
  const slot = SLOTS.find((s) => s.value === f.time);
  const isToday = f.date === todayISO();
  const nowHour = new Date().getHours();

  const goTo = (n) => { setStep(n); top.current?.scrollIntoView({ behavior: "smooth", block: "start" }); };
  const next = () => {
    const e = validate(step, f);
    setErrors(e);
    if (!Object.keys(e).length) goTo(step + 1);
  };

  const submit = (ev) => {
    ev.preventDefault();
    const e = validate(3, f);
    setErrors(e);
    if (Object.keys(e).length) return;
    const text = [
      "New booking request for Saxon Tattoo",
      `Service: ${service.name}`,
      `Artist: ${artist.name}`,
      `Date: ${prettyDate(f.date)} at ${slot.label}`,
      `Size: ${f.size}`,
      f.placement.trim() && `Placement: ${f.placement.trim()}`,
      `Idea: ${f.idea.trim()}`,
      `Name: ${f.name.trim()}`,
      `Phone: ${f.phone.trim()}`,
    ].filter(Boolean).join("\n");
    setMessage(text);
    window.open(waLink(text), "_blank", "noopener,noreferrer");
  };

  const copy = async () => {
    try { await navigator.clipboard.writeText(message); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* clipboard unavailable */ }
  };

  const reset = () => {
    setMessage(""); setStep(0); setErrors({});
    setF({ service: "", artist: "", date: "", time: "", size: "", placement: "", idea: "", name: "", phone: "", adult: false });
  };

  if (message) {
    return (
      <main className="page">
        <div className="container">
          <PageHeader caption="REQUEST READY" title="ALMOST DONE" />
          <section className="section success" role="status">
            <p>WhatsApp should have opened with your request. <strong>Send the message there</strong> and we will reply to confirm your slot, quote and any deposit.</p>
            <p className="muted">Pop-up blocked? Use the buttons below. You can also attach reference photos in the chat.</p>
            <pre className="message-preview">{message}</pre>
            <div className="card-actions">
              <a className="btn" href={waLink(message)} target="_blank" rel="noopener noreferrer"><FontAwesomeIcon icon={faWhatsapp} /> Open WhatsApp</a>
              <button className="btn btn-outline" onClick={copy}><FontAwesomeIcon icon={copied ? faCheck : faCopy} /> {copied ? "Copied" : "Copy details"}</button>
              <button className="btn btn-outline" onClick={reset}>Make another request</button>
            </div>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="page">
      <div className="container">
        <PageHeader caption="BOOK YOUR SPOT" title="BOOKING" text="Four quick steps. We send your request to our WhatsApp and confirm the time, quote and any deposit with you there." />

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
            {step === 0 && (
              <fieldset>
                <legend>What are you booking?</legend>
                <div className="choices">
                  {SERVICES.map((s) => (
                    <label key={s.id} className={`choice ${f.service === s.id ? "selected" : ""}`}>
                      <input type="radio" name="service" checked={f.service === s.id} onChange={() => set("service", s.id)} />
                      <span className="choice-title">{s.name}</span>
                      <span className="choice-meta">{s.from}</span>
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
                  {[...ARTISTS, ANY].map((a) => (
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
                    const past = isToday && s.hour <= nowHour;
                    return (
                      <button key={s.value} type="button" disabled={past || !f.date} className={`slot ${f.time === s.value ? "active" : ""}`} aria-pressed={f.time === s.value} onClick={() => set("time", s.value)}>
                        {s.label}
                      </button>
                    );
                  })}
                </div>
                {!f.date && <p className="muted hint">Pick a date first to choose a time.</p>}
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
                  <input id="b-place" placeholder="e.g. inner forearm" value={f.placement} onChange={(e) => set("placement", e.target.value)} />
                </div>
                <div className={`field ${errors.idea ? "has-error" : ""}`}>
                  <label htmlFor="b-idea">Your idea</label>
                  <textarea id="b-idea" rows="4" placeholder="Describe the design, style and what it means to you" value={f.idea} onChange={(e) => set("idea", e.target.value)} aria-invalid={!!errors.idea} />
                  {errors.idea && <p className="error" role="alert">{errors.idea}</p>}
                </div>
                <div className="field-row">
                  <div className={`field ${errors.name ? "has-error" : ""}`}>
                    <label htmlFor="b-name">Your name</label>
                    <input id="b-name" autoComplete="name" value={f.name} onChange={(e) => set("name", e.target.value)} aria-invalid={!!errors.name} />
                    {errors.name && <p className="error" role="alert">{errors.name}</p>}
                  </div>
                  <div className={`field ${errors.phone ? "has-error" : ""}`}>
                    <label htmlFor="b-phone">Phone number</label>
                    <input id="b-phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="0712 345 678" value={f.phone} onChange={(e) => set("phone", e.target.value)} aria-invalid={!!errors.phone} />
                    {errors.phone && <p className="error" role="alert">{errors.phone}</p>}
                  </div>
                </div>
                <label className="check">
                  <input type="checkbox" checked={f.adult} onChange={(e) => set("adult", e.target.checked)} />
                  <span>I am 18 or older and will bring a valid ID.</span>
                </label>
                {errors.adult && <p className="error" role="alert">{errors.adult}</p>}
              </fieldset>
            )}

            <div className="form-nav">
              {step > 0 && <button type="button" className="btn btn-outline" onClick={() => goTo(step - 1)}>Back</button>}
              {step < 3 ? (
                <button type="button" className="btn" onClick={next}>Continue</button>
              ) : (
                <button type="submit" className="btn"><FontAwesomeIcon icon={faWhatsapp} /> Send request on WhatsApp</button>
              )}
            </div>
          </form>

          <aside className="summary" aria-label="Your request">
            <h2 className="card-title">Your request</h2>
            <dl>
              <div><dt>Service</dt><dd>{service?.name ?? "Not chosen"}</dd></div>
              <div><dt>Artist</dt><dd>{artist?.name ?? "Not chosen"}</dd></div>
              <div><dt>When</dt><dd>{f.date && slot ? `${prettyDate(f.date)}, ${slot.label}` : "Not chosen"}</dd></div>
              {service && <div><dt>Price</dt><dd>{service.from}</dd></div>}
            </dl>
            <p className="muted">Not ready? <Link to="/contact">Ask us a question first</Link>.</p>
          </aside>
        </div>
      </div>
    </main>
  );
}

export default Booking;
