import { useEffect, useState } from 'react';

export interface Mosque {
  name: string;
  lat: number;
  lng: number;
  distanceKm: number;
}

const CACHE_KEY = 'nearby_mosques_v1';
// Public Overpass instances; the main one is often overloaded, so try mirrors.
const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];
const CACHE_MS = 24 * 60 * 60 * 1000;

function haversineKm(a: [number, number], b: [number, number]): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

// Mosques around a point from OpenStreetMap (Overpass API), nearest first.
async function fetchMosques(lat: number, lng: number, radiusM: number, lang: string): Promise<Mosque[]> {
  const q = `[out:json][timeout:20];(
    nwr["amenity"="place_of_worship"]["religion"="muslim"](around:${radiusM},${lat},${lng});
  );out center 40;`;
  let json: any = null;
  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const res = await fetch(endpoint, { method: 'POST', body: new URLSearchParams({ data: q }), signal: AbortSignal.timeout(15000) });
      if (res.ok) { json = await res.json(); break; }
    } catch {}
  }
  if (!json) throw new Error('overpass unavailable');
  return (json.elements as any[])
    .map(el => {
      const p = el.type === 'node' ? [el.lat, el.lon] : [el.center?.lat, el.center?.lon];
      if (p[0] == null) return null;
      const name = el.tags?.[`name:${lang}`] || el.tags?.name || el.tags?.['name:en'] || '';
      return { name, lat: p[0], lng: p[1], distanceKm: haversineKm([lat, lng], [p[0], p[1]]) };
    })
    .filter((m): m is Mosque => !!m)
    .sort((a, b) => a.distanceKm - b.distanceKm);
}

/** Nearest mosques (up to 3) within ~15 km; cached per ~1 km cell for a day. */
export function useNearbyMosques(lat: number | null, lng: number | null, lang: string) {
  const [mosques, setMosques] = useState<Mosque[] | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (lat == null || lng == null) return;
    const cell = `${lat.toFixed(2)},${lng.toFixed(2)},${lang}`;
    try {
      const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      if (cached && cached.cell === cell && Date.now() - cached.at < CACHE_MS) {
        setMosques(cached.list);
        return;
      }
    } catch {}
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        let list = await fetchMosques(lat, lng, 5000, lang);
        if (list.length < 3) list = await fetchMosques(lat, lng, 15000, lang);
        list = list.slice(0, 3);
        if (cancelled) return;
        setMosques(list);
        localStorage.setItem(CACHE_KEY, JSON.stringify({ cell, at: Date.now(), list }));
      } catch {
        if (!cancelled) setMosques([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [lat, lng, lang]);

  return { mosques, loading };
}

/** Directions link that opens the platform's maps app. */
export function directionsUrl(m: Mosque): string {
  const isApple = /iPhone|iPad|Macintosh/.test(navigator.userAgent);
  return isApple
    ? `https://maps.apple.com/?daddr=${m.lat},${m.lng}`
    : `https://www.google.com/maps/dir/?api=1&destination=${m.lat},${m.lng}`;
}
