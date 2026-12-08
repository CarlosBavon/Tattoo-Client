import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faXmark, faChevronLeft, faChevronRight, faPlay } from "@fortawesome/free-solid-svg-icons";
import { GALLERY, STYLES } from "../data/siteData";
import { useArtists } from "../hooks/useArtists";
import { mediaUrl } from "../utils/mediaUrl";
import { PageHeader, ArtTile, CtaBand } from "../components/Ui";
import Seo from "../components/Seo";
import "../styles/Admin.css";

const API = process.env.REACT_APP_API_URL || "";

// Photo or video from the admin, or a placeholder tile when there is no file yet
function Media({ item, big = false }) {
  if (!item.src) return <ArtTile label={item.title} seed={item.id} ratio={item.ratio || "4/5"} />;
  if (item.type === "video") {
    return big
      ? <video className="media" src={item.src} controls autoPlay playsInline aria-label={item.title} />
      : <video className="media" src={`${item.src}#t=0.1`} preload="metadata" muted playsInline aria-label={item.title} />;
  }
  return <img className="media" src={item.src} alt={item.title} loading={big ? "eager" : "lazy"} />;
}

function Gallery() {
  const [params] = useSearchParams();
  const { artists } = useArtists();
  const [uploaded, setUploaded] = useState(null); // null = still loading
  const [style, setStyle] = useState("All");
  const [artist, setArtist] = useState(params.get("artist") || "all");
  const [open, setOpen] = useState(null);
  const closeRef = useRef(null);

  // Real uploads from the admin page. If there are none yet, show the sample tiles.
  useEffect(() => {
    const ctrl = new AbortController();
    fetch(`${API}/api/gallery`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d) => setUploaded((d.items || []).map((i) => ({ ...i, src: mediaUrl(i.url) }))))
      .catch((e) => { if (e.name !== "AbortError") setUploaded([]); });
    return () => ctrl.abort();
  }, []);

  const all = uploaded && uploaded.length ? uploaded : GALLERY;
  const list = useMemo(
    () => all.filter((p) => (style === "All" || p.style === style) && (artist === "all" || p.artist === artist)),
    [all, style, artist]
  );
  const artistName = (id) => artists.find((a) => a.id === id)?.name ?? "";
  const current = open !== null ? list[open] : null;
  const caption = (p) => [p.style, artistName(p.artist)].filter(Boolean).join(" · ") || "Saxon Tattoo";

  const step = (d) => setOpen((i) => (i + d + list.length) % list.length);

  useEffect(() => {
    if (open === null) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowRight") setOpen((i) => (i + 1) % list.length);
      if (e.key === "ArrowLeft") setOpen((i) => (i - 1 + list.length) % list.length);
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

  return (
    <main className="page">
      <Seo title="Tattoo Gallery" description="Browse tattoos by our Nairobi artists: fine line, realism, blackwork, traditional, lettering and cover-ups. Photos and videos of fresh and healed work." path="/gallery" />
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
              {artists.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </label>
        </div>

        {uploaded === null ? (
          <p className="muted section" role="status">Loading gallery…</p>
        ) : list.length === 0 ? (
          <div className="empty">
            <p>No pieces match those filters yet.</p>
            <button className="btn btn-outline" onClick={clear}>Clear filters</button>
          </div>
        ) : (
          <section className="gallery-grid" aria-live="polite">
            {list.map((p, i) => (
              <button key={p.id} className="gallery-item" onClick={() => setOpen(i)} aria-label={`View ${p.title}`}>
                <Media item={p} />
                {p.type === "video" && <span className="video-badge"><FontAwesomeIcon icon={faPlay} /> Video</span>}
                <span className="gallery-caption">{caption(p)}</span>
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
            <Media key={current.id} item={current} big />
            <figcaption>
              <strong>{current.title}</strong>
              <span>{caption(current)}</span>
            </figcaption>
          </figure>
          <button className="lb-btn lb-next" onClick={(e) => { e.stopPropagation(); step(1); }} aria-label="Next piece"><FontAwesomeIcon icon={faChevronRight} /></button>
        </div>
      )}
    </main>
  );
}

export default Gallery;
