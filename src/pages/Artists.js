import { Link } from "react-router-dom";
import { ARTISTS } from "../data/siteData";
import { PageHeader, ArtTile, CtaBand } from "../components/Ui";

function Artists() {
  return (
    <main className="page">
      <div className="container">
        <PageHeader caption="THE TEAM" title="ARTISTS" text="Every artist has their own style. Pick the one whose work matches your idea, or tell us what you want and we will match you." />
        <section className="section grid">
          {ARTISTS.map((a, i) => (
            <article className="card" key={a.id}>
              <ArtTile label={a.name} seed={i} ratio="4/5" />
              <div className="card-body">
                <h2 className="card-title">{a.name}</h2>
                <p className="muted">{a.role}</p>
                <p>{a.bio}</p>
                <ul className="tags">{a.styles.map((s) => <li key={s}>{s}</li>)}</ul>
                <div className="card-actions">
                  <Link className="btn" to={`/booking?artist=${a.id}`}>Book {a.name}</Link>
                  <Link className="btn btn-outline" to={`/gallery?artist=${a.id}`}>See work</Link>
                </div>
              </div>
            </article>
          ))}
        </section>
        <CtaBand />
      </div>
    </main>
  );
}

export default Artists;
