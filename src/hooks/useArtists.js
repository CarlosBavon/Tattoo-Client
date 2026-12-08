import { useEffect, useState } from "react";
import { ARTISTS as FALLBACK } from "../data/siteData";
import { mediaUrl } from "../utils/mediaUrl";

const API = process.env.REACT_APP_API_URL || "";

// One shared artist list for the whole site, so an edit in the admin page shows up everywhere
let cache = null;
let inflight = null;
const subscribers = new Set();

const withPhoto = (a) => ({ ...a, photo: mediaUrl(a.photoUrl) });

async function fetchArtists() {
  try {
    const r = await fetch(`${API}/api/artists`);
    if (!r.ok) throw new Error("bad response");
    const d = await r.json();
    cache = d.artists.map(withPhoto);
  } catch {
    // Server unreachable: keep what we had, or fall back to the built-in starter list
    if (!cache) cache = FALLBACK.map((a) => ({ ...a, photo: null }));
  }
  inflight = null;
  subscribers.forEach((fn) => fn(cache));
  return cache;
}

export function refreshArtists() {
  inflight = fetchArtists();
  return inflight;
}

export function useArtists() {
  const [artists, setArtists] = useState(cache);
  useEffect(() => {
    subscribers.add(setArtists);
    if (cache) setArtists(cache);
    else if (!inflight) inflight = fetchArtists();
    return () => { subscribers.delete(setArtists); };
  }, []);
  return { artists: artists || [], loading: !artists };
}
