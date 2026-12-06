import { useEffect, useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPlus, faTrash, faPen, faXmark, faCloudArrowUp } from "@fortawesome/free-solid-svg-icons";
import { useAuth } from "../../context/AuthContext";
import { refreshArtists, useArtists } from "../../hooks/useArtists";

const TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX = 5 * 1024 * 1024;
const EMPTY = { name: "", role: "", bio: "", styles: "" };
const parseStyles = (s) => s.split(",").map((x) => x.trim()).filter(Boolean);

function AdminArtists() {
  const { request } = useAuth();
  const { artists, loading } = useArtists();
  const [editing, setEditing] = useState(null); // null, "new", or an artist id
  const [form, setForm] = useState(EMPTY);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [removePhoto, setRemovePhoto] = useState(false);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmId, setConfirmId] = useState("");
  const [dragging, setDragging] = useState(false);
  const input = useRef(null);
  const formTop = useRef(null);

  const current = editing && editing !== "new" ? artists.find((a) => a.id === editing) : null;

  useEffect(() => { refreshArtists(); }, []);

  useEffect(() => {
    if (!file) { setPreview(""); return undefined; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const clearFile = () => { setFile(null); if (input.current) input.current.value = ""; };

  const open = (a) => {
    setEditing(a ? a.id : "new");
    setForm(a ? { name: a.name, role: a.role || "", bio: a.bio || "", styles: (a.styles || []).join(", ") } : EMPTY);
    clearFile(); setRemovePhoto(false); setErrors({}); setError(""); setNote("");
    setTimeout(() => formTop.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
  };
  const close = () => { setEditing(null); clearFile(); setRemovePhoto(false); };

  const pick = (f) => {
    if (!f) return;
    if (!TYPES.includes(f.type)) return setErrors((e) => ({ ...e, file: "Use a JPG, PNG or WebP photo." }));
    if (f.size > MAX) return setErrors((e) => ({ ...e, file: "Photos can be up to 5MB." }));
    setErrors((e) => ({ ...e, file: undefined }));
    setRemovePhoto(false);
    setFile(f);
  };

  const set = (k, v) => { setForm((p) => ({ ...p, [k]: v })); setErrors((e) => ({ ...e, [k]: undefined })); };

  const check = () => {
    const e = {};
    if (form.name.trim().length < 2 || form.name.trim().length > 40) e.name = "Enter a name (2 to 40 characters).";
    if (form.role.length > 60) e.role = "Keep the role under 60 characters.";
    if (form.bio.length > 600) e.bio = "Keep the bio under 600 characters.";
    const st = parseStyles(form.styles);
    if (st.length > 8 || st.some((s) => s.length > 30)) e.styles = "Use up to 8 styles, each under 30 characters.";
    return e;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    const e = check();
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true); setError("");
    const fd = new FormData();
    fd.append("name", form.name.trim());
    fd.append("role", form.role.trim());
    fd.append("bio", form.bio.trim());
    fd.append("styles", form.styles);
    fd.append("removePhoto", String(removePhoto));
    if (file) fd.append("photo", file);
    const isNew = editing === "new";
    try {
      await request(isNew ? "/api/admin/artists" : `/api/admin/artists/${editing}`, { method: isNew ? "POST" : "PATCH", form: fd });
      await refreshArtists();
      setNote(`${form.name.trim()} ${isNew ? "added" : "updated"}. It's live on the website now.`);
      close();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (a) => {
    setError(""); setNote("");
    try {
      await request(`/api/admin/artists/${a.id}`, { method: "DELETE" });
      await refreshArtists();
      setConfirmId("");
      if (editing === a.id) close();
      setNote(`${a.name} removed.`);
    } catch (err) { setError(err.message); }
  };

  const showExisting = !file && current?.photo && !removePhoto;

  return (
    <div className="admin-panel">
      <div className="admin-toolbar">
        <p className="muted">These profiles appear on the Artists page and in the booking form.</p>
        {editing === null && <button className="btn small" onClick={() => open(null)}><FontAwesomeIcon icon={faPlus} /> Add artist</button>}
      </div>

      {note && <p className="admin-note" role="status">{note}</p>}
      {error && editing === null && <p className="server-error" role="alert">{error}</p>}

      {editing !== null && (
        <form className="form admin-upload card card-body" onSubmit={submit} noValidate ref={formTop}>
          <h2 className="card-title">{editing === "new" ? "Add an artist" : `Edit ${current?.name || "artist"}`}</h2>

          <div className="field-row">
            <div className={`field ${errors.name ? "has-error" : ""}`}>
              <label htmlFor="a-name">Name</label>
              <input id="a-name" value={form.name} maxLength={40} onChange={(e) => set("name", e.target.value)} aria-invalid={!!errors.name} />
              {errors.name && <p className="error" role="alert">{errors.name}</p>}
            </div>
            <div className={`field ${errors.role ? "has-error" : ""}`}>
              <label htmlFor="a-role">Role (optional)</label>
              <input id="a-role" value={form.role} maxLength={60} placeholder="e.g. Fine line artist" onChange={(e) => set("role", e.target.value)} />
              {errors.role && <p className="error" role="alert">{errors.role}</p>}
            </div>
          </div>
          <div className={`field ${errors.bio ? "has-error" : ""}`}>
            <label htmlFor="a-bio">Bio (optional)</label>
            <textarea id="a-bio" rows="4" maxLength={600} value={form.bio} onChange={(e) => set("bio", e.target.value)} placeholder="A few lines about their style and experience" />
            <p className="muted hint">{form.bio.length}/600</p>
            {errors.bio && <p className="error" role="alert">{errors.bio}</p>}
          </div>
          <div className={`field ${errors.styles ? "has-error" : ""}`}>
            <label htmlFor="a-styles">Styles (optional, separate with commas)</label>
            <input id="a-styles" value={form.styles} placeholder="Fine line, Botanical, Minimal" onChange={(e) => set("styles", e.target.value)} />
            {errors.styles && <p className="error" role="alert">{errors.styles}</p>}
          </div>

          <div className={`field ${errors.file ? "has-error" : ""}`}>
            <span className="label">Photo (optional)</span>
            {file && preview ? (
              <div className="upload-preview">
                <img src={preview} alt={`New portrait of ${form.name || "the artist"}`} />
                <div>
                  <p className="file-name">{file.name}</p>
                  <button type="button" className="btn btn-outline small" onClick={clearFile}><FontAwesomeIcon icon={faXmark} /> Remove</button>
                </div>
              </div>
            ) : showExisting ? (
              <div className="upload-preview">
                <img src={current.photo} alt={`Current portrait of ${current.name}`} />
                <div>
                  <p className="muted file-size">Current portrait</p>
                  <label htmlFor="a-file" className="btn btn-outline small replace-btn">Replace</label>
                  <button type="button" className="btn btn-outline small" onClick={() => setRemovePhoto(true)}><FontAwesomeIcon icon={faXmark} /> Remove portrait</button>
                </div>
              </div>
            ) : (
              <label
                htmlFor="a-file"
                className={`dropzone ${dragging ? "dragging" : ""}`}
                onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => { e.preventDefault(); setDragging(false); pick(e.dataTransfer.files?.[0]); }}
              >
                <FontAwesomeIcon icon={faCloudArrowUp} />
                <span><strong>Tap to choose a portrait</strong> or drag it here</span>
                <span className="muted">{removePhoto ? "The current portrait will be removed when you save." : "JPG, PNG or WebP, up to 5MB. A portrait shape works best."}</span>
              </label>
            )}
            <input ref={input} id="a-file" className="sr-only" type="file" accept={TYPES.join(",")} onChange={(e) => pick(e.target.files?.[0])} aria-label="Artist portrait" />
            {errors.file && <p className="error" role="alert">{errors.file}</p>}
          </div>

          {error && <p className="server-error" role="alert">{error}</p>}
          <div className="booking-actions">
            <button className="btn" type="submit" disabled={busy}>{busy ? "Saving…" : editing === "new" ? "Add artist" : "Save changes"}</button>
            <button className="btn btn-outline" type="button" onClick={close} disabled={busy}>Cancel</button>
          </div>
        </form>
      )}

      <h2 className="section-title">ARTISTS ({artists.length})</h2>
      {loading && <p className="muted">Loading…</p>}
      {!loading && artists.length === 0 && <p className="empty">No artists yet. Add your first one above.</p>}
      <ul className="admin-grid artist-admin-grid">
        {artists.map((a) => (
          <li key={a.id} className="admin-tile">
            <div className="admin-thumb">
              {a.photo ? <img src={a.photo} alt={`Portrait of ${a.name}`} loading="lazy" /> : <span className="avatar-fallback" aria-hidden="true">{a.name.charAt(0)}</span>}
            </div>
            <p className="admin-tile-title">{a.name}</p>
            <p className="muted admin-tile-meta">{[a.role, (a.styles || []).join(", ")].filter(Boolean).join(" · ") || "No details yet"}</p>
            {confirmId === a.id ? (
              <div>
                <p className="muted admin-tile-meta">Delete {a.name}? Past bookings keep their name. Gallery items lose the tag.</p>
                <div className="booking-actions">
                  <button className="btn btn-danger small" onClick={() => remove(a)}>Delete</button>
                  <button className="btn btn-outline small" onClick={() => setConfirmId("")}>Keep</button>
                </div>
              </div>
            ) : (
              <div className="booking-actions">
                <button className="btn btn-outline small" onClick={() => open(a)} aria-label={`Edit ${a.name}`}><FontAwesomeIcon icon={faPen} /> Edit</button>
                <button className="btn btn-outline small" onClick={() => setConfirmId(a.id)} aria-label={`Delete ${a.name}`}><FontAwesomeIcon icon={faTrash} /> Delete</button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default AdminArtists;
