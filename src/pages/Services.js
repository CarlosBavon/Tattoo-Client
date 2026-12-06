import { Link } from "react-router-dom";
import { PROCESS, SERVICES, SERVICE_FAQ } from "../data/siteData";
import { PageHeader, Accordion, CtaBand } from "../components/Ui";
import Seo from "../components/Seo";

function Services() {
  return (
    <main className="page">
      <Seo title="Tattoo Services & Pricing" description="Custom tattoos, fine line, black & grey realism, cover-ups, flash and touch-ups in Utawala, Nairobi. Tattoos start from KES 1,000. See how it works." path="/services" />
      <div className="container">
        <PageHeader caption="WHAT WE DO" title="SERVICES" text="Prices are starting points. We confirm your final quote after the consult." />
        <section className="section grid">
          {SERVICES.map((s) => (
            <article className="card card-body service-card" key={s.id}>
              <h2 className="card-title">{s.name}</h2>
              <p>{s.desc}</p>
              <dl className="meta">
                <div><dt>Price</dt><dd>{s.from}</dd></div>
                <div><dt>Time</dt><dd>{s.length}</dd></div>
              </dl>
              <Link className="btn" to={`/booking?service=${s.id}`}>Book {s.name.toLowerCase()}</Link>
            </article>
          ))}
        </section>

        <section className="section">
          <h2 className="section-title">HOW IT WORKS</h2>
          <ol className="steps">
            {PROCESS.map((p, i) => (
              <li key={p.t}><span className="step-no">{i + 1}</span><h3>{p.t}</h3><p>{p.d}</p></li>
            ))}
          </ol>
        </section>

        <section className="section narrow">
          <h2 className="section-title">QUESTIONS</h2>
          <Accordion items={SERVICE_FAQ} />
        </section>
        <CtaBand />
      </div>
    </main>
  );
}

export default Services;
