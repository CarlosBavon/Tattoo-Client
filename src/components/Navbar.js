import React, { useState } from "react";
import logo from "../assets/images/logo.png";
import { Link, NavLink } from "react-router-dom";
import "../styles/Navbar.css";
import Social from "./Social";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faBars, faXmark } from "@fortawesome/free-solid-svg-icons";
import { useAuth } from "../context/AuthContext";

const LINKS = [
    ["Artists", "/artists"],
    ["Gallery", "/gallery"],
    ["Services", "/services"],
    ["Aftercare", "/aftercare"],
    ["About", "/about"],
    ["Contact", "/contact"],
];

function Navbar() {
    const [menuOpen, setMenuOpen] = useState(false);
    const { isAdmin } = useAuth();
    const toggleMenu = () => setMenuOpen((prev) => !prev);
    const closeMenu = () => setMenuOpen(false);

    return (
        <div className="navbar-container">
            <Social />
            <nav className="navbar" aria-label="Main">
                <div className="logo">
                    <Link to="/" onClick={closeMenu}>
                        <img src={logo} alt="Saxon Tattoo home" />
                    </Link>
                </div>

                <ul className={`nav-links ${menuOpen ? "open" : ""}`}>
                    {LINKS.map(([label, to]) => (
                        <li key={to}>
                            <NavLink to={to} onClick={closeMenu}>{label}</NavLink>
                        </li>
                    ))}
                    {isAdmin && (
                        <li>
                            <NavLink to="/admin" className="admin-link" onClick={closeMenu}>Admin</NavLink>
                        </li>
                    )}
                </ul>

                <Link to="/booking" className="book-now-button" onClick={closeMenu}>
                    Book Appointment
                </Link>

                <button
                    className="hamburger"
                    onClick={toggleMenu}
                    aria-label={menuOpen ? "Close menu" : "Open menu"}
                    aria-expanded={menuOpen}
                >
                    <FontAwesomeIcon icon={menuOpen ? faXmark : faBars} />
                </button>
            </nav>

            <div className={`nav-overlay ${menuOpen ? "open" : ""}`} onClick={closeMenu}></div>
        </div>
    );
}

export default Navbar;
