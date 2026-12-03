import { Link } from "react-router-dom";

export function PageHeader({ caption, title, text }) {
  return (
    <header className="page-header">
      {caption && <p className="page-caption">{caption}</p>}
      <h1 className="page-title">{title}</h1>
      {text && <p className="page-text">{text}</p>}
    </header>
  );
}

export function ArtTile({ src, label, seed = 0, ratio = "4/5", alt = "" }) {
  if (src) return <img className="art-tile" src={src} alt={alt || label} style={{ aspectRatio: ratio }} loading="lazy" />;
  return (
    <div className="art-tile art-placeholder" style={{ "--h": 22 + ((seed * 7) % 18), aspectRatio: ratio }} role="img" aria-label={`${label} (image coming soon)`}>
      <span>{label}</span>
    </div>
  );
}

export function CtaBand({ title = "Ready for your next piece?", text = "Tell us your idea and we will find the right artist and time." }) {
  return (
    <section className="cta-band">
      <div>
        <h2>{title}</h2>
        <p>{text}</p>
      </div>
      <Link to="/booking" className="btn">Book your spot</Link>
    </section>
  );
}

export function Accordion({ items }) {
  return (
    <div className="accordion">
      {items.map((i) => (
        <details key={i.q} className="acc-item">
          <summary>{i.q}</summary>
          <p>{i.a}</p>
        </details>
      ))}
    </div>
  );
}
