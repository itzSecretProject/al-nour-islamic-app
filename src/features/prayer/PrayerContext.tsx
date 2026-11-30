import React, { createContext, useContext, useCallback, useEffect, useState } from 'react';
import { fetchMonthlyPrayerTimes } from './aladhan';
import { PrayerData } from '../../shared/types';
import { useLocation } from '../../shared/useLocation';
import { useSettings } from '../settings/useSettings';
import { monthCacheKey, readMonthCache } from './prayerTime';

const localDayStamp = () => {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};

interface PrayerContextType {
  prayerData: PrayerData | null;
  loading: boolean;
  error: string | null;
  resolvedCityName: string;
  refreshPrayerTimes: () => Promise<void>;
  /** Timings for any calendar date (cache first, then network). */
  loadDay: (date: Date) => Promise<PrayerData | null>;
}

const PrayerContext = createContext<PrayerContextType>({
  prayerData: null,
  loading: true,
  error: null,
  resolvedCityName: '',
  refreshPrayerTimes: async () => {},
  loadDay: async () => null,
});

async function getCityName(lat: number, lng: number, lang: string = 'en'): Promise<string> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&zoom=16&accept-language=${lang}`
    );
    if (!res.ok) throw new Error('Geocoding failed');
    const data = await res.json();
    const address = data.address;
    if (address) {
      // "Neighbourhood, City" — e.g. "Las Chapas, Marbella".
      const place = address.suburb || address.neighbourhood || address.quarter || address.village || address.hamlet || '';
      const city = address.city || address.town || address.municipality || address.village || address.county || address.state || '';
      if (place && city && place !== city) return `${place}, ${city}`;
      if (city || place) return city || place;
    }
    return data.display_name ? data.display_name.split(',').slice(0, 2).join(',').trim() : `${lat.toFixed(3)}, ${lng.toFixed(3)}`;
  } catch {
    return `${lat.toFixed(3)}, ${lng.toFixed(3)}`;
  }
}

export const PrayerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const browserLocation = useLocation();
  const { settings } = useSettings();
  
  const [prayerData, setPrayerData] = useState<PrayerData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [resolvedCityName, setResolvedCityName] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  // Changes at local midnight (and when the app returns to the foreground on a
  // new day) so the schedule, Hijri date and countdown never go stale.
  const [dayStamp, setDayStamp] = useState(localDayStamp);

  useEffect(() => {
    const check = () => setDayStamp(prev => (prev === localDayStamp() ? prev : localDayStamp()));
    const id = setInterval(check, 30_000);
    const onVis = () => { if (document.visibilityState === 'visible') check(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onVis); };
  }, []);

  const loadPrayerTimes = useCallback(async () => {
    setLoading(true);
    setError(null);

    let lat = 21.422487; // Mecca defaults
    let lng = 39.826206;
    let cityName = 'Mecca';

    if (settings.locationMode === 'auto') {
      if (browserLocation.loading) return; // Wait for browser location
      if (browserLocation.latitude && browserLocation.longitude) {
        lat = browserLocation.latitude;
        lng = browserLocation.longitude;
        // Fetch or use cached city name
        const cacheKey = `resolved_place_${lat.toFixed(4)}_${lng.toFixed(4)}_${settings.language || 'en'}`;
        const cachedCity = localStorage.getItem(cacheKey);
        if (cachedCity) {
          cityName = cachedCity;
        } else {
          cityName = await getCityName(lat, lng, settings.language || 'en');
          localStorage.setItem(cacheKey, cityName);
        }
      } else {
        cityName = 'Mecca (Default)';
      }
    } else {
      // Manual location mode
      lat = settings.manualLatitude;
      lng = settings.manualLongitude;
      cityName = settings.manualCityName || `${lat.toFixed(3)}, ${lng.toFixed(3)}`;
    }

    setResolvedCityName(cityName);
    setCoords({ lat, lng });

    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1; // 1-12
    const day = now.getDate();

    // Cache key for the month
    const cacheKey = monthCacheKey(lat, lng, year, month, settings.calculationMethod);
    const cachedDataStr = localStorage.getItem(cacheKey);

    if (cachedDataStr) {
      try {
        const monthlyData = JSON.parse(cachedDataStr);
        const dayData = monthlyData.find((d: any) => parseInt(d.date.gregorian.day) === day) || monthlyData[day - 1];
        if (dayData) {
          setPrayerData({
            timings: dayData.timings,
            date: dayData.date,
            meta: dayData.meta
          });
          setLoading(false);
          return;
        }
      } catch (e) {
        console.error('Failed to parse cached monthly timings', e);
      }
    }

    // Try fetching from API
    try {
      const monthlyData = await fetchMonthlyPrayerTimes(lat, lng, year, month, settings.calculationMethod);
      if (monthlyData && monthlyData.length > 0) {
        // Cache the entire month
        localStorage.setItem(cacheKey, JSON.stringify(monthlyData));
        const dayData = monthlyData.find((d: any) => parseInt(d.date.gregorian.day) === day) || monthlyData[day - 1];
        setPrayerData({
          timings: dayData.timings,
          date: dayData.date,
          meta: dayData.meta
        });
      } else {
        throw new Error('No timings returned from API');
      }
    } catch (err: any) {
      console.error('Failed to fetch timings, looking for fallback cache', err);
      // Fallback: use cached timings for the CURRENT month/year only, so we never
      // show another month's prayer schedule when offline.
      let foundFallback = false;
      const monthSuffix = `_${year}_${month}_m${settings.calculationMethod}`;
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('monthly_prayers_') && key.endsWith(monthSuffix)) {
          try {
            const data = JSON.parse(localStorage.getItem(key) || '');
            const dayData = data.find((d: any) => parseInt(d.date.gregorian.day) === day) || data[day - 1];
            if (dayData) {
              setPrayerData({
                timings: dayData.timings,
                date: dayData.date,
                meta: dayData.meta
              });
              foundFallback = true;
              setError('Offline Fallback - Loaded from local cache');
              break;
            }
          } catch {}
        }
      }
      if (!foundFallback) {
        setError(err.message || 'Failed to fetch prayer times');
      }
    } finally {
      setLoading(false);
    }
  }, [
    browserLocation.latitude,
    browserLocation.longitude,
    browserLocation.loading,
    settings.locationMode,
    settings.manualLatitude,
    settings.manualLongitude,
    settings.manualCityName,
    settings.calculationMethod,
    dayStamp,
  ]);

  useEffect(() => {
    loadPrayerTimes();
  }, [loadPrayerTimes]);

  const loadDay = useCallback(async (date: Date): Promise<PrayerData | null> => {
    if (!coords) return null;
    const { lat, lng } = coords;
    const y = date.getFullYear();
    const m = date.getMonth() + 1;
    const pick = (rows: any[]) => {
      const row = rows.find((d: any) => parseInt(d.date.gregorian.day) === date.getDate());
      return row ? { timings: row.timings, date: row.date, meta: row.meta } : null;
    };
    const cached = readMonthCache(lat, lng, y, m, settings.calculationMethod);
    if (cached.length) return pick(cached);
    try {
      const rows = await fetchMonthlyPrayerTimes(lat, lng, y, m, settings.calculationMethod);
      if (rows?.length) {
        localStorage.setItem(monthCacheKey(lat, lng, y, m, settings.calculationMethod), JSON.stringify(rows));
        return pick(rows);
      }
    } catch {}
    return null;
  }, [coords, settings.calculationMethod]);

  return (
    <PrayerContext.Provider
      value={{
        prayerData,
        loading,
        error,
        resolvedCityName,
        refreshPrayerTimes: loadPrayerTimes,
        loadDay,
      }}
    >
      {children}
    </PrayerContext.Provider>
  );
};

export const usePrayerData = () => useContext(PrayerContext);
