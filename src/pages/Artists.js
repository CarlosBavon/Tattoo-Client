import { Link } from "react-router-dom";
import { useArtists } from "../hooks/useArtists";
import { PageHeader, ArtTile, CtaBand } from "../components/Ui";
import Seo from "../components/Seo";

function Artists() {
  const { artists, loading } = useArtists();
  return (
    <main className="page">
      <Seo title="Our Artists" description="Meet the tattoo artists at Saxon Tattoo in Utawala, Nairobi. Fine line, realism, blackwork, traditional and more. Pick your artist and book online." path="/artists" />
      <div className="container">
        <PageHeader caption="THE TEAM" title="ARTISTS" text="Every artist has their own style. Pick the one whose work matches your idea, or tell us what you want and we will match you." />
        {loading ? (
          <p className="muted section" role="status">Loading artists…</p>
        ) : artists.length === 0 ? (
          <p className="empty">Our artist profiles are coming soon.</p>
        ) : (
          <section className="section grid">
            {artists.map((a, i) => (
              <article className="card" key={a.id}>
                <ArtTile src={a.photo} label={a.name} alt={`${a.name}, ${a.role || "artist"}`} seed={i} ratio="4/5" />
                <div className="card-body">
                  <h2 className="card-title">{a.name}</h2>
                  {a.role && <p className="muted">{a.role}</p>}
                  {a.bio && <p>{a.bio}</p>}
                  {a.styles?.length > 0 && <ul className="tags">{a.styles.map((s) => <li key={s}>{s}</li>)}</ul>}
                  <div className="card-actions">
                    <Link className="btn" to={`/booking?artist=${a.id}`}>Book {a.name}</Link>
                    <Link className="btn btn-outline" to={`/gallery?artist=${a.id}`}>See work</Link>
                  </div>
                </div>
              </article>
            ))}
          </section>
        )}
        <CtaBand />
      </div>
    </main>
  );
}

export default Artists;
