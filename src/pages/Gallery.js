import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faXmark, faChevronLeft, faChevronRight } from "@fortawesome/free-solid-svg-icons";
import { ARTISTS, GALLERY, STYLES } from "../data/siteData";
import { PageHeader, ArtTile, CtaBand } from "../components/Ui";

function Gallery() {
  const [params] = useSearchParams();
  const [style, setStyle] = useState("All");
  const [artist, setArtist] = useState(params.get("artist") || "all");
  const [open, setOpen] = useState(null);
  const closeRef = useRef(null);

  const list = useMemo(
    () => GALLERY.filter((p) => (style === "All" || p.style === style) && (artist === "all" || p.artist === artist)),
    [style, artist]
  );
  const artistName = (id) => ARTISTS.find((a) => a.id === id)?.name ?? "";
  const current = open !== null ? list[open] : null;

  useEffect(() => {
    if (open === null) return;
    const step = (d) => setOpen((i) => (i + d + list.length) % list.length);
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, list.length]);

  const clear = () => { setStyle("All"); setArtist("all"); };
  const step = (d) => setOpen((i) => (i + d + list.length) % list.length);

  return (
    <main className="page">
      <div className="container">
        <PageHeader caption="OUR WORK" title="GALLERY" text="Healed and fresh work from the studio. Tap a piece to view it larger." />

        <div className="filters">
          <div className="chips" role="group" aria-label="Filter by style">
            {["All", ...STYLES].map((s) => (
              <button key={s} className={`chip ${style === s ? "active" : ""}`} aria-pressed={style === s} onClick={() => { setStyle(s); setOpen(null); }}>{s}</button>
            ))}
          </div>
          <label className="select-wrap">
            <span className="sr-only">Filter by artist</span>
            <select value={artist} onChange={(e) => { setArtist(e.target.value); setOpen(null); }}>
              <option value="all">All artists</option>
              {ARTISTS.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </label>
        </div>

        {list.length === 0 ? (
          <div className="empty">
            <p>No pieces match those filters yet.</p>
            <button className="btn btn-outline" onClick={clear}>Clear filters</button>
          </div>
        ) : (
          <section className="gallery-grid" aria-live="polite">
            {list.map((p, i) => (
              <button key={p.id} className="gallery-item" onClick={() => setOpen(i)} aria-label={`View ${p.title}`}>
                <ArtTile src={p.src} label={p.title} seed={p.id} ratio={p.ratio} />
                <span className="gallery-caption">{p.style} · {artistName(p.artist)}</span>
              </button>
            ))}
          </section>
        )}
        <CtaBand title="Want something like this?" text="Send us a reference and we will draw it up for you." />
      </div>

      {current && (
        <div className="lightbox" role="dialog" aria-modal="true" aria-label={current.title} onClick={() => setOpen(null)}>
          <button ref={closeRef} className="lb-btn lb-close" onClick={() => setOpen(null)} aria-label="Close"><FontAwesomeIcon icon={faXmark} /></button>
          <button className="lb-btn lb-prev" onClick={(e) => { e.stopPropagation(); step(-1); }} aria-label="Previous piece"><FontAwesomeIcon icon={faChevronLeft} /></button>
          <figure onClick={(e) => e.stopPropagation()}>
            <ArtTile src={current.src} label={current.title} seed={current.id} ratio={current.ratio} />
            <figcaption>
              <strong>{current.title}</strong>
              <span>{current.style} by {artistName(current.artist)}</span>
            </figcaption>
          </figure>
          <button className="lb-btn lb-next" onClick={(e) => { e.stopPropagation(); step(1); }} aria-label="Next piece"><FontAwesomeIcon icon={faChevronRight} /></button>
        </div>
      )}
    </main>
  );
}

export default Gallery;
