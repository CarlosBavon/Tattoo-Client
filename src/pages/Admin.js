import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { PageHeader } from "../components/Ui";
import { useAuth } from "../context/AuthContext";
import GoogleButton from "../components/admin/GoogleButton";
import AdminBookings from "../components/admin/AdminBookings";
import AdminGallery from "../components/admin/AdminGallery";
import AdminArtists from "../components/admin/AdminArtists";
import PageNotFound from "./PageNotFound";
import Seo from "../components/Seo";
import "../styles/Admin.css";

function Admin() {
  const { user, isAdmin, ready, busy, authError, signOut } = useAuth();
  const [params] = useSearchParams();
  const [tab, setTab] = useState("bookings");

  if (!ready) {
    return <main className="page"><Seo title="Admin" noindex /><div className="container"><p className="muted section" role="status">Checking your sign-in…</p></div></main>;
  }

  if (!isAdmin) {
    // Visitors who are not recognised just see a normal "page not found". The one-time sign-in for a new device lives at /admin?signin
    if (!params.has("signin")) return <PageNotFound />;
    return (
      <main className="page">
        <Seo title="Staff sign-in" noindex />
        <div className="container">
          <PageHeader caption="STAFF ONLY" title="SIGN IN" text="Use the Google account that has admin access. You only need to do this once on each device. After that this browser is recognised automatically." />
          <section className="section admin-login">
            <GoogleButton />
            {busy && <p className="muted" role="status">Signing you in…</p>}
            {authError && <p className="server-error" role="alert">{authError}</p>}
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="page">
      <Seo title="Admin" noindex />
      <div className="container">
        <PageHeader caption="STAFF ONLY" title="ADMIN" />
        <div className="admin-bar">
          <div className="admin-user">
            {user?.picture && <img src={user.picture} alt="" referrerPolicy="no-referrer" />}
            <div><strong>{user?.name}</strong><span className="muted">{user?.email}</span></div>
          </div>
          <button className="btn btn-outline small" onClick={signOut}>Sign out</button>
        </div>

        <div className="admin-tabs" role="tablist" aria-label="Admin sections">
          {[["bookings", "Bookings"], ["gallery", "Gallery"], ["artists", "Artists"]].map(([k, l]) => (
            <button key={k} role="tab" id={`tab-${k}`} aria-selected={tab === k} aria-controls={`panel-${k}`} className={`admin-tab ${tab === k ? "active" : ""}`} onClick={() => setTab(k)}>{l}</button>
          ))}
        </div>
        <section id={`panel-${tab}`} role="tabpanel" aria-labelledby={`tab-${tab}`} className="section">
          {tab === "bookings" ? <AdminBookings /> : tab === "gallery" ? <AdminGallery /> : <AdminArtists />}
        </section>
      </div>
    </main>
  );
}

export default Admin;
