import { useEffect } from 'react';
import { useSettings } from '../settings/useSettings';
import { ayahAudioUrl } from './quranApi';

// Must match the Service Worker's AUDIO_CACHE_NAME, or the SW purges these
// entries on activation and playback can't find them offline.
const AUDIO_CACHE = 'al-nour-audio-v4';
const AYAH_GAP_MS = 1200;
const SURAH_GAP_MS = 3000;

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>(resolve => {
    const id = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => { clearTimeout(id); resolve(); }, { once: true });
  });

// The whole recitation is over 1 GB, so it is only pre-cached on a connection
// the browser reports as Wi-Fi or Ethernet. Elsewhere (mobile data, or browsers
// that don't say, like Safari) surahs are downloaded from the reader on request.
function onUnmeteredNetwork(): boolean {
  if (!navigator.onLine) return false;
  const conn = (navigator as Navigator & { connection?: { type?: string; saveData?: boolean } }).connection;
  if (!conn || conn.saveData) return false;
  return conn.type === 'wifi' || conn.type === 'ethernet';
}

export function useBackgroundDownloader() {
  const { settings } = useSettings();
  const reciter = settings.reciter || 'ar.alafasy';

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let running = false;

    const run = async () => {
      if (running || !onUnmeteredNetwork()) return;
      running = true;
      try {
        const res = await fetch('https://api.alquran.cloud/v1/surah', { signal });
        if (!res.ok) return;
        const surahs: { number: number; numberOfAyahs: number }[] = (await res.json()).data;
        const progressKey = `audio_precache_v2_${reciter}`;
        const start = parseInt(localStorage.getItem(progressKey) || '1', 10);
        const cache = await caches.open(AUDIO_CACHE);

        for (const { number, numberOfAyahs } of surahs.filter(x => x.number >= start)) {
          let complete = true;
          for (let ayah = 1; ayah <= numberOfAyahs; ayah++) {
            if (signal.aborted || !onUnmeteredNetwork()) return;
            const url = ayahAudioUrl(reciter, number, ayah);
            if (await cache.match(url)) continue;
            try {
              const audio = await fetch(url, { signal });
              if (audio.ok) await cache.put(url, audio);
              else complete = false;
            } catch {
              complete = false;
            }
            await sleep(AYAH_GAP_MS, signal);
          }
          // Only move on once every ayah of this surah is stored, so a failed
          // file is retried on the next run instead of being skipped for good.
          if (!complete) return;
          localStorage.setItem(progressKey, String(number + 1));
          await sleep(SURAH_GAP_MS, signal);
        }
      } catch (err) {
        if ((err as Error).name !== 'AbortError') console.warn('[Background Downloader]', err);
      } finally {
        running = false;
      }
    };

    run();
    const conn = (navigator as Navigator & { connection?: EventTarget }).connection;
    window.addEventListener('online', run);
    conn?.addEventListener('change', run);
    return () => {
      controller.abort();
      window.removeEventListener('online', run);
      conn?.removeEventListener('change', run);
    };
  }, [reciter]);
}
