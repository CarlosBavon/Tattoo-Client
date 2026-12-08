import { useCallback, useEffect, useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCloudArrowUp, faTrash, faXmark, faPlay } from "@fortawesome/free-solid-svg-icons";
import { useAuth } from "../../context/AuthContext";
import { STYLES } from "../../data/siteData";
import { useArtists } from "../../hooks/useArtists";
import { mediaUrl } from "../../utils/mediaUrl";

const TYPES = ["image/jpeg", "image/png", "image/webp", "video/mp4", "video/webm", "video/quicktime"];
const MAX_IMAGE = 10 * 1024 * 1024;
const MAX_VIDEO = 60 * 1024 * 1024;
const mb = (n) => `${(n / 1024 / 1024).toFixed(1)} MB`;

function AdminGallery() {
  const { token, apiBase, request, signOut } = useAuth();
  const { artists } = useArtists();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [form, setForm] = useState({ title: "", style: "", artist: "" });
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState("");
  const [fileError, setFileError] = useState("");
  const [note, setNote] = useState("");
  const [dragging, setDragging] = useState(false);
  const [confirmId, setConfirmId] = useState("");
  const input = useRef(null);

  const load = useCallback(async () => {
    try {
      const r = await fetch(`${apiBase}/api/gallery`);
      const d = await r.json();
      setItems(d.items || []);
    } catch { setError("Could not load the gallery."); } finally { setLoading(false); }
  }, [apiBase]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, []);

  useEffect(() => {
    if (!file) { setPreview(""); return undefined; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const pick = (f) => {
    if (!f) return;
    setNote("");
    if (!TYPES.includes(f.type)) return setFileError("Use a JPG, PNG, WebP, MP4, WebM or MOV file.");
    if (f.type.startsWith("image/") && f.size > MAX_IMAGE) return setFileError("Photos can be up to 10MB.");
    if (f.type.startsWith("video/") && f.size > MAX_VIDEO) return setFileError("Videos can be up to 60MB.");
    setFileError("");
    setFile(f);
  };
  const clear = () => { setFile(null); setProgress(null); if (input.current) input.current.value = ""; };

  const upload = (ev) => {
    ev.preventDefault();
    if (!file) return setFileError("Choose a photo or video first.");
    setError(""); setNote(""); setProgress(0);
    const body = new FormData();
    body.append("title", form.title);
    body.append("style", form.style);
    body.append("artist", form.artist);
    body.append("media", file);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${apiBase}/api/admin/gallery`);
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) setProgress(Math.round((e.loaded / e.total) * 100)); };
    xhr.onload = () => {
      let d = {};
      try { d = JSON.parse(xhr.responseText); } catch { /* not json */ }
      if (xhr.status >= 200 && xhr.status < 300) {
        setItems((all) => [d.item, ...all]);
        setNote("Uploaded. It's now live in the gallery.");
        setForm({ title: "", style: "", artist: "" });
        clear();
      } else {
        if (xhr.status === 401) signOut();
        setError(d.error || "Upload failed.");
        setProgress(null);
      }
    };
    xhr.onerror = () => { setError("Could not reach the server."); setProgress(null); };
    xhr.send(body);
  };

  const remove = async (id) => {
    setError(""); setNote("");
    try {
      await request(`/api/admin/gallery/${id}`, { method: "DELETE" });
      setItems((all) => all.filter((i) => i.id !== id));
      setConfirmId("");
      setNote("Removed from the gallery.");
    } catch (e) { setError(e.message); }
  };

  const uploading = progress !== null;
  const isVideo = file?.type.startsWith("video/");

  return (
    <div className="admin-panel">
      <form className="form admin-upload card card-body" onSubmit={upload} noValidate>
        <h2 className="card-title">Add to the gallery</h2>

        <div className={`field ${fileError ? "has-error" : ""}`}>
          {file && preview ? (
            <div className="upload-preview">
              {isVideo ? <video src={preview} controls muted playsInline /> : <img src={preview} alt="Preview of the upload" />}
              <div>
                <p className="file-name">{file.name}</p>
                <p className="muted file-size">{isVideo ? "Video" : "Photo"} · {mb(file.size)}</p>
                <button type="button" className="btn btn-outline small" onClick={clear} disabled={uploading}><FontAwesomeIcon icon={faXmark} /> Remove</button>
              </div>
            </div>
          ) : (
            <label
              htmlFor="g-file"
              className={`dropzone ${dragging ? "dragging" : ""}`}
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => { e.preventDefault(); setDragging(false); pick(e.dataTransfer.files?.[0]); }}
            >
              <FontAwesomeIcon icon={faCloudArrowUp} />
              <span><strong>Tap to choose a photo or video</strong> or drag it here</span>
              <span className="muted">JPG, PNG, WebP up to 10MB · MP4, WebM, MOV up to 60MB</span>
            </label>
          )}
          <input ref={input} id="g-file" className="sr-only" type="file" accept={TYPES.join(",")} onChange={(e) => pick(e.target.files?.[0])} aria-label="Photo or video file" />
          {fileError && <p className="error" role="alert">{fileError}</p>}
        </div>

        <div className="field">
          <label htmlFor="g-title">Title (optional)</label>
          <input id="g-title" maxLength={80} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Wildflower stem" />
        </div>
        <div className="field-row">
          <div className="field">
            <label htmlFor="g-style">Style</label>
            <select id="g-style" value={form.style} onChange={(e) => setForm({ ...form, style: e.target.value })}>
              <option value="">No style</option>
              {STYLES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="g-artist">Artist</label>
            <select id="g-artist" value={form.artist} onChange={(e) => setForm({ ...form, artist: e.target.value })}>
              <option value="">No artist</option>
              {artists.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
        </div>

        {uploading && (
          <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
            <div style={{ width: `${progress}%` }} /><span>{progress === 100 ? "Processing…" : `${progress}%`}</span>
          </div>
        )}
        {error && <p className="server-error" role="alert">{error}</p>}
        {note && <p className="admin-note" role="status">{note}</p>}
        <div><button className="btn" type="submit" disabled={uploading}>{uploading ? "Uploading…" : "Upload to gallery"}</button></div>
      </form>

      <h2 className="section-title">LIVE IN THE GALLERY ({items.length})</h2>
      {loading && <p className="muted">Loading…</p>}
      {!loading && items.length === 0 && <p className="empty">Nothing uploaded yet. Until you add something, visitors see placeholder tiles.</p>}
      <ul className="admin-grid">
        {items.map((i) => (
          <li key={i.id} className="admin-tile">
            <div className="admin-thumb">
              {i.type === "video" ? <video src={`${mediaUrl(i.url)}#t=0.1`} preload="metadata" muted playsInline /> : <img src={mediaUrl(i.url)} alt={i.title} loading="lazy" />}
              {i.type === "video" && <span className="video-badge"><FontAwesomeIcon icon={faPlay} /> Video</span>}
            </div>
            <p className="admin-tile-title">{i.title}</p>
            <p className="muted admin-tile-meta">{[i.style, artists.find((a) => a.id === i.artist)?.name].filter(Boolean).join(" · ") || "No style or artist"}</p>
            {confirmId === i.id ? (
              <div className="booking-actions">
                <button className="btn btn-danger small" onClick={() => remove(i.id)}>Delete</button>
                <button className="btn btn-outline small" onClick={() => setConfirmId("")}>Keep</button>
              </div>
            ) : (
              <button className="btn btn-outline small" onClick={() => setConfirmId(i.id)} aria-label={`Delete ${i.title}`}><FontAwesomeIcon icon={faTrash} /> Delete</button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default AdminGallery;
