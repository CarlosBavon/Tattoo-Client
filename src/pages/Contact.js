import { useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faLocationDot, faClock } from "@fortawesome/free-solid-svg-icons";
import { faWhatsapp, faInstagram, faTiktok } from "@fortawesome/free-brands-svg-icons";
import { SHOP, waLink } from "../data/siteData";
import { PageHeader } from "../components/Ui";
import Seo from "../components/Seo";

const TOPICS = ["Booking question", "Pricing", "Cover-up", "Aftercare help", "Something else"];
const PHONE = /^(?:\+?254|0)?[17]\d{8}$/;

function Contact() {
  const [f, setF] = useState({ name: "", phone: "", topic: TOPICS[0], message: "" });
  const [errors, setErrors] = useState({});
  const [sent, setSent] = useState(false);

  const set = (k, v) => { setF((p) => ({ ...p, [k]: v })); setErrors((e) => ({ ...e, [k]: undefined })); };

  const submit = (e) => {
    e.preventDefault();
    const err = {};
    if (f.name.trim().length < 2) err.name = "Enter your name.";
    if (!PHONE.test(f.phone.replace(/[\s-]/g, ""))) err.phone = "Enter a valid Kenyan number, like 0712 345 678.";
    if (f.message.trim().length < 10) err.message = "Write a short message (10+ characters).";
    setErrors(err);
    if (Object.keys(err).length) return;
    const text = `Hi Saxon Tattoo, ${f.topic.toLowerCase()}.\n\n${f.message.trim()}\n\nName: ${f.name.trim()}\nPhone: ${f.phone.trim()}`;
    window.open(waLink(text), "_blank", "noopener,noreferrer");
    setSent(true);
  };

  return (
    <main className="page">
      <Seo title="Contact & Location" description="Find Saxon Tattoo in Utawala, Shooters, Nairobi. Open Monday to Saturday, 10 AM to 8 PM. Message us on WhatsApp, Instagram or TikTok." path="/contact" />
      <div className="container">
        <PageHeader caption="GET IN TOUCH" title="CONTACT" text="The quickest way to reach us is WhatsApp. Fill in the form and we will open a chat with your message ready to send." />
        <section className="section two-col contact-grid">
          <div>
            {sent ? (
              <div className="success" role="status">
                <h2 className="card-title">Message ready</h2>
                <p>WhatsApp should have opened with your message. If it did not, tap the button below.</p>
                <div className="card-actions">
                  <a className="btn" href={waLink()} target="_blank" rel="noopener noreferrer">Open WhatsApp</a>
                  <button className="btn btn-outline" onClick={() => setSent(false)}>Send another</button>
                </div>
              </div>
            ) : (
              <form className="form" onSubmit={submit} noValidate>
                <div className={`field ${errors.name ? "has-error" : ""}`}>
                  <label htmlFor="c-name">Your name</label>
                  <input id="c-name" autoComplete="name" value={f.name} onChange={(e) => set("name", e.target.value)} aria-invalid={!!errors.name} aria-describedby="c-name-e" />
                  <p className="error" id="c-name-e">{errors.name}</p>
                </div>
                <div className={`field ${errors.phone ? "has-error" : ""}`}>
                  <label htmlFor="c-phone">Phone number</label>
                  <input id="c-phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="0712 345 678" value={f.phone} onChange={(e) => set("phone", e.target.value)} aria-invalid={!!errors.phone} aria-describedby="c-phone-e" />
                  <p className="error" id="c-phone-e">{errors.phone}</p>
                </div>
                <div className="field">
                  <label htmlFor="c-topic">What is this about?</label>
                  <select id="c-topic" value={f.topic} onChange={(e) => set("topic", e.target.value)}>
                    {TOPICS.map((t) => <option key={t}>{t}</option>)}
                  </select>
                </div>
                <div className={`field ${errors.message ? "has-error" : ""}`}>
                  <label htmlFor="c-msg">Message</label>
                  <textarea id="c-msg" rows="5" value={f.message} onChange={(e) => set("message", e.target.value)} aria-invalid={!!errors.message} aria-describedby="c-msg-e" />
                  <p className="error" id="c-msg-e">{errors.message}</p>
                </div>
                <button className="btn" type="submit"><FontAwesomeIcon icon={faWhatsapp} /> Send on WhatsApp</button>
              </form>
            )}
          </div>

          <aside className="info-stack">
            <div className="card card-body">
              <p className="info-line"><FontAwesomeIcon icon={faLocationDot} /> {SHOP.location}</p>
              <p className="info-line"><FontAwesomeIcon icon={faClock} /> {SHOP.hours}</p>
              <div className="card-actions">
                <a className="btn btn-outline" href={waLink()} target="_blank" rel="noopener noreferrer"><FontAwesomeIcon icon={faWhatsapp} /> WhatsApp</a>
                <a className="btn btn-outline" href={SHOP.instagram} target="_blank" rel="noopener noreferrer"><FontAwesomeIcon icon={faInstagram} /> Instagram</a>
                <a className="btn btn-outline" href={SHOP.tiktok} target="_blank" rel="noopener noreferrer"><FontAwesomeIcon icon={faTiktok} /> TikTok</a>
              </div>
            </div>
            <div className="map">
              <iframe title="Saxon Tattoo location map" loading="lazy" referrerPolicy="no-referrer-when-downgrade" src={`https://www.google.com/maps?q=${encodeURIComponent(SHOP.mapQuery)}&output=embed`} />
            </div>
          </aside>
        </section>
      </div>
    </main>
  );
}

export default Contact;
