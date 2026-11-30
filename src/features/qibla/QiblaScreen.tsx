import React, { useState, useEffect, useRef, useMemo } from 'react';
import { ChevronLeft, Navigation, Compass, Loader2, Map as MapIcon } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useLocation } from '../../shared/useLocation';
import { useSettings } from '../settings/useSettings';
import { translations } from '../../shared/translations';
import { getQiblaDirection, distanceToKaabaKm, greatCirclePath, KAABA } from './qibla';
import geomagnetism from 'geomagnetism';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MosqueSilhouette } from '../../shared/MosqueSilhouette';

const PERMISSION_KEY = 'compassPermissionGranted';

// Pre-cache a small pyramid of map tiles around the user (and the Kaaba) so the
// Qibla map keeps working offline even in areas never browsed online. The service
// worker intercepts these fetches and stores them cache-first in the tile cache.
function prefetchOfflineTiles(lat: number, lon: number, mode: 'road' | 'satellite') {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  const tileXY = (la: number, lo: number, z: number): [number, number] => {
    const n = 2 ** z;
    const x = Math.floor(((lo + 180) / 360) * n);
    const laR = (la * Math.PI) / 180;
    const y = Math.floor(((1 - Math.log(Math.tan(laR) + 1 / Math.cos(laR)) / Math.PI) / 2) * n);
    return [Math.min(n - 1, Math.max(0, x)), Math.min(n - 1, Math.max(0, y))];
  };
  const urlFor = (z: number, x: number, y: number) =>
    mode === 'satellite'
      ? `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`
      : `https://a.tile.openstreetmap.org/${z}/${x}/${y}.png`;
  const urls: string[] = [];
  const add = (la: number, lo: number, zooms: number[]) => {
    for (const z of zooms) {
      const [cx, cy] = tileXY(la, lo, z);
      const n = 2 ** z;
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          const x = (((cx + dx) % n) + n) % n;
          const y = Math.min(n - 1, Math.max(0, cy + dy));
          urls.push(urlFor(z, x, y));
        }
      }
    }
  };
  add(lat, lon, [4, 6, 9, 12, 15]); // around the user (overview → street level)
  add(21.422487, 39.826206, [4, 6, 9]); // around the Kaaba
  // Throttled fire-and-forget; the SW caches every response it sees.
  (async () => {
    for (const u of urls) {
      try { await fetch(u, { mode: 'no-cors' }); } catch { /* offline mid-loop: stop quietly */ }
    }
  })();
}

interface QiblaScreenProps {
  onBack?: () => void;
}

// Circular low-pass filter: smooths a heading toward a new reading along the
// shortest arc. Returns an UNWRAPPED (continuous, can exceed 0–360) angle so the
// CSS/Framer rotations downstream always interpolate the short way — wrapping to
// [0,360) made the dial and map arrow whirl a full turn when crossing north.
function smoothHeading(prev: number, next: number, factor = 0.25): number {
  const delta = ((((next - prev) % 360) + 540) % 360) - 180; // shortest signed diff [-180, 180)
  return prev + delta * factor;
}

