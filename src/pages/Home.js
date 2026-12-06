import { Link } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faGem, faPenClip, faShieldHalved, faHeart } from '@fortawesome/free-solid-svg-icons';
import Seo, { businessSchema } from '../components/Seo';
import '../styles/Home.css';

const FEATURES = [
    [faGem, 'Premium Inks', 'High-quality, safe inks for vibrant tattoos.'],
    [faPenClip, 'Expert Artists', 'Skilled artists with years of experience.'],
    [faShieldHalved, 'Clean & Safe', 'Strict hygiene protocols for your safety.'],
    [faHeart, 'Aftercare Support', 'Guidance to help your tattoo heal properly.'],
];

function Home() {
    return (
        <>
            <Seo path="/" jsonLd={businessSchema()} />
            <div className="hero">
                <div className="hero-content">
                    <p className="hero-caption">ART IS IN OUR BLOOD</p>
                    <h1 className="hero-title">TATTOOS</h1>
                    <h3 className="hero-subtitle">THAT TELL YOUR STORY</h3>
                    <p className="hero-description">Custom tattoos. Clean lines. Bold designs. <br /> Made by artists who care.</p>
                    <div className="hero-buttons">
                        <Link to="/booking" className="hero-button-book">BOOK YOUR SPOT</Link>
                        <Link to="/gallery" className="hero-button-gallery">VIEW GALLERY</Link>
                    </div>
                </div>
                <div className="shop-description">
                    {FEATURES.map(([icon, title, text]) => (
                        <div key={title}>
                            <div className="shop-desc-icon"><FontAwesomeIcon icon={icon} /></div>
                            <div className="shop-desc-text">
                                <h3>{title}</h3>
                                <p>{text}</p>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </>
    );
}

export default Home;
