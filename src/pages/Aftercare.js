import { Link } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCheck, faXmark, faTriangleExclamation } from "@fortawesome/free-solid-svg-icons";
import { AFTERCARE_FAQ, DONTS, DOS, HEALING } from "../data/siteData";
import { PageHeader, Accordion } from "../components/Ui";
import Seo from "../components/Seo";

function Aftercare() {
  return (
    <main className="page">
      <Seo title="Tattoo Aftercare" description="How to look after a new tattoo: a day-by-day healing timeline, what to do and avoid, and when to see a doctor." path="/aftercare" />
      <div className="container">
        <PageHeader caption="HEALING" title="AFTERCARE" text="How you look after your tattoo in the first month decides how it looks for years. Follow these steps and message us if you are unsure." />

        <section className="section">
          <h2 className="section-title">HEALING TIMELINE</h2>
          <ol className="steps timeline">
            {HEALING.map((h) => (
              <li key={h.when}><h3>{h.when}</h3><p>{h.what}</p></li>
            ))}
          </ol>
        </section>

        <section className="section two-col">
          <div className="card card-body">
            <h2 className="card-title">Do</h2>
            <ul className="check-list ok">{DOS.map((d) => <li key={d}><FontAwesomeIcon icon={faCheck} />{d}</li>)}</ul>
          </div>
          <div className="card card-body">
            <h2 className="card-title">Don't</h2>
            <ul className="check-list no">{DONTS.map((d) => <li key={d}><FontAwesomeIcon icon={faXmark} />{d}</li>)}</ul>
          </div>
        </section>

        <section className="notice" role="note">
          <FontAwesomeIcon icon={faTriangleExclamation} />
          <div>
            <h2>See a doctor if you notice</h2>
            <p>Redness spreading beyond the tattoo, heat, swelling that gets worse after 2 to 3 days, pus, a bad smell or fever. Then message us so we can follow up.</p>
          </div>
        </section>

        <section className="section narrow">
          <h2 className="section-title">QUESTIONS</h2>
          <Accordion items={AFTERCARE_FAQ} />
          <p className="muted help-line">Still unsure? <Link to="/contact">Send us a photo</Link> and we will take a look.</p>
        </section>
      </div>
    </main>
  );
}

export default Aftercare;
