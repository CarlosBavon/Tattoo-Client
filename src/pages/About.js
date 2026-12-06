import { Link } from "react-router-dom";
import { PageHeader, ArtTile, CtaBand } from "../components/Ui";
import { SHOP } from "../data/siteData";
import Seo from "../components/Seo";

const VALUES = [
  ["Custom first", "Every design is drawn for the person wearing it. We do not copy-paste."],
  ["Clean always", "Single-use needles, fresh gloves and a disinfected station for every client."],
  ["Honest advice", "If a design will not age well, we say so and suggest a better version."],
  ["Care after", "We stay in touch while your tattoo heals and help with touch-ups."],
];

function About() {
  return (
    <main className="page">
      <Seo title="About Us" description="Saxon Tattoo is a private tattoo studio in Utawala, Nairobi. Custom designs, clean setups and artists who care about your story." path="/about" />
      <div className="container">
        <PageHeader caption="OUR STORY" title="ABOUT US" />
        <section className="section two-col about-story">
          <ArtTile label="The studio" seed={3} ratio="4/3" />
          <div>
            <h2 className="section-title">ART IS IN OUR BLOOD</h2>
            <p>Saxon Tattoo is a private studio in {SHOP.location} built around one idea: your tattoo should tell your story. We work one-on-one so you get time, attention and a design that fits you.</p>
            <p>Our artists each have their own style, from fine line to realism to bold blackwork. You will always know who is tattooing you and what to expect.</p>
            <div className="card-actions">
              <Link className="btn" to="/artists">Meet the artists</Link>
              <Link className="btn btn-outline" to="/contact">Visit the studio</Link>
            </div>
          </div>
        </section>

        <section className="section">
          <h2 className="section-title">HOW WE WORK</h2>
          <div className="grid">
            {VALUES.map(([t, d]) => (
              <div className="card card-body" key={t}><h3 className="card-title">{t}</h3><p>{d}</p></div>
            ))}
          </div>
        </section>
        <CtaBand />
      </div>
    </main>
  );
}

export default About;
