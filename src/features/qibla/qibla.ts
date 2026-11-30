export const KAABA: [number, number] = [21.422487, 39.826206];

const toRad = (d: number) => (d * Math.PI) / 180;
const toDeg = (r: number) => (r * 180) / Math.PI;

// Qibla = initial bearing of the great circle (shortest path) to the Kaaba,
// measured clockwise from TRUE north. This is the direction used by Islamic
// authorities and the established Qibla apps; a rhumb line drifts by many
// degrees for distant locations (e.g. North America).
export function getQiblaDirection(lat: number, lon: number): number {
  const φ1 = toRad(lat);
  const φ2 = toRad(KAABA[0]);
  const Δλ = toRad(KAABA[1] - lon);
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

/** Points along the great circle from `a` to the Kaaba, for drawing on a map. */
export function greatCirclePath(a: [number, number], n = 64): [number, number][] {
  const [φ1, λ1, φ2, λ2] = [toRad(a[0]), toRad(a[1]), toRad(KAABA[0]), toRad(KAABA[1])];
  const d = 2 * Math.asin(Math.sqrt(Math.sin((φ2 - φ1) / 2) ** 2 + Math.cos(φ1) * Math.cos(φ2) * Math.sin((λ2 - λ1) / 2) ** 2));
  if (d === 0) return [a, KAABA];
  const pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    const A = Math.sin((1 - f) * d) / Math.sin(d);
    const B = Math.sin(f * d) / Math.sin(d);
    const x = A * Math.cos(φ1) * Math.cos(λ1) + B * Math.cos(φ2) * Math.cos(λ2);
    const y = A * Math.cos(φ1) * Math.sin(λ1) + B * Math.cos(φ2) * Math.sin(λ2);
    const z = A * Math.sin(φ1) + B * Math.sin(φ2);
    pts.push([toDeg(Math.atan2(z, Math.sqrt(x * x + y * y))), toDeg(Math.atan2(y, x))]);
  }
  return pts;
}

/** Great-circle distance to the Kaaba in kilometres. */
export function distanceToKaabaKm(lat: number, lon: number): number {
  const dφ = toRad(KAABA[0] - lat);
  const dλ = toRad(KAABA[1] - lon);
  const a = Math.sin(dφ / 2) ** 2 + Math.cos(toRad(lat)) * Math.cos(toRad(KAABA[0])) * Math.sin(dλ / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
