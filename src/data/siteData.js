// NOTE: names, prices and copy below are SAMPLE content. Replace with the real studio details.
export const SHOP = {
  name: "Saxon Tattoo",
  whatsapp: "254105805041",
  instagram: "https://www.instagram.com/saxon_tattoo",
  tiktok: "https://www.tiktok.com/@saxon_tattoo?refer=creator_embed",
  location: "Utawala, Shooters",
  hours: "Mon - Sat: 10 AM - 8 PM",
  mapQuery: "Utawala Shooters Nairobi",
};

export const waLink = (text) =>
  `https://wa.me/${SHOP.whatsapp}${text ? `?text=${encodeURIComponent(text)}` : ""}`;

export const ARTISTS = [
  { id: "saxon", name: "Saxon", role: "Owner & lead artist", styles: ["Blackwork", "Lettering", "Cover-up"],
    bio: "Bold, high-contrast pieces built to age well. Saxon runs the studio and takes on the bigger custom projects." },
  { id: "amani", name: "Amani", role: "Fine line artist", styles: ["Fine line", "Minimal", "Botanical"],
    bio: "Delicate single-needle work, small symbols and flowing botanical pieces with clean, even lines." },
  { id: "kito", name: "Kito", role: "Realism artist", styles: ["Black & grey realism", "Portraits"],
    bio: "Smooth shading and sharp detail for portraits, animals and memorial pieces." },
  { id: "zuri", name: "Zuri", role: "Traditional & colour", styles: ["Traditional", "Colour", "Flash"],
    bio: "Heavy outlines and saturated colour. Zuri also keeps a rotating sheet of ready-to-tattoo flash designs." },
];

export const SERVICES = [
  { id: "custom", name: "Custom tattoo", from: "From KES 5,000", length: "1 to 6 hours",
    desc: "A design drawn for you from your idea, references and placement." },
  { id: "fine-line", name: "Fine line", from: "From KES 3,000", length: "30 min to 2 hours",
    desc: "Thin, precise linework for small symbols, script and botanical designs." },
  { id: "realism", name: "Black & grey realism", from: "From KES 8,000", length: "3 to 8 hours",
    desc: "Smooth shading and detail for portraits, animals and scenes." },
  { id: "cover-up", name: "Cover-up", from: "Quoted after consult", length: "Varies",
    desc: "Rework or hide an older tattoo. Send a photo first so we can check what is possible." },
  { id: "flash", name: "Flash design", from: "From KES 2,500", length: "30 min to 2 hours",
    desc: "Pick a ready-made design from our flash sheets. Quick to book, quick to tattoo." },
  { id: "touch-up", name: "Touch-up", from: "From KES 1,500", length: "30 to 60 min",
    desc: "Refresh faded lines or fill gaps in an existing tattoo." },
];

export const SIZES = ["Small (palm size or less)", "Medium (hand to forearm)", "Large (half sleeve or bigger)", "Not sure yet"];

export const SLOTS = Array.from({ length: 9 }, (_, i) => {
  const hour = 10 + i;
  const h12 = hour > 12 ? hour - 12 : hour;
  return { value: `${hour}:00`, hour, label: `${h12}:00 ${hour >= 12 ? "PM" : "AM"}` };
});

export const STYLES = ["Fine line", "Realism", "Blackwork", "Traditional", "Lettering", "Cover-up"];

const g = (id, style, artist, title, ratio) => ({ id, style, artist, title, ratio, src: null });
// Set `src` to an imported image (e.g. import tat1 from "../assets/images/tat1.jpg") to replace a placeholder.
export const GALLERY = [
  g(1, "Fine line", "amani", "Wildflower stem", "3/4"),
  g(2, "Realism", "kito", "Lion portrait", "4/5"),
  g(3, "Blackwork", "saxon", "Geometric forearm band", "1/1"),
  g(4, "Traditional", "zuri", "Rose and dagger", "4/5"),
  g(5, "Lettering", "saxon", "Script across collarbone", "5/3"),
  g(6, "Cover-up", "saxon", "Old logo covered with florals", "3/4"),
  g(7, "Fine line", "amani", "Crescent moon", "1/1"),
  g(8, "Realism", "kito", "Memorial portrait", "3/4"),
  g(9, "Traditional", "zuri", "Panther head", "1/1"),
  g(10, "Blackwork", "saxon", "Solid sleeve fill", "4/5"),
  g(11, "Lettering", "amani", "Small date numerals", "5/3"),
  g(12, "Fine line", "amani", "Hand-drawn butterfly", "4/5"),
];

export const PROCESS = [
  { t: "Consult", d: "Message us your idea, placement and size. Photos and references help." },
  { t: "Design", d: "Your artist draws the piece and shares it before your session. Changes are welcome." },
  { t: "Session", d: "Arrive fed and rested. We set up with sterile, single-use needles and fresh gloves." },
  { t: "Heal", d: "We wrap the tattoo and go through aftercare with you. Message us if anything looks off." },
];

export const HEALING = [
  { when: "First 24 hours", what: "Keep the wrap on for the time your artist gave you. Then wash gently with lukewarm water and fragrance-free soap, pat dry with a clean paper towel and apply a very thin layer of aftercare balm." },
  { when: "Days 2 to 5", what: "Wash two to three times a day and moisturise lightly. Expect redness, tightness and some weeping that turns to a light scab or flaking." },
  { when: "Days 6 to 14", what: "Itching and peeling are normal. Do not scratch or pick. Tap the area gently or moisturise if itching gets strong." },
  { when: "Weeks 3 to 4", what: "The surface looks healed but the skin underneath is still settling. Keep moisturising and protect it from the sun." },
];

export const DOS = ["Wash your hands before touching the tattoo", "Use fragrance-free soap and clean towels", "Wear loose, clean clothing over the area", "Drink water and sleep well", "Use SPF 30+ once fully healed"];
export const DONTS = ["Pick, scratch or peel scabs", "Soak in baths, pools or the sea for 2 to 3 weeks", "Sunbathe or use tanning beds on a healing tattoo", "Use petroleum jelly or heavy creams in thick layers", "Re-wrap it tightly with cling film after the first day"];

export const AFTERCARE_FAQ = [
  { q: "Is peeling normal?", a: "Yes. Flaking and light peeling in the first two weeks is normal. Let it come off by itself." },
  { q: "When can I exercise or swim?", a: "Light exercise is fine after a day or two if the tattoo is not rubbed or soaked in sweat. Avoid swimming and soaking for 2 to 3 weeks." },
  { q: "When do I need a touch-up?", a: "Wait until the tattoo is fully healed, usually 4 to 6 weeks. Send us a photo and we will tell you if it needs one." },
  { q: "How do I know if it is infected?", a: "Spreading redness, heat, swelling that gets worse after 2 to 3 days, pus, a bad smell or fever. If you see these, see a doctor and message us." },
];

export const SERVICE_FAQ = [
  { q: "How much will my tattoo cost?", a: "Prices are starting points. The final quote depends on size, detail and time, and we confirm it with you after the consult." },
  { q: "Do I need to pay a deposit?", a: "We may ask for a deposit to hold your slot. We confirm this with you on WhatsApp before your session." },
  { q: "Can I bring a friend?", a: "Yes, one friend is welcome. Please keep the group small so the artist has room to work." },
  { q: "Do you tattoo under 18s?", a: "No. You must be 18 or older and bring a valid ID." },
];
