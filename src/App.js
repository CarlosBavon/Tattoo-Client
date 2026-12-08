import { useEffect } from "react";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import "./styles/global.css";
import "./styles/Pages.css";
import { AuthProvider } from "./context/AuthContext";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import Home from "./pages/Home";
import Artists from "./pages/Artists";
import Gallery from "./pages/Gallery";
import Services from "./pages/Services";
import Aftercare from "./pages/Aftercare";
import About from "./pages/About";
import Contact from "./pages/Contact";
import Booking from "./pages/Booking";
import CancelBooking from "./pages/CancelBooking";
import Admin from "./pages/Admin";
import PageNotFound from "./pages/PageNotFound";

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

// The free server goes to sleep when nobody has used it for a while. Poking it as soon as the site opens
// means it is awake by the time a visitor reaches the booking page.
function useWakeServer() {
  useEffect(() => {
    fetch(`${process.env.REACT_APP_API_URL || ""}/api/health`).catch(() => {});
  }, []);
}

// Keeps page content below the fixed header, whatever its height is on each screen size
function useHeaderHeight() {
  useEffect(() => {
    const el = document.querySelector(".navbar-container");
    if (!el) return undefined;
    const set = () => document.documentElement.style.setProperty("--header-h", `${el.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
}

function App() {
  useHeaderHeight();
  useWakeServer();
  return (
    <HelmetProvider>
    <BrowserRouter>
      <AuthProvider>
        <ScrollToTop />
        <Navbar />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/artists" element={<Artists />} />
          <Route path="/gallery" element={<Gallery />} />
          <Route path="/services" element={<Services />} />
          <Route path="/aftercare" element={<Aftercare />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/booking" element={<Booking />} />
          <Route path="/cancel" element={<CancelBooking />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="*" element={<PageNotFound />} />
        </Routes>
        <Footer />
      </AuthProvider>
    </BrowserRouter>
    </HelmetProvider>
  );
}

export default App;