export function QiblaScreen({ onBack }: QiblaScreenProps) {
  const browserLocation = useLocation();
  const { settings } = useSettings();
  
  const [heading, setHeading] = useState(0);
  const [permissionGranted, setPermissionGranted] = useState<boolean | null>(null);
  const [isSupported, setIsSupported] = useState(true);
  const [isSensorActive, setIsSensorActive] = useState(false);
  const [sensorTimedOut, setSensorTimedOut] = useState(false);
  const headingRef = useRef(0);
  // true = heading is magnetic (needs declination correction); false = already true/geographic north

  // Map settings
  const [mapMode, setMapMode] = useState<'road' | 'satellite'>('satellite');
  const [view, setView] = useState<'compass' | 'map'>('compass');
  const [mapLoaded, setMapLoaded] = useState(false);

  // Leaflet refs
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const polylineRef = useRef<L.Polyline | null>(null);

  // Localization
  const lang = settings.language || 'es';
  const t = translations[lang] || translations.es;

  // Coordinate resolution
  const latitude = settings.locationMode === 'auto' ? browserLocation.latitude : settings.manualLatitude;
  const longitude = settings.locationMode === 'auto' ? browserLocation.longitude : settings.manualLongitude;
  const loading = settings.locationMode === 'auto' ? browserLocation.loading : false;

  const qiblaAngle = latitude != null && longitude != null ? getQiblaDirection(latitude, longitude) : 135;
  const kaabaKm = latitude != null && longitude != null ? distanceToKaabaKm(latitude, longitude) : null;

  // Magnetic declination (WMM) at the user's location. Phone compasses report
  // MAGNETIC heading; the Qibla bearing is geographic (true north). Convert the
  // device heading to true north so the alignment is accurate worldwide.
  const declination = useMemo(() => {
    if (latitude == null || longitude == null) return 0;
    try { return geomagnetism.model().point([latitude, longitude]).decl || 0; } catch { return 0; }
  }, [latitude, longitude]);

  // Every browser compass source is relative to MAGNETIC north (Safari's
  // webkitCompassHeading, Chrome's deviceorientationabsolute and the alpha
  // fallback), while the Qibla bearing is relative to TRUE north, so the local
  // WMM declination is always added. Kept unwrapped for rotation transforms.
  const trueHeading = heading + declination;
  const trueHeadingNorm = ((trueHeading % 360) + 360) % 360;
  const diff = ((qiblaAngle - trueHeadingNorm) % 360 + 360) % 360;
  // Tighter ±4° window so "aligned" only shows when genuinely on the Qibla line.
  const isFacingQibla = isSensorActive && (diff < 4 || diff > 356);

  // Track whether we've received an absolute event so we can ignore relative ones
  const hasAbsoluteRef = useRef(false);

  // Compass readings are relative to the top of the device in portrait; correct
  // for the screen being rotated to landscape.
  const screenAngle = () => (typeof screen !== 'undefined' && screen.orientation?.angle) || 0;

  // Listen to orientation sensors
  const listenToOrientation = () => {
    const handleAbsolute = (e: DeviceOrientationEvent) => {
      if (e.alpha == null) return;
      hasAbsoluteRef.current = true;
      const h = (360 - e.alpha + screenAngle() + 720) % 360;
      setIsSensorActive(true);
      setSensorTimedOut(false);
      headingRef.current = smoothHeading(headingRef.current, h);
      setHeading(Math.round(headingRef.current));
    };

    const handleRelative = (e: DeviceOrientationEvent) => {
      // Skip if we already have absolute readings (more accurate)
      if (hasAbsoluteRef.current) return;

      let h: number | null = null;
      if ((e as any).webkitCompassHeading != null) {
        h = (e as any).webkitCompassHeading;
      } else if (e.alpha != null && e.absolute) {
        // A relative alpha has an arbitrary zero, so only absolute events count.
        h = (360 - e.alpha + screenAngle() + 720) % 360;
      }
      if (h === null) return;
      setIsSensorActive(true);
      setSensorTimedOut(false);
      headingRef.current = smoothHeading(headingRef.current, h);
      setHeading(Math.round(headingRef.current));
    };

    window.addEventListener('deviceorientationabsolute', handleAbsolute as any, true);
    window.addEventListener('deviceorientation', handleRelative as any, true);
    return () => {
      window.removeEventListener('deviceorientationabsolute', handleAbsolute as any, true);
      window.removeEventListener('deviceorientation', handleRelative as any, true);
    };
  };

  useEffect(() => {
    if (!window.DeviceOrientationEvent) {
      setIsSupported(false);
      setPermissionGranted(false);
      return;
    }

    const saved = localStorage.getItem(PERMISSION_KEY);
    if (saved === 'granted') {
      setPermissionGranted(true);
      return;
    }

    if (typeof (DeviceOrientationEvent as any).requestPermission === 'function') {
      // iOS requires permission from a user gesture — auto-call will fail.
      // Show the permission UI so the user can tap the button.
      (DeviceOrientationEvent as any).requestPermission()
        .then((state: string) => {
          if (state === 'granted') {
            localStorage.setItem(PERMISSION_KEY, 'granted');
            setPermissionGranted(true);
          } else {
            setPermissionGranted(false);
          }
        })
        .catch(() => {
          // Failed (expected on iOS when not triggered by user gesture).
          // Show the permission overlay so the user can tap to enable.
          setPermissionGranted(false);
        });
    } else {
      setPermissionGranted(true);
      localStorage.setItem(PERMISSION_KEY, 'granted');
    }
  }, []);

  useEffect(() => {
    if (permissionGranted && isSupported) {
      const cleanup = listenToOrientation();
      // If sensors don't respond within 3s, prompt the user to reactivate
      const timeout = setTimeout(() => {
        if (!isSensorActive) setSensorTimedOut(true);
      }, 3000);
      return () => {
        cleanup?.();
        clearTimeout(timeout);
      };
    }
  }, [permissionGranted, isSupported]);

  const requestPermission = async () => {
    try {
      if (typeof (DeviceOrientationEvent as any).requestPermission === 'function') {
        const state = await (DeviceOrientationEvent as any).requestPermission();
        if (state === 'granted') {
          localStorage.setItem(PERMISSION_KEY, 'granted');
          setPermissionGranted(true);
          listenToOrientation();
        } else {
          setPermissionGranted(false);
        }
      } else {
        localStorage.setItem(PERMISSION_KEY, 'granted');
        setPermissionGranted(true);
        listenToOrientation();
      }
    } catch {
      setPermissionGranted(false);
    }
  };

  // Re-center on user position
  const handleLocate = () => {
    if (mapInstanceRef.current && latitude != null && longitude != null) {
      mapInstanceRef.current.setView([latitude, longitude], 17);
    }
  };

  // Show full route from user location to Mecca
  const handleFitBounds = () => {
    if (mapInstanceRef.current && latitude != null && longitude != null) {
      const bounds = L.latLngBounds([
        [latitude, longitude],
        [21.422487, 39.826206]
      ]);
      mapInstanceRef.current.fitBounds(bounds, { padding: [50, 50] });
    }
  };

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current || loading || latitude == null || longitude == null) return;

    const userPos: [number, number] = [latitude, longitude];
    const meccaPos: [number, number] = KAABA;

    // Initialize Map Instance
    const map = L.map(mapContainerRef.current, {
      zoomControl: false,
      attributionControl: false,
      // Canvas renderer reprojects vector layers every frame, so the Qibla line
      // never blanks out mid pinch-zoom and isn't subject to SVG coordinate limits.
      preferCanvas: true,
    }).setView(userPos, 15);

    mapInstanceRef.current = map;

    // Layer Tiles
    const tileUrl = mapMode === 'satellite'
      ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
      : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

    const tiles = L.tileLayer(tileUrl, { maxZoom: 19 }).addTo(map);
    tileLayerRef.current = tiles;

    // Custom Kaaba Marker
    const kaabaIcon = L.divIcon({
      className: 'bg-transparent border-none',
      html: `<svg viewBox="0 0 32 32" width="34" height="34" style="filter: drop-shadow(0 3px 6px rgba(0,0,0,.45))">
        <path d="M16 3 29 9v14l-13 6L3 23V9z" fill="#1b1b1f"/>
        <path d="M16 3 29 9 16 15 3 9z" fill="#33333a"/>
        <path d="M3 13.5 16 19.5 29 13.5v2.6L16 22 3 16.1z" fill="#d9b25a"/>
      </svg>`,
      iconSize: [34, 34],
      iconAnchor: [17, 17]
    });

    L.marker(meccaPos, { icon: kaabaIcon }).addTo(map);

    // Custom User Marker HTML with Heading arrow placeholder
    const userIcon = L.divIcon({
      className: 'bg-transparent border-none',
      html: `
        <div style="position: relative; width: 48px; height: 48px; display: flex; align-items: center; justify-content: center;">
          <!-- Green direction arrow -->
          <div id="user-heading-arrow" style="
            position: absolute;
            top: 0px;
            left: 12px;
            width: 24px;
            height: 48px;
            transition: transform 0.1s ease-out;
            transform-origin: 12px 24px;
            pointer-events: none;
            transform: rotate(${heading}deg);
          ">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <!-- Glow shadow filter integrated in SVG -->
              <path d="M12 2L4 15H9V22H15V15H20L12 2Z" fill="#10B981" stroke="#ffffff" stroke-width="1.5" stroke-linejoin="round"/>
            </svg>
          </div>
          <!-- Blue user location dot -->
          <div style="
            width: 18px; 
            height: 18px; 
            background-color: #007AFF; 
            border: 3px solid #ffffff; 
            border-radius: 50%; 
            box-shadow: 0 0 8px rgba(0, 122, 255, 0.8);
            position: absolute;
            top: 15px;
            left: 15px;
            z-index: 10;
          "></div>
        </div>
      `,
      iconSize: [48, 48],
      iconAnchor: [24, 24]
    });

    const userMarker = L.marker(userPos, { icon: userIcon }).addTo(map);
    userMarkerRef.current = userMarker;

    // Qibla line — the great circle to the Kaaba. It leaves the user exactly along
    // the compass Qibla bearing (and curves on the Mercator map, as it should).
    const polyline = L.polyline(greatCirclePath(userPos), {
      color: '#3B82F6',
      weight: 4,
      opacity: 1,
    }).addTo(map);
    polylineRef.current = polyline;

    // The map often mounts while the screen is still animating in (container has
    // zero size) → Leaflet renders blank tiles. Force a re-measure a few times
    // and whenever the container resizes so tiles always paint.
    const fixSize = () => map.invalidateSize();
    const t1 = setTimeout(fixSize, 250);
    const t2 = setTimeout(fixSize, 650);
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(mapContainerRef.current);

    setMapLoaded(true);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      ro.disconnect();
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [latitude, longitude, loading]);

  // Handle map mode switches
  useEffect(() => {
    if (!mapInstanceRef.current || !tileLayerRef.current) return;

    mapInstanceRef.current.removeLayer(tileLayerRef.current);

    const tileUrl = mapMode === 'satellite'
      ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
      : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

    const newTiles = L.tileLayer(tileUrl, { maxZoom: 19 }).addTo(mapInstanceRef.current);
    tileLayerRef.current = newTiles;
  }, [mapMode]);

  // Warm the offline tile cache for the active style around the user + Kaaba.
  useEffect(() => {
    if (latitude == null || longitude == null || loading) return;
    const id = setTimeout(() => prefetchOfflineTiles(latitude, longitude, mapMode), 1500);
    return () => clearTimeout(id);
  }, [latitude, longitude, loading, mapMode]);

  // Update user pointer rotation in real-time without recreating Leaflet instances
  useEffect(() => {
    const arrowEl = document.getElementById('user-heading-arrow');
    if (arrowEl) {
      arrowEl.style.transform = `rotate(${trueHeading}deg)`;
    }
  }, [trueHeading]);

  return (
    <div className="fixed inset-0 z-35 bg-ink text-fg overflow-hidden flex flex-col justify-start">
      {/* Header Overlay */}
      <div className="absolute top-14 left-5 z-[1000] flex items-center gap-3">
        <button
          onClick={onBack}
          className="p-3 bg-white text-slate-800 rounded-full shadow-lg hover:bg-slate-50 transition-all border border-black/10 flex items-center justify-center cursor-pointer"
        >
          <ChevronLeft size={20} />
        </button>
        <span className="px-4 py-2 rounded-full bg-white/95 text-slate-900 text-xs font-bold shadow-lg border border-black/10">
          {t.qiblaTitle}
        </span>
      </div>

      {/* Rotating Compass Dial in Top Right */}
      {permissionGranted && isSupported && isSensorActive && (
        <div className="absolute top-14 right-5 z-[1000] w-14 h-14 bg-white/95 backdrop-blur rounded-full border border-black/10 shadow-lg flex items-center justify-center pointer-events-none">
          {/* Card Dial */}
          <motion.div
            animate={{ rotate: -trueHeading }}
            transition={{ type: 'tween', ease: 'linear', duration: 0.1 }}
            className="w-12 h-12 relative flex items-center justify-center"
          >
            <span className="absolute top-0.5 text-xs font-bold text-red-500">N</span>
            <span className="absolute right-1 text-[11px] font-bold text-slate-700">E</span>
            <span className="absolute bottom-0.5 text-[11px] font-bold text-slate-700">S</span>
            <span className="absolute left-1 text-[11px] font-bold text-slate-700">W</span>
            <div className="w-10 h-10 border border-slate-200 rounded-full flex items-center justify-center">
              <div className="w-0.5 h-10 bg-slate-300 absolute" />
              <div className="w-10 h-0.5 bg-slate-300 absolute" />
            </div>
          </motion.div>
          {/* Top Red Pointer */}
          <div className="absolute top-0.5 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[4px] border-r-[4px] border-b-[6px] border-l-transparent border-r-transparent border-b-red-600" />
        </div>
      )}

      {/* Alignment Glowing Popup */}
      <AnimatePresence>
        {isFacingQibla && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.9 }}
            className="absolute top-28 left-1/2 -translate-x-1/2 z-[1000] bg-accent border border-accent text-white font-semibold text-xs px-5 py-2.5 rounded-full shadow-lg flex items-center gap-1.5 shadow-emerald-500/25"
          >
            <span className="animate-ping w-2 h-2 rounded-full bg-white shrink-0" />
            {t.qiblaAligned}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Map Container */}
      <div ref={mapContainerRef} className="w-full h-full z-0 bg-ink" />

      {/* Bearing & distance to the Kaaba */}
      {kaabaKm != null && kaabaKm >= 1 && (
        <div className="absolute bottom-24 left-1/2 -translate-x-1/2 z-[1000] flex items-center gap-3 bg-black/75 backdrop-blur-md px-4 py-2 rounded-full border border-fg/10 shadow-lg text-fg whitespace-nowrap">
          <span className="text-sm font-bold tabular-nums text-gold">{Math.round(qiblaAngle)}°</span>
          <span className="w-px h-4 bg-fg/20" />
          <span className="text-xs font-semibold tabular-nums text-fg/85">
            {Math.round(kaabaKm).toLocaleString(lang === 'ar' ? 'ar-SA' : lang)} km
          </span>
        </div>
      )}

      {/* Bottom Road/Satellite Segmented Toggle */}
      <div className="absolute bottom-10 left-1/2 -translate-x-1/2 z-[1000] flex bg-black/75 backdrop-blur-md p-1 rounded-full border border-fg/10 shadow-lg">
        <button
          onClick={() => setMapMode('road')}
          className={`px-4 py-2 text-xs font-semibold rounded-full transition-all cursor-pointer ${
            mapMode === 'road'
              ? 'bg-white text-black shadow'
              : 'text-fg/60 hover:text-fg'
          }`}
        >
          {t.mapRoad}
        </button>
        <button
          onClick={() => setMapMode('satellite')}
          className={`px-4 py-2 text-xs font-semibold rounded-full transition-all cursor-pointer ${
            mapMode === 'satellite'
              ? 'bg-white text-black shadow'
              : 'text-fg/60 hover:text-fg'
          }`}
        >
          {t.mapSatellite}
        </button>
      </div>

      {/* Bottom Right Locate Button */}
      {latitude != null && longitude != null && (
        <button
          onClick={handleLocate}
          className="absolute bottom-10 right-5 z-[1000] p-3 bg-white text-blue-600 rounded-full shadow-lg hover:bg-slate-50 border border-black/10 transition-all cursor-pointer"
          title={t.myLocation}
        >
          <Navigation size={20} className="fill-blue-600" />
        </button>
      )}

      {/* Bottom Left Fit Bounds Route Button */}
      {latitude != null && longitude != null && (
        <button
          onClick={handleFitBounds}
          className="absolute bottom-10 left-5 z-[1000] p-3 bg-white text-accent rounded-full shadow-lg hover:bg-slate-50 border border-black/10 transition-all cursor-pointer"
          title={t.viewRouteMecca}
        >
          <Compass size={20} className="fill-emerald-700" />
        </button>
      )}

      {/* Compass view (default) — the map stays mounted underneath */}
      {view === 'compass' && (
        <div className="absolute inset-0 z-[1100] flex flex-col bg-gradient-to-b from-accent to-accent-deep text-white overflow-hidden">
          <div className="pt-safe px-4 flex items-center">
            <button onClick={onBack} aria-label="Back" className="w-11 h-11 -ml-1 rounded-full flex items-center justify-center hover:bg-white/10">
              <ChevronLeft size={24} className="rtl:rotate-180" />
            </button>
            <h1 className="flex-1 text-center text-[19px] font-semibold pr-10">{t.qiblaTitle}</h1>
          </div>

          <div className="mt-5 self-center flex items-center gap-3 rounded-2xl bg-white/15 pl-2 pr-5 py-2">
            <span className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
              <KaabaIcon className="w-6 h-6" />
            </span>
            <span className="text-[17px] font-semibold">
              {isFacingQibla ? t.qiblaAligned : `${Math.round(qiblaAngle)}°${kaabaKm != null && kaabaKm >= 1 ? ` · ${Math.round(kaabaKm).toLocaleString(lang === 'ar' ? 'ar-SA' : lang)} km` : ''}`}
            </span>
          </div>

          <div className="relative mt-10 self-center w-[76vw] max-w-[320px] aspect-square">
            {/* fixed index: where the top of the phone points */}
            <span className="absolute -top-3 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[7px] border-r-[7px] border-t-[10px] border-l-transparent border-r-transparent border-t-white z-10" />
            <div className="absolute inset-0 rounded-full bg-[#3a0d43] shadow-[inset_0_6px_24px_rgba(0,0,0,0.45),0_0_0_10px_rgba(255,255,255,0.07)]" />
            <motion.div
              className="absolute inset-0"
              animate={{ rotate: -trueHeading }}
              transition={{ type: 'tween', ease: 'linear', duration: 0.15 }}
            >
              {/* beam from the center to the Kaaba */}
              <div className="absolute inset-0" style={{ transform: `rotate(${qiblaAngle}deg)` }}>
                <div
                  className={`absolute left-1/2 top-[10%] h-[40%] w-[46%] -translate-x-1/2 ${isFacingQibla ? 'opacity-90' : 'opacity-60'}`}
                  style={{ clipPath: 'polygon(50% 100%, 0 0, 100% 0)', background: 'linear-gradient(to top, rgba(255,255,255,0.02), rgba(255,255,255,0.22))' }}
                />
                <span className="absolute left-1/2 top-[5%]" style={{ transform: `translateX(-50%) rotate(${-qiblaAngle}deg)` }}>
                  <KaabaIcon className="w-9 h-9 drop-shadow" />
                </span>
              </div>
              <span className="absolute left-1/2 bottom-[7%] -translate-x-1/2 text-2xl font-semibold italic text-white/40">N</span>
              <span className="absolute left-1/2 bottom-[7%] -translate-x-1/2 -translate-y-8 w-1.5 h-1.5 rounded-full bg-white/30" />
              {[38, 122, 200, 250, 310].map(a => (
                <span key={a} className="absolute inset-0" style={{ transform: `rotate(${a}deg)` }}>
                  <span className="absolute left-1/2 top-[14%] w-2 h-2 -translate-x-1/2 rounded-full bg-white/25" />
                </span>
              ))}
            </motion.div>
            <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-14 h-14 rounded-full bg-white/20" />
          </div>

          {!isSensorActive && permissionGranted && (
            <p className="mt-6 px-8 text-center text-[13px] text-white/70">{NO_SENSOR[lang] || NO_SENSOR.en}</p>
          )}

          <MosqueSilhouette className="absolute bottom-0 inset-x-0 w-full text-[#3a0d43]" />
          <button
            onClick={() => setView('map')}
            className="absolute bottom-8 left-1/2 -translate-x-1/2 z-10 inline-flex items-center gap-2 bg-white text-accent font-semibold text-[14px] px-4 py-2.5 rounded-xl shadow-lg"
          >
            <MapIcon size={16} /> {MAP_LABEL[lang] || MAP_LABEL.en}
          </button>
        </div>
      )}

      {view === 'map' && (
        <button
          onClick={() => setView('compass')}
          aria-label={t.qiblaTitle}
          className="absolute top-14 right-20 z-[1000] w-12 h-12 rounded-full bg-accent text-white shadow-lg flex items-center justify-center"
        >
          <Compass size={20} />
        </button>
      )}

      {/* Loading Overlay */}
      {(loading || !mapLoaded) && (
        <div className="absolute inset-0 z-50 bg-ink flex flex-col items-center justify-center gap-3">
          <Loader2 className="animate-spin text-gold" size={36} />
          <p className="text-xs font-bold text-sage/80">{t.locating}</p>
        </div>
      )}

      {/* Permission screen — compass sensors need a tap to enable (iOS) */}
      {(permissionGranted === false || permissionGranted === null) && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="absolute inset-0 z-[1200] flex flex-col bg-gradient-to-b from-accent to-accent-deep text-white overflow-hidden"
        >
          <div className="pt-safe px-4 flex items-center">
            <button onClick={onBack} aria-label="Back" className="w-11 h-11 -ml-1 rounded-full flex items-center justify-center hover:bg-white/10">
              <ChevronLeft size={24} className="rtl:rotate-180" />
            </button>
            <h1 className="flex-1 text-center text-[19px] font-semibold pr-10">{t.qiblaTitle}</h1>
          </div>

          <div className="flex-1 flex flex-col items-center justify-center px-8 pb-40 text-center">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="relative w-40 h-40 rounded-full bg-[#3a0d43] shadow-[inset_0_6px_24px_rgba(0,0,0,0.45),0_0_0_10px_rgba(255,255,255,0.07)] flex items-center justify-center"
            >
              <motion.div
                className="absolute inset-0"
                animate={{ rotate: [0, 25, -15, 0] }}
                transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
              >
                <span className="absolute left-1/2 top-3 -translate-x-1/2"><KaabaIcon className="w-8 h-8" /></span>
                <span className="absolute left-1/2 bottom-3 -translate-x-1/2 text-lg font-semibold italic text-white/40">N</span>
              </motion.div>
              <span className="w-10 h-10 rounded-full bg-white/20" />
            </motion.div>

            <h2 className="mt-8 text-[22px] font-semibold">{t.allowCompassTitle}</h2>
            <p className="mt-2 text-[14px] leading-relaxed text-white/75 max-w-xs">{t.allowCompassDesc}</p>
            <motion.button
              whileTap={{ scale: 0.96 }}
              onClick={requestPermission}
              className="mt-7 w-full max-w-xs h-12 rounded-2xl bg-white text-accent text-[15px] font-semibold shadow-lg"
            >
              {t.enableCompassBtn}
            </motion.button>
          </div>

          <MosqueSilhouette className="absolute bottom-0 inset-x-0 w-full text-[#3a0d43] pointer-events-none" />
        </motion.div>
      )}

      {/* Sensor timeout toast — permission granted but events not firing (iOS session expired) */}
      {permissionGranted === true && sensorTimedOut && !isSensorActive && (
        <div className="absolute bottom-28 left-1/2 -translate-x-1/2 z-[1200] w-[90%] max-w-sm">
          <div className="bg-black/80 backdrop-blur-lg border border-gold/30 rounded-2xl px-4 py-3.5 flex items-center gap-3 shadow-lg">
            <Compass size={18} className="text-gold shrink-0" />
            <p className="text-xs text-fg/80 leading-snug flex-1">
              {t.compassNotSupported}
            </p>
            <button
              onClick={requestPermission}
              className="text-gold font-bold text-xs shrink-0"
            >
              {t.enableCompassBtn}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const NO_SENSOR: Record<string, string> = {
  en: 'No compass sensor. Point the N to north and the Kaaba shows the Qibla.',
  es: 'Sin sensor de brújula. Orienta la N hacia el norte y la Kaaba marcará la Qibla.',
  ar: 'لا يوجد مستشعر بوصلة. وجّه حرف N نحو الشمال لتشير الكعبة إلى القبلة.',
  fr: 'Pas de boussole. Orientez le N vers le nord : la Kaaba indique la Qibla.',
  de: 'Kein Kompass-Sensor. Richte das N nach Norden aus, dann zeigt die Kaaba die Qibla.',
  tr: 'Pusula sensörü yok. N harfini kuzeye çevirin; Kâbe kıbleyi gösterir.',
  pt: 'Sem sensor de bússola. Aponte o N para o norte e a Kaaba indicará a Qibla.',
};

const MAP_LABEL: Record<string, string> = {
  en: 'Map', es: 'Mapa', ar: 'الخريطة', fr: 'Carte', de: 'Karte', tr: 'Harita', pt: 'Mapa',
};

// Simple Kaaba glyph: black cube with the gold band (kiswah belt).
function KaabaIcon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <path d="M16 3 29 9v14l-13 6L3 23V9z" fill="#1b1b1f" />
      <path d="M16 3 29 9 16 15 3 9z" fill="#33333a" />
      <path d="M3 13.5 16 19.5 29 13.5v2.6L16 22 3 16.1z" fill="#d9b25a" />
      <path d="M16 15v14" stroke="#000" strokeOpacity=".35" />
    </svg>
  );
}
