import { Link } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faLocationDot, faClock } from "@fortawesome/free-solid-svg-icons";
import { faWhatsapp, faInstagram, faTiktok } from "@fortawesome/free-brands-svg-icons";
import { SHOP, waLink } from "../data/siteData";

const LINKS = [["Artists", "/artists"], ["Gallery", "/gallery"], ["Services", "/services"], ["Aftercare", "/aftercare"], ["About", "/about"], ["Contact", "/contact"], ["Cancel booking", "/cancel"]];

function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-grid">
        <div>
          <p className="footer-brand">SAXON TATTOO</p>
          <p className="footer-muted">Custom tattoos. Clean lines. Bold designs.</p>
          <div className="footer-socials">
            <a href={waLink()} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp"><FontAwesomeIcon icon={faWhatsapp} /></a>
            <a href={SHOP.instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram"><FontAwesomeIcon icon={faInstagram} /></a>
            <a href={SHOP.tiktok} target="_blank" rel="noopener noreferrer" aria-label="TikTok"><FontAwesomeIcon icon={faTiktok} /></a>
          </div>
        </div>
        <nav aria-label="Footer">
          <p className="footer-head">Explore</p>
          <ul>{LINKS.map(([l, to]) => <li key={to}><Link to={to}>{l}</Link></li>)}</ul>
        </nav>
        <div>
          <p className="footer-head">Visit</p>
          <p className="footer-line"><FontAwesomeIcon icon={faLocationDot} /> {SHOP.location}</p>
          <p className="footer-line"><FontAwesomeIcon icon={faClock} /> {SHOP.hours}</p>
          <Link to="/booking" className="btn footer-btn">Book appointment</Link>
        </div>
      </div>
      <p className="footer-copy">© {new Date().getFullYear()} Saxon Tattoo. You must be 18 or older to get tattooed.</p>
    </footer>
  );
}

export default Footer;
