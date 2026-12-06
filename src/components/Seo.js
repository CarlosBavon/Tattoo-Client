import { useEffect } from "react";
import { Helmet } from "react-helmet-async";

// Site-wide facts. Set REACT_APP_SITE_URL in the website's .env (e.g. https://saxon-tattoo.com)
export const SITE = {
  name: "Saxon Tattoo",
  url: (process.env.REACT_APP_SITE_URL || "").replace(/\/$/, ""),
  description: "Custom tattoos in Utawala, Nairobi. Clean lines, bold designs, made by artists who care. Browse our gallery, meet the artists and book your appointment online.",
  image: "/og-image.png",
  locale: "en_KE",
  phone: "+254105805041",
  location: { street: "Utawala, Shooters", city: "Nairobi", country: "KE" },
  social: ["https://www.instagram.com/saxon_tattoo", "https://www.tiktok.com/@saxon_tattoo"],
};

// Helps Google show opening hours, location and links in search results
export const businessSchema = () => ({
  "@context": "https://schema.org",
  "@type": "TattooParlor",
  name: SITE.name,
  description: SITE.description,
  ...(SITE.url && { url: SITE.url, image: `${SITE.url}${SITE.image}` }),
  telephone: SITE.phone,
  address: { "@type": "PostalAddress", streetAddress: SITE.location.street, addressLocality: SITE.location.city, addressCountry: SITE.location.country },
  openingHoursSpecification: [{ "@type": "OpeningHoursSpecification", dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], opens: "10:00", closes: "20:00" }],
  sameAs: SITE.social,
});

/**
 * Sets this page's browser-tab title, search description and share preview.
 *   <Seo title="Gallery" description="..." path="/gallery" />
 * Use `noindex` for pages search engines should skip (admin, cancel, 404).
 */
function Seo({ title, description = SITE.description, path = "", image = SITE.image, noindex = false, jsonLd }) {
  // The default tags in public/index.html are for link-preview bots that don't run JavaScript.
  // Once the app is running, each page sets its own, so drop the defaults to avoid duplicates.
  useEffect(() => {
    document.head.querySelectorAll("[data-static-seo]").forEach((el) => el.remove());
  }, []);

  const fullTitle = title ? `${title} | ${SITE.name}` : `${SITE.name} | Custom Tattoos in Utawala, Nairobi`;
  const abs = (p) => (/^https?:/.test(p) ? p : `${SITE.url}${p}`);
  const pageUrl = SITE.url ? abs(path || "/") : "";

  return (
    <Helmet>
      <title>{fullTitle}</title>
      <meta name="description" content={description} />
      {noindex && <meta name="robots" content="noindex, nofollow" />}
      {pageUrl && <link rel="canonical" href={pageUrl} />}

      <meta property="og:type" content="website" />
      <meta property="og:site_name" content={SITE.name} />
      <meta property="og:locale" content={SITE.locale} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={description} />
      {pageUrl && <meta property="og:url" content={pageUrl} />}
      {SITE.url && <meta property="og:image" content={abs(image)} />}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={description} />
      {SITE.url && <meta name="twitter:image" content={abs(image)} />}

      {jsonLd && <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>}
    </Helmet>
  );
}

export default Seo;
