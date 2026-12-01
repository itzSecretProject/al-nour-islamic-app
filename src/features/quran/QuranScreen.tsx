import React, { useState, useEffect, useRef, Suspense, lazy } from 'react';
import { fetchAllSurahs, fetchSurahEditions, searchQuranText, withAllah, SurahMeta, SurahData, TextMatch } from './quranApi';
import { ChevronLeft, ChevronRight, Play, Pause, Loader2, Download, CheckCircle2, Repeat, Repeat1, Share2, Languages, Search, Bookmark, BookmarkCheck, BookOpenText, X, Minus, Plus, ScrollText } from 'lucide-react';

const WordByWordScreen = lazy(() => import('./WordByWordScreen').then(m => ({ default: m.WordByWordScreen })));
const TafsirSheet = lazy(() => import('./TafsirSheet').then(m => ({ default: m.TafsirSheet })));
import { motion, AnimatePresence } from 'motion/react';
import { useSettings } from '../settings/useSettings';
import { translations, LANGUAGE_TRANSLATION_EDITIONS } from '../../shared/translations';
import { shareAyahCard } from '../../shared/shareCard';

interface VerseOfDay {
  arabic: string;
  translation: string;
  transliteration: string;
  reference: string;
}

const RECITER_NAMES: Record<string, string> = {
  'ar.alafasy': 'Mishary Alafasy',
  'ar.yasseraddussari': 'Yasser Al-Dossari',
  'ar.saadghamidi': 'Saad Al-Ghamdi',
  'ar.abdurrahmaansudais': 'Abdurrahman As-Sudais',
  'ar.mahermuaiqly': 'Maher Al-Muaiqly',
  'ar.husary': 'Mahmoud Al-Husary',
  'ar.ahmedajamy': 'Ahmed Al-Ajmy',
  'ar.shaatree': 'Abu Bakr Al-Shatri',
};

interface AyahRef { surah: number; ayah: number; name: string; at: number }
const LAST_READ_KEY = 'quran_last_read';
const BOOKMARKS_KEY = 'quran_bookmarks';
const readJSON = <T,>(key: string, fallback: T): T => {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
};
const writeJSON = (key: string, v: unknown) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch {} };
// "Al-Baqara" / "al baqarah" / "Baqara" all match.
const norm = (x: string) => x.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9؀-ۿ]/g, '');

// Where each of the 30 ajza' begins (surah, ayah).
const JUZ_STARTS: [number, number][] = [
  [1, 1], [2, 142], [2, 253], [3, 93], [4, 24], [4, 148], [5, 82], [6, 111], [7, 88], [8, 41],
  [9, 93], [11, 6], [12, 53], [15, 1], [17, 1], [18, 75], [21, 1], [23, 1], [25, 21], [27, 56],
  [29, 46], [33, 31], [36, 28], [39, 32], [41, 47], [46, 1], [51, 31], [58, 1], [67, 1], [78, 1],
];

const QT: Record<string, { search: string; cont: string; ayah: string; bookmarks: string; meccan: string; medinan: string; none: string; jump: string; surahs: string; juz: string; sajda: string; translit: string; translation: string; inText: string; showing: string; tafsir: string }> = {
  en: { search: 'Search surah, number or 2:255', cont: 'Continue reading', ayah: 'Ayah', bookmarks: 'Bookmarks', meccan: 'Meccan', medinan: 'Medinan', none: 'No surah found', jump: 'Go to', surahs: 'Surahs', juz: 'Juz', sajda: 'Sajda', translit: 'Transliteration', translation: 'Translation', inText: 'In the text of the Quran', showing: 'Showing {n} of {total}', tafsir: 'Tafsir' },
  es: { search: 'Busca sura, número o 2:255', cont: 'Seguir leyendo', ayah: 'Aleya', bookmarks: 'Marcadores', meccan: 'Mecana', medinan: 'Medinense', none: 'No se encontró ninguna sura', jump: 'Ir a', surahs: 'Suras', juz: 'Juz', sajda: 'Postración', translit: 'Pronunciación', translation: 'Traducción', inText: 'En el texto del Corán', showing: 'Mostrando {n} de {total}', tafsir: 'Tafsir' },
  ar: { search: 'ابحث عن سورة أو رقم أو 2:255', cont: 'متابعة القراءة', ayah: 'آية', bookmarks: 'العلامات', meccan: 'مكية', medinan: 'مدنية', none: 'لا توجد سورة', jump: 'اذهب إلى', surahs: 'السور', juz: 'الأجزاء', sajda: 'سجدة', translit: 'النطق', translation: 'الترجمة', inText: 'في نص القرآن', showing: 'عرض {n} من {total}', tafsir: 'التفسير' },
  fr: { search: 'Sourate, numéro ou 2:255', cont: 'Reprendre la lecture', ayah: 'Verset', bookmarks: 'Favoris', meccan: 'Mecquoise', medinan: 'Médinoise', none: 'Aucune sourate', jump: 'Aller à', surahs: 'Sourates', juz: 'Juz', sajda: 'Prosternation', translit: 'Translittération', translation: 'Traduction', inText: 'Dans le texte du Coran', showing: '{n} sur {total}', tafsir: 'Tafsir' },
  de: { search: 'Sure, Nummer oder 2:255', cont: 'Weiterlesen', ayah: 'Vers', bookmarks: 'Lesezeichen', meccan: 'Mekkanisch', medinan: 'Medinensisch', none: 'Keine Sure gefunden', jump: 'Gehe zu', surahs: 'Suren', juz: 'Juz', sajda: 'Niederwerfung', translit: 'Umschrift', translation: 'Übersetzung', inText: 'Im Korantext', showing: '{n} von {total}', tafsir: 'Tafsir' },
  tr: { search: 'Sure, numara veya 2:255', cont: 'Okumaya devam et', ayah: 'Ayet', bookmarks: 'Yer imleri', meccan: 'Mekki', medinan: 'Medeni', none: 'Sure bulunamadı', jump: 'Git', surahs: 'Sureler', juz: 'Cüz', sajda: 'Secde', translit: 'Okunuş', translation: 'Meal', inText: 'Kur’an metninde', showing: '{total} sonuçtan {n}', tafsir: 'Tefsir' },
  pt: { search: 'Surata, número ou 2:255', cont: 'Continuar lendo', ayah: 'Versículo', bookmarks: 'Marcadores', meccan: 'Mecana', medinan: 'Medinense', none: 'Nenhuma surata', jump: 'Ir para', surahs: 'Suratas', juz: 'Juz', sajda: 'Prostração', translit: 'Pronúncia', translation: 'Tradução', inText: 'No texto do Alcorão', showing: 'Mostrando {n} de {total}', tafsir: 'Tafsir' },
};

export function QuranScreen({ openRequest }: { openRequest?: { surah: number; at: number } | null } = {}) {
  const { settings, updateSetting } = useSettings();
  const lang = settings.language || 'es';
  const t = translations[lang] || translations.es;

  const [surahs, setSurahs] = useState<SurahMeta[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [verseOfDay, setVerseOfDay] = useState<VerseOfDay | null>(null);
  
  const [selectedSurah, setSelectedSurah] = useState<number | null>(null);
  const q = QT[lang] || QT.en;
  const [query, setQuery] = useState('');
  const [textSearch, setTextSearch] = useState<{ q: string; loading: boolean; count: number; matches: TextMatch[] }>({ q: '', loading: false, count: 0, matches: [] });
  const [tafsirFor, setTafsirFor] = useState<{ surah: number; ayah: number; name: string } | null>(null);
  const [listMode, setListMode] = useState<'surah' | 'juz'>('surah');
  const [lastRead, setLastRead] = useState<AyahRef | null>(() => readJSON<AyahRef | null>(LAST_READ_KEY, null));
  const [bookmarks, setBookmarks] = useState<AyahRef[]>(() => readJSON<AyahRef[]>(BOOKMARKS_KEY, []));
  const pendingAyahRef = useRef<number | null>(null);
  const fontScale = Math.min(1.6, Math.max(0.8, settings.quranFontScale || 1));
  const [surahData, setSurahData] = useState<SurahData[] | null>(null);
  const [loadingSurah, setLoadingSurah] = useState(false);
  const [surahError, setSurahError] = useState<string | null>(null);
  
  const [playingAyah, setPlayingAyah] = useState<number | null>(null);
  // ONE persistent <audio> element reused for every ayah. It gets "unlocked" by the
  // first user tap, after which iOS allows programmatic .play() on it forever — even
  // after awaiting a slow network fetch (a fresh `new Audio()` per ayah gets BLOCKED
  // by iOS when the file isn't cached yet, e.g. right after switching reciter).
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const playingAyahRef = useRef<number | null>(null);
  const playTokenRef = useRef(0);
  const surahDataRef = useRef<SurahData[] | null>(null);
  const blobUrlsRef = useRef<string[]>([]);
  // url → object-URL cache so the next ayah is ready before the current ends (gapless).
  const prefetchRef = useRef<Map<string, string>>(new Map());

  // Tiny silent WAV used to unlock the audio element inside the tap gesture.
  const SILENT_WAV = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';

  const ensureAudioEl = (): HTMLAudioElement => {
    if (!audioRef.current) {
      const el = new Audio(SILENT_WAV);
      el.preload = 'auto';
      // Play the silent clip during the user gesture → element is user-activated.
      el.play().catch(() => {});
      audioRef.current = el;
      wireMediaSession(el);
    }
    return audioRef.current;
  };

  // Lock-screen / notification controls (play, pause, next/prev ayah) via the
  // Media Session API — lets recitation continue in the background with OS controls.
  const wireMediaSession = (el: HTMLAudioElement) => {
    const ms = (navigator as any).mediaSession;
    if (!ms) return;
    try {
      ms.setActionHandler('play', () => { el.play().catch(() => {}); });
      ms.setActionHandler('pause', () => { el.pause(); });
      ms.setActionHandler('nexttrack', () => {
        const cur = playingAyahRef.current;
        const ed = surahDataRef.current?.find(d => d.edition.format === 'audio');
        const nx = cur != null ? ed?.ayahs.find(a => a.numberInSurah === cur + 1) : undefined;
        if (nx?.audio) playAudio(nx.numberInSurah, nx.audio);
      });
      ms.setActionHandler('previoustrack', () => {
        const cur = playingAyahRef.current;
        const ed = surahDataRef.current?.find(d => d.edition.format === 'audio');
        const pv = cur != null ? ed?.ayahs.find(a => a.numberInSurah === cur - 1) : undefined;
        if (pv?.audio) playAudio(pv.numberInSurah, pv.audio);
      });
    } catch {}
  };

  const updateMediaSessionMeta = (ayahNum: number) => {
    const ms = (navigator as any).mediaSession;
    if (!ms || typeof (window as any).MediaMetadata === 'undefined') return;
    const meta = surahs.find(s => s.number === selectedSurah);
    const reciterName = RECITER_NAMES[settings.reciter || 'ar.alafasy'] || 'Al Nour';
    try {
      ms.metadata = new (window as any).MediaMetadata({
        title: `${meta?.englishName || 'Surah'} · ${lang === 'ar' ? 'آية' : 'Ayah'} ${ayahNum}`,
        artist: reciterName,
        album: meta?.name || 'Al Nour',
        artwork: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      });
      ms.playbackState = 'playing';
    } catch {}
  };
  
  const [showTransliteration, setShowTransliteration] = useState(true);
  const [showTranslation, setShowTranslation] = useState(true);

  // Download states
  const [downloadingSurah, setDownloadingSurah] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [isDownloaded, setIsDownloaded] = useState(false);
  const [showWordByWord, setShowWordByWord] = useState(false);

  // Autoplay states & refs
  const [autoplay, setAutoplay] = useState(true);
  const autoplayRef = useRef(autoplay);
  const lastInteractionRef = useRef(0);

  useEffect(() => {
    autoplayRef.current = autoplay;
  }, [autoplay]);

  // Keep a ref in sync so the autoplay chain always reads the CURRENT surah/reciter
  // data instead of a stale closure from when playback started.
  useEffect(() => {
    surahDataRef.current = surahData;
  }, [surahData]);

  // Track user touch/scroll interactions to pause auto-scrolling
  const handleUserActivity = () => {
    lastInteractionRef.current = Date.now();
  };

  useEffect(() => {
    if (selectedSurah === null) return;
    
    lastInteractionRef.current = Date.now();
    const events = ['touchstart', 'scroll', 'mousedown', 'wheel', 'touchmove'];
    events.forEach(e => window.addEventListener(e, handleUserActivity, { passive: true }));
    
    return () => {
      events.forEach(e => window.removeEventListener(e, handleUserActivity));
    };
  }, [selectedSurah]);

  // Auto-scroll to currently playing Ayah on inactive user state
  useEffect(() => {
    if (playingAyah !== null) {
      const checkAndScroll = () => {
        const timeSinceInteraction = Date.now() - lastInteractionRef.current;
        if (timeSinceInteraction > 6000) {
          const el = document.getElementById(`ayah-card-${playingAyah}`);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        }
      };

      const timeout = setTimeout(checkAndScroll, 250);
      return () => clearTimeout(timeout);
    }
  }, [playingAyah]);

  useEffect(() => {
    fetchAllSurahs().then(data => {
      setSurahs(data);
      setLoadingList(false);
    });
  }, []);

  // Verse of the day — deterministic per calendar day, cached so it only fetches once.
  useEffect(() => {
    const now = new Date();
    const dayOfYear = Math.floor((now.getTime() - new Date(now.getFullYear(), 0, 0).getTime()) / 86400000);
    const ayahNum = (dayOfYear % 6236) + 1;
    const trans = LANGUAGE_TRANSLATION_EDITIONS[settings.language] || 'en.sahih';
    const cacheKey = `verse_of_day_v2_${now.getFullYear()}_${dayOfYear}_${settings.language}`;
    const cached = localStorage.getItem(cacheKey);
    if (cached) {
      try { setVerseOfDay(JSON.parse(cached)); return; } catch {}
    }
    let active = true;
    fetch(`https://api.alquran.cloud/v1/ayah/${ayahNum}/editions/quran-uthmani,${trans},en.transliteration`)
      .then(r => r.json())
      .then(json => {
        if (!active || json.code !== 200) return;
        const eds = json.data as any[];
        const ar = eds.find(e => e.edition.identifier === 'quran-uthmani');
        const tr = eds.find(e => e.edition.identifier === trans) || eds.find(e => e.edition.type === 'translation');
        const tl = eds.find(e => e.edition.identifier === 'en.transliteration');
        if (!ar) return;
        const v: VerseOfDay = {
          arabic: ar.text,
          translation: withAllah(tr?.text || '', trans),
          transliteration: tl?.text || '',
          reference: `${ar.surah.englishName} ${ar.surah.number}:${ar.numberInSurah}`,
        };
        setVerseOfDay(v);
        try { localStorage.setItem(cacheKey, JSON.stringify(v)); } catch {}
      })
      .catch(() => {});
    return () => { active = false; };
  }, [settings.language]);

  // Reload surah data when selected surah, language, or reciter settings change
  useEffect(() => {
    if (selectedSurah === null) return;
    const selectedSurahNum = selectedSurah; // Use a helper reference
    if (selectedSurahNum === null) return;
    
    let active = true;
    setLoadingSurah(true);
    setSurahError(null);
    setSurahData(null);
    stopPlayback();
    
    const transEdition = LANGUAGE_TRANSLATION_EDITIONS[settings.language] || 'en.sahih';
    const reciterEdition = settings.reciter || 'ar.alafasy';
    clearBlobUrls();
    fetchSurahEditions(selectedSurahNum, transEdition, reciterEdition)
      .then(data => {
        if (active) {
          setSurahData(data);
          setLoadingSurah(false);
        }
      })
      .catch(err => {
        console.error(err);
        if (active) {
          setSurahError(t.quranSurahError);
          setLoadingSurah(false);
        }
      });
      
    return () => {
      active = false;
    };
  }, [selectedSurah, settings.language, settings.reciter]);

  // Check if surah audio is already fully cached
  const checkDownloadStatus = async (data: SurahData[]) => {
    const audioEdition = data.find(d => d.edition.format === 'audio');
    if (!audioEdition) return;
    try {
      const cache = await caches.open('al-nour-audio-v4');
      let allExist = true;
      for (const ayah of audioEdition.ayahs) {
        if (ayah.audio) {
          const match = await cache.match(ayah.audio);
          if (!match) {
            allExist = false;
            break;
          }
        }
      }
      setIsDownloaded(allExist);
    } catch {
      setIsDownloaded(false);
    }
  };

  useEffect(() => {
    if (surahData) {
      checkDownloadStatus(surahData);
    }
  }, [surahData]);

  const clearBlobUrls = () => {
    blobUrlsRef.current.forEach(url => URL.revokeObjectURL(url));
    blobUrlsRef.current = [];
    prefetchRef.current.clear();
  };

  const openSurah = (num: number, ayah?: number) => {
    pendingAyahRef.current = ayah && ayah > 1 ? ayah : null;
    setSelectedSurah(num);
  };

  // Another screen (e.g. the Friday Al-Kahf card) asked to open a surah.
  useEffect(() => {
    if (openRequest) openSurah(openRequest.surah);
  }, [openRequest?.at]);

  const isBookmarked = (surah: number, ayah: number) => bookmarks.some(b => b.surah === surah && b.ayah === ayah);
  const toggleBookmark = (surah: number, ayah: number, name: string) => {
    setBookmarks(prev => {
      const next = prev.some(b => b.surah === surah && b.ayah === ayah)
        ? prev.filter(b => !(b.surah === surah && b.ayah === ayah))
        : [{ surah, ayah, name, at: Date.now() }, ...prev];
      writeJSON(BOOKMARKS_KEY, next);
      return next;
    });
    if (navigator.vibrate) navigator.vibrate(8);
  };

  // Search: by number, transliterated/English/Arabic name, or "surah:ayah".
  const refMatch = query.trim().match(/^(\d{1,3})\s*[:.\s]\s*(\d{1,3})$/);
  const filteredSurahs = (() => {
    const raw = query.trim();
    if (!raw) return surahs;
    if (/^\d+$/.test(raw)) return surahs.filter(x => String(x.number).startsWith(raw));
    if (refMatch) return surahs.filter(x => x.number === parseInt(refMatch[1]));
    const n = norm(raw);
    return surahs.filter(x =>
      norm(x.englishName).includes(n) ||
      norm(x.englishNameTranslation).includes(n) ||
      norm(x.name).includes(n),
    );
  })();

  // Full-text search in the reader's translation (or the Arabic), debounced.
  const textQuery = query.trim();
  const wantsTextSearch = textQuery.length >= 3 && !/^\d+$/.test(textQuery) && !refMatch;
  useEffect(() => {
    if (!wantsTextSearch) return;
    let alive = true;
    setTextSearch(s => ({ ...s, q: textQuery, loading: true }));
    const timer = setTimeout(() => {
      searchQuranText(textQuery, lang)
        .then(r => alive && setTextSearch({ q: textQuery, loading: false, ...r }))
        .catch(() => alive && setTextSearch({ q: textQuery, loading: false, count: 0, matches: [] }));
    }, 450);
    return () => { alive = false; clearTimeout(timer); };
  }, [textQuery, wantsTextSearch, lang]);

  const closeSurah = () => {
    stopPlayback();
    setSelectedSurah(null);
    setSurahError(null);
    clearBlobUrls();
  };

  const handleDownload = async () => {
    const audioEdition = surahData?.find(d => d.edition.format === 'audio');
    if (!surahData || !audioEdition) return;
    setDownloadingSurah(true);
    setDownloadProgress(0);
    
    const ayahs = audioEdition.ayahs;
    try {
      const cache = await caches.open('al-nour-audio-v4');
      let successCount = 0;
      const total = ayahs.filter(a => a.audio).length;
      
      for (let i = 0; i < ayahs.length; i++) {
        const ayah = ayahs[i];
        if (ayah.audio) {
          try {
            const match = await cache.match(ayah.audio);
            if (!match) {
              const res = await fetch(ayah.audio);
              if (res.ok) {
                await cache.put(ayah.audio, res);
              }
            }
            successCount++;
            setDownloadProgress(Math.round((successCount / total) * 100));
          } catch (e) {
            console.error("Error caching ayah:", e);
          }
        }
      }
      setIsDownloaded(true);
    } catch (e) {
      console.error("Cache open error:", e);
    } finally {
      setDownloadingSurah(false);
    }
  };

  // Return an object-URL for the audio, reusing a prefetched one when available so
  // playback can start instantly (no fetch/decode gap between ayahs).
  const getBlobUrl = async (url: string): Promise<string> => {
    const cached = prefetchRef.current.get(url);
    if (cached) return cached;
    // Fetch via the service worker and play from a Blob URL to dodge Safari range bugs.
    // If the fetch fails (no CORS, flaky network), let the audio element stream it.
    let blob: Blob;
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(String(response.status));
      blob = await response.blob();
    } catch {
      return url;
    }
    const blobUrl = URL.createObjectURL(blob);
    blobUrlsRef.current.push(blobUrl);
    prefetchRef.current.set(url, blobUrl);
    return blobUrl;
  };

  // Warm the cache for the next ayah while the current one is still playing.
  const prefetchAudio = (url: string | undefined) => {
    if (!url || prefetchRef.current.has(url)) return;
    getBlobUrl(url).catch(() => {});
  };

  const setPlaying = (n: number | null) => {
    playingAyahRef.current = n;
    setPlayingAyah(n);
  };

  const stopPlayback = () => {
    playTokenRef.current++;
    if (audioRef.current) {
      audioRef.current.onended = null;
      audioRef.current.pause();
    }
    const ms = (navigator as any).mediaSession;
    if (ms) { try { ms.playbackState = 'paused'; } catch {} }
    setPlaying(null);
  };

  const playAudio = async (ayahNum: number, audioUrl: string | undefined) => {
    if (!audioUrl) return;

    // Tap on the ayah that's already playing → toggle off.
    if (playingAyahRef.current === ayahNum) {
      stopPlayback();
      return;
    }

    const el = ensureAudioEl();
    const token = ++playTokenRef.current;
    el.onended = null;
    el.pause();

    try {
      setPlaying(ayahNum);

      const blobUrl = await getBlobUrl(audioUrl);
      // Another play/stop happened while we were fetching → abandon this one.
      if (playTokenRef.current !== token) return;

      el.src = blobUrl;

      // Prefetch the next ayah NOW so onended can chain to it with no gap.
      // Read from the ref so reciter/surah switches mid-play use fresh data.
      const audioEdition = surahDataRef.current?.find(d => d.edition.format === 'audio');
      const nextAyah = audioEdition?.ayahs.find(a => a.numberInSurah === ayahNum + 1);
      prefetchAudio(nextAyah?.audio);

      el.onended = () => {
        if (!autoplayRef.current) {
          setPlaying(null);
          return;
        }
        if (nextAyah && nextAyah.audio) {
          playAudio(ayahNum + 1, nextAyah.audio);
        } else {
          setPlaying(null);
        }
      };

      await el.play();
      updateMediaSessionMeta(ayahNum);
    } catch (e: any) {
      if (playTokenRef.current === token) {
        console.error('Playback error:', e);
        setPlaying(null);
      }
    }
  };

  const handlePlaySurahToggle = () => {
    const audioEdition = surahData?.find(d => d.edition.format === 'audio');
    if (!audioEdition || audioEdition.ayahs.length === 0) return;

    if (playingAyahRef.current !== null) {
      stopPlayback();
    } else {
      // Unlock the element inside this tap before any awaits.
      ensureAudioEl();
      const firstAyah = audioEdition.ayahs[0];
      if (firstAyah && firstAyah.audio) {
        playAudio(firstAyah.numberInSurah, firstAyah.audio);
      }
    }
  };

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.onended = null;
        audioRef.current.pause();
        audioRef.current.src = '';
      }
      clearBlobUrls();
    };
  }, []);

  // Track the ayah at the top of the screen as the reading position, and jump
  // back to it (or to a bookmark) once the surah has loaded.
  const readerReady = !!(selectedSurah && surahData && !loadingSurah);
  useEffect(() => {
    if (!readerReady || !selectedSurah) return;
    const meta = surahs.find(x => x.number === selectedSurah);
    const name = meta?.englishName || `Surah ${selectedSurah}`;
    const target = pendingAyahRef.current;
    pendingAyahRef.current = null;
    if (target) {
      requestAnimationFrame(() => document.getElementById(`ayah-card-${target}`)?.scrollIntoView({ block: 'start' }));
    }
    const visible = new Set<number>();
    let timer: ReturnType<typeof setTimeout> | null = null;
    const save = () => {
      if (!visible.size) return;
      const ayah = Math.min(...visible);
      const ref = { surah: selectedSurah, ayah, name, at: Date.now() };
      writeJSON(LAST_READ_KEY, ref);
      setLastRead(ref);
    };
    const io = new IntersectionObserver(entries => {
      for (const e of entries) {
        const n = Number((e.target as HTMLElement).dataset.ayah);
        if (e.isIntersecting) visible.add(n); else visible.delete(n);
      }
      if (timer) clearTimeout(timer);
      timer = setTimeout(save, 600);
    }, { rootMargin: '-15% 0px -55% 0px' });
    document.querySelectorAll<HTMLElement>('[data-ayah]').forEach(el => io.observe(el));
    return () => { io.disconnect(); if (timer) clearTimeout(timer); };
  }, [readerReady, selectedSurah]);

  if (selectedSurah) {
    const arabic = surahData?.find(d => d.edition.identifier === 'quran-uthmani');
    const translation = surahData?.find(d => 
      d.edition.format === 'text' && 
      d.edition.identifier !== 'quran-uthmani' && 
      d.edition.identifier !== 'en.transliteration'
    );
    const audioEdition = surahData?.find(d => d.edition.format === 'audio');
    const transliteration = surahData?.find(d => d.edition.identifier === 'en.transliteration');

    return (
      <motion.div
        key={`surah-${selectedSurah}`}
        initial={{ opacity: 0, x: 32 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="flex flex-col min-h-full font-sans bg-transparent items-stretch px-4 pt-8 pb-8 text-fg"
      >
        <button onClick={closeSurah} className="flex items-center gap-2 text-sage mb-4 p-2 w-fit hover:text-gold transition-colors">
          <ChevronLeft size={20} />
          <span className="font-bold text-sm">{t.quranBack}</span>
        </button>
        
        {surahError ? (
          <div className="flex-1 flex flex-col items-center justify-center py-20 text-center px-4 bg-fg/[0.02] border border-fg/5 rounded-3xl backdrop-blur-xl max-w-sm mx-auto my-auto shadow-lg">
            <p className="text-yellow-700 font-bold text-sm mb-4 leading-relaxed">{surahError}</p>
            <button
              onClick={() => {
                setSurahError(null);
                const num = selectedSurah;
                setSelectedSurah(null);
                setTimeout(() => setSelectedSurah(num), 50);
              }}
              className="bg-accent hover:bg-accent-deep text-white font-bold py-2.5 px-6 rounded-2xl shadow-lg active:scale-95 transition-all text-xs"
            >
              {t.quranRetry}
            </button>
          </div>
        ) : loadingSurah || !arabic || !translation || !transliteration ? (
          <div className="flex-1 flex flex-col items-center justify-center py-40">
            <Loader2 className="animate-spin text-gold mb-4" size={32} />
            <p className="text-sage opacity-80 text-xs font-bold">
              {t.quranLoadingSurah}
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="text-center mb-6 border-b border-line pb-6 flex flex-col items-center">
              <h2 className="text-4xl font-arabic text-gold mb-2">{arabic.name}</h2>
              <p className="text-lg font-bold text-fg">{arabic.englishName}</p>
              <p className="text-xs text-sage mt-1 opacity-80 mb-5">
                {arabic.englishNameTranslation} • {arabic.revelationType} • {arabic.numberOfAyahs} Ayahs
              </p>
              
              {/* Offline Downloader & Play Controls Widget */}
              {audioEdition && (
                <div className="w-full max-w-sm mb-5 flex flex-col sm:flex-row gap-3 justify-center items-stretch px-4">
                  {/* General Play/Pause Button */}
                  <button
                    onClick={handlePlaySurahToggle}
                    className={`flex-1 font-bold text-xs py-2.5 px-4 rounded-2xl flex items-center justify-center gap-2 transition-all active:scale-95 shadow-md ${
                      playingAyah !== null 
                        ? 'bg-gold text-ink hover:bg-[#fbbf24]' 
                        : 'bg-accent text-white hover:bg-accent-deep'
                    }`}
                  >
                    {playingAyah !== null ? <Pause size={14} /> : <Play size={14} />}
                    <span>{playingAyah !== null ? (t.pauseSurah || 'Pause Surah') : (t.playSurah || 'Play Surah')}</span>
                  </button>

                  {/* Downloader */}
                  <div className="flex-1 min-w-[140px]">
                    {isDownloaded ? (
                      <div className="h-full flex items-center justify-center gap-2 bg-accent/10 border border-accent/20 text-sage py-2.5 px-4 rounded-2xl text-xs font-bold">
                        <CheckCircle2 size={16} className="text-accent" />
                        <span>{t.downloaded}</span>
                      </div>
                    ) : downloadingSurah ? (
                      <div className="bg-fg/5 border border-fg/10 p-2.5 rounded-2xl space-y-1.5 h-full flex flex-col justify-center">
                        <div className="flex justify-between items-center text-xs font-bold text-sage">
                          <span>{t.downloading}</span>
                          <span>{downloadProgress}%</span>
                        </div>
                        <div className="h-1 bg-fg/[0.06] rounded-full overflow-hidden border border-fg/5">
                          <div className="h-full bg-gold" style={{ width: `${downloadProgress}%` }} />
                        </div>
                      </div>
                    ) : (
                      <button
                        onClick={handleDownload}
                        className="w-full h-full bg-ink/60 hover:bg-ink border border-line text-sage hover:text-gold py-2.5 px-4 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 transition-all active:scale-95 shadow-inner"
                      >
                        <Download size={14} />
                        <span>{t.downloadSurah}</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Word-by-word reader entry */}
              <button
                onClick={() => setShowWordByWord(true)}
                className="mb-5 mx-auto flex items-center gap-2 bg-gold/10 hover:bg-gold/20 border border-gold/30 text-gold py-2.5 px-5 rounded-2xl text-xs font-bold transition-all active:scale-95"
              >
                <Languages size={15} />
                <span>{lang === 'es' ? 'Palabra por palabra' : lang === 'ar' ? 'كلمة بكلمة' : 'Word by word'}</span>
              </button>

              {/* View options */}
              <div className="flex flex-wrap justify-center items-center gap-2 max-w-sm mx-auto">
                {[
                  { on: autoplay, onClick: () => setAutoplay(!autoplay), label: autoplay ? t.quranAutoplay : t.quranSingleAyah, icon: autoplay ? <Repeat size={14} /> : <Repeat1 size={14} /> },
                  { on: showTransliteration, onClick: () => setShowTransliteration(!showTransliteration), label: q.translit },
                  { on: showTranslation, onClick: () => setShowTranslation(!showTranslation), label: q.translation },
                ].map(({ on, onClick, label, icon }) => (
                  <motion.button key={label} whileTap={{ scale: 0.95 }} onClick={onClick} aria-pressed={on} className={`h-9 px-3.5 rounded-full text-[13px] font-semibold flex items-center gap-1.5 transition-colors ${on ? 'bg-accent text-white' : 'bg-gold/10 text-gold hover:bg-gold/15'}`}>
                    {icon}{label}
                  </motion.button>
                ))}
                <div className="h-9 flex items-center rounded-full bg-gold/10 text-gold" aria-label="Arabic text size">
                  <button
                    onClick={() => updateSetting('quranFontScale', Math.max(0.8, Math.round((fontScale - 0.1) * 10) / 10))}
                    disabled={fontScale <= 0.8}
                    aria-label="Smaller Arabic text"
                    className="w-9 h-9 rounded-full flex items-center justify-center disabled:opacity-30"
                  >
                    <Minus size={14} />
                  </button>
                  <span className="font-arabic text-base w-5 text-center select-none">ع</span>
                  <button
                    onClick={() => updateSetting('quranFontScale', Math.min(1.6, Math.round((fontScale + 0.1) * 10) / 10))}
                    disabled={fontScale >= 1.6}
                    aria-label="Larger Arabic text"
                    className="w-9 h-9 rounded-full flex items-center justify-center disabled:opacity-30"
                  >
                    <Plus size={14} />
                  </button>
                </div>
              </div>
            </div>
            
            {arabic.ayahs.map((ayah, i) => {
              const transAyah = translation?.ayahs[i];
              const audioAyah = audioEdition?.ayahs[i];
              const translitAyah = transliteration?.ayahs[i];
              const isPlaying = playingAyah === ayah.numberInSurah;

              return (
                <motion.div
                  key={ayah.number}
                  id={`ayah-card-${ayah.numberInSurah}`}
                  data-ayah={ayah.numberInSurah}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0, scale: isPlaying ? 1.01 : 1 }}
                  transition={{ duration: 0.3, delay: Math.min(i, 8) * 0.04 }}
                  className={`p-5 rounded-3xl relative transition-colors duration-300 ${
                    isPlaying
                      ? 'bg-gold/[0.06] ring-2 ring-gold/40 shadow-[0_12px_28px_-14px_rgba(127,37,132,0.45)]'
                      : 'bg-surface shadow-[0_8px_24px_-14px_rgba(35,21,42,0.15)]'
                  }`}
                >
                   <div className="flex justify-between items-start mb-4">
                     <span className="w-8 h-8 rounded-full bg-ink border border-line flex items-center justify-center text-gold text-xs font-bold">
                       {ayah.numberInSurah}
                     </span>
                     
                     <div className="flex items-center gap-2">
                       <button
                         onClick={() => toggleBookmark(arabic.number, ayah.numberInSurah, arabic.englishName)}
                         aria-pressed={isBookmarked(arabic.number, ayah.numberInSurah)}
                         className={`p-2.5 rounded-full bg-ink transition-all active:scale-90 ${isBookmarked(arabic.number, ayah.numberInSurah) ? 'text-gold' : 'text-sage hover:text-gold'}`}
                         title={q.bookmarks}
                       >
                         {isBookmarked(arabic.number, ayah.numberInSurah) ? <BookmarkCheck size={15} /> : <Bookmark size={15} />}
                       </button>
                       <button
                         onClick={() => setTafsirFor({ surah: arabic.number, ayah: ayah.numberInSurah, name: arabic.englishName })}
                         className="p-2.5 rounded-full bg-ink text-sage hover:text-gold transition-all active:scale-90"
                         title={q.tafsir}
                         aria-label={`${q.tafsir} ${arabic.number}:${ayah.numberInSurah}`}
                       >
                         <ScrollText size={15} />
                       </button>
                       <button
                         onClick={() => shareAyahCard({
                           arabic: ayah.text,
                           transliteration: translitAyah?.text,
                           translation: transAyah?.text || '',
                           reference: `${arabic.englishName} ${arabic.number}:${ayah.numberInSurah}`,
                         }, lang)}
                         className="p-2.5 rounded-full bg-ink text-sage hover:text-gold transition-all active:scale-90"
                         title="Share"
                       >
                         <Share2 size={15} />
                       </button>
                       {audioAyah?.audio && (
                         <button
                           onClick={() => playAudio(ayah.numberInSurah, audioAyah.audio)}
                           className={`p-2.5 rounded-full transition-all active:scale-90 ${isPlaying ? 'bg-gold text-ink shadow-lg shadow-gold/25' : 'bg-ink text-sage hover:text-gold'}`}
                         >
                           {isPlaying ? <Pause size={16} /> : <Play size={16} />}
                         </button>
                       )}
                     </div>
                   </div>
                   
                   {(i === 0 || arabic.ayahs[i - 1].juz !== ayah.juz || ayah.sajda) && (
                     <div className="flex flex-wrap gap-1.5 mb-3">
                       {(i === 0 || arabic.ayahs[i - 1].juz !== ayah.juz) && (
                         <span className="text-xs font-bold text-gold bg-gold/10 border border-gold/25 px-2 py-0.5 rounded-full">
                           {q.juz} {ayah.juz} · p. {ayah.page}
                         </span>
                       )}
                       {!!ayah.sajda && (
                         <span className="text-xs font-bold text-accent bg-accent/15 border border-accent/30 px-2 py-0.5 rounded-full">۩ {q.sajda}</span>
                       )}
                     </div>
                   )}
                   <p className="font-arabic text-fg text-right leading-loose mb-6 font-medium selection:bg-gold/30" style={{ fontSize: `${1.5 * fontScale}rem` }} dir="rtl">
                     {ayah.text}
                   </p>
                   
                   {(showTransliteration || showTranslation) && (
                     <div className="border-t border-fg/5 pt-4 space-y-3">
                       {showTransliteration && translitAyah && (
                         <p className="text-sm text-gold/90 italic font-medium leading-relaxed">
                           {translitAyah.text}
                         </p>
                       )}
                       {showTranslation && transAyah && (
                         <p className="text-sm text-sage leading-relaxed opacity-95">
                           {transAyah.text}
                         </p>
                       )}
                     </div>
                   )}
                </motion.div>
              );
            })}
          </div>
        )}

        {showWordByWord && selectedSurah && (
          <Suspense fallback={null}>
            <WordByWordScreen
              surah={selectedSurah}
              surahName={arabic?.englishName}
              onClose={() => setShowWordByWord(false)}
            />
          </Suspense>
        )}

        <Suspense fallback={null}>
          <AnimatePresence>
            {tafsirFor && (
              <TafsirSheet
                key="tafsir"
                surah={tafsirFor.surah}
                ayah={tafsirFor.ayah}
                surahName={tafsirFor.name}
                lang={lang}
                onClose={() => setTafsirFor(null)}
              />
            )}
          </AnimatePresence>
        </Suspense>
      </motion.div>
    );
  }

  return (
    <>
    <motion.div
      initial={{ opacity: 0, x: -16 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
      className="flex flex-col min-h-full font-sans bg-transparent items-stretch px-6 pt-12 pb-8 text-fg"
    >
      <div className="mb-5">
        <h1 className="text-2xl font-bold text-fg tracking-tight mb-1">{t.quranTitle}</h1>
        <p className="text-xs text-sage opacity-85 font-semibold">{t.quranSurahs}</p>
      </div>

      {/* Search */}
      <div className="relative mb-5">
        <Search size={16} className="absolute z-10 left-4 top-1/2 -translate-y-1/2 text-sage/50 pointer-events-none" />
        <input
          type="search"
          value={query}
          onChange={e => setQuery(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && refMatch) openSurah(parseInt(refMatch[1]), parseInt(refMatch[2]));
            else if (e.key === 'Enter' && filteredSurahs.length === 1) openSurah(filteredSurahs[0].number);
          }}
          placeholder={q.search}
          aria-label={q.search}
          className="w-full bg-fg/[0.05] rounded-2xl py-3.5 pl-11 pr-10 text-sm text-fg placeholder:text-sage/40 focus:outline-none focus:border-gold/50 [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <button onClick={() => setQuery('')} aria-label="Clear" className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-sage/60 hover:text-fg">
            <X size={15} />
          </button>
        )}
      </div>

      {refMatch && surahs.some(x => x.number === parseInt(refMatch[1])) && (
        <button
          onClick={() => openSurah(parseInt(refMatch[1]), parseInt(refMatch[2]))}
          className="mb-4 w-full flex items-center justify-between bg-gold/10 border border-gold/30 rounded-2xl px-4 py-3 text-left"
        >
          <span className="text-sm font-semibold text-gold">
            {q.jump} {surahs.find(x => x.number === parseInt(refMatch[1]))?.englishName} · {q.ayah} {refMatch[2]}
          </span>
          <ChevronRight size={16} className="text-gold rtl:rotate-180" />
        </button>
      )}

      {/* Continue reading */}
      {!query && lastRead && (
        <button
          onClick={() => openSurah(lastRead.surah, lastRead.ayah)}
          className="mb-4 w-full relative overflow-hidden rounded-3xl bg-gradient-to-br from-accent-bright via-accent to-accent-deep text-white p-5 text-left shadow-[0_12px_28px_-12px_rgba(127,37,132,0.55)] group"
        >
          <div className="relative flex items-center gap-4">
            <span className="w-12 h-12 shrink-0 rounded-2xl bg-white/15 flex items-center justify-center text-white">
              <BookOpenText size={22} />
            </span>
            <span className="flex-1 min-w-0">
              <span className="block text-xs font-semibold text-white/80">{q.cont}</span>
              <span className="block text-lg font-bold text-white truncate mt-0.5">{lastRead.name}</span>
              <span className="block text-xs text-white/75">{q.ayah} {lastRead.ayah}</span>
            </span>
            <ChevronRight size={20} className="text-white/70 group-hover:translate-x-1 transition-transform rtl:rotate-180" />
          </div>
        </button>
      )}

      {/* Bookmarks */}
      {!query && bookmarks.length > 0 && (
        <div className="mb-5">
          <p className="text-[11px] font-bold text-fg/60 mb-2 px-1">{q.bookmarks}</p>
          <div className="flex gap-2 overflow-x-auto scrollbar-hide -mx-6 px-6 pb-1">
            {bookmarks.map(b => (
              <button
                key={`${b.surah}:${b.ayah}`}
                onClick={() => openSurah(b.surah, b.ayah)}
                className="shrink-0 flex items-center gap-2 bg-ink/70 backdrop-blur-xl border border-fg/10 rounded-2xl pl-3 pr-4 py-2.5 hover:border-gold/40 transition-colors"
              >
                <BookmarkCheck size={14} className="text-gold" />
                <span className="text-xs font-semibold text-fg whitespace-nowrap">{b.name}</span>
                <span className="text-[11px] text-sage/70 tabular-nums">{b.surah}:{b.ayah}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Verse of the day */}
      {verseOfDay && !query && (
        <div className="mb-6 bg-surface rounded-3xl p-5 shadow-[0_8px_24px_-12px_rgba(35,21,42,0.15)] relative overflow-hidden">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-gold flex items-center gap-1.5">
              <BookOpenText size={14} />
              {lang === 'es' ? 'Versículo del día' : lang === 'ar' ? 'آية اليوم' : lang === 'fr' ? 'Verset du jour' : lang === 'pt' ? 'Versículo do dia' : lang === 'tr' ? 'Günün ayeti' : lang === 'de' ? 'Vers des Tages' : 'Verse of the day'}
            </span>
            <button
              onClick={() => shareAyahCard({ arabic: verseOfDay.arabic, transliteration: verseOfDay.transliteration, translation: verseOfDay.translation, reference: verseOfDay.reference }, lang)}
              className="p-2 rounded-full bg-fg/5 text-sage hover:text-gold transition-colors"
              title="Share"
            >
              <Share2 size={14} />
            </button>
          </div>
          <p className="text-xl font-arabic text-fg text-right leading-loose mb-3" dir="rtl">{verseOfDay.arabic}</p>
          {verseOfDay.translation && (
            <p className="text-xs text-sage/90 leading-relaxed">{verseOfDay.translation}</p>
          )}
          <p className="text-[11px] font-bold text-gold/60 mt-2">{verseOfDay.reference}</p>
        </div>
      )}

      {!query && (
        <div className="grid grid-cols-2 bg-ink/70 backdrop-blur-xl border border-fg/10 p-1 rounded-2xl mb-4" role="tablist">
          {(['surah', 'juz'] as const).map(m => (
            <button
              key={m}
              role="tab"
              aria-selected={listMode === m}
              onClick={() => setListMode(m)}
              className={`py-2.5 rounded-xl text-xs font-bold transition-colors ${listMode === m ? 'bg-accent text-white' : 'text-sage/70 hover:text-fg'}`}
            >
              {m === 'surah' ? q.surahs : q.juz}
            </button>
          ))}
        </div>
      )}

      {!query && listMode === 'juz' && surahs.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 pb-8">
          {JUZ_STARTS.map(([sn, an], i) => {
            const meta = surahs.find(x => x.number === sn);
            return (
              <button
                key={i}
                onClick={() => openSurah(sn, an)}
                className="w-full bg-fg/[0.04] hover:bg-fg/[0.07] p-4 rounded-2xl flex items-center gap-4 text-left hover:border-accent/50 transition-colors"
              >
                <span className="w-10 h-10 shrink-0 rounded-full bg-ink border border-line flex items-center justify-center text-gold font-bold text-xs">{i + 1}</span>
                <span className="flex-1 min-w-0">
                  <span className="block font-bold text-fg text-sm">{q.juz} {i + 1}</span>
                  <span className="block text-[11px] text-sage/75 mt-0.5 truncate">{meta?.englishName} · {sn}:{an}</span>
                </span>
                <span className="font-arabic text-gold text-base">{meta?.name}</span>
              </button>
            );
          })}
        </div>
      ) : loadingList ? (
        <div className="flex-1 flex flex-col items-center justify-center py-40">
          <Loader2 className="animate-spin text-gold mb-4" size={32} />
        </div>
      ) : filteredSurahs.length === 0 && wantsTextSearch ? null : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 pb-8">
          {filteredSurahs.length === 0 && (
            <p className="col-span-full text-center text-sm text-sage/60 py-10">{q.none}</p>
          )}
          {filteredSurahs.map((surah, idx) => (
            <motion.button
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(0.2, idx * 0.005) }}
              key={surah.number}
              onClick={() => openSurah(surah.number)}
              className="w-full bg-fg/[0.04] hover:bg-fg/[0.07] p-4 rounded-2xl shadow-sm flex items-center justify-between text-left hover:border-accent/50 transition-all duration-300"
            >
               <div className="flex items-center gap-4">
                 <div className="w-10 h-10 rounded-full bg-ink border border-line flex items-center justify-center">
                   <span className="text-gold font-bold text-xs">{surah.number}</span>
                 </div>
                 <div>
                   <h3 className="font-bold text-fg text-sm">{surah.englishName}</h3>
                   <span className="text-xs text-sage block mt-0.5 opacity-80 font-medium">
                      {surah.englishNameTranslation}
                   </span>
                 </div>
               </div>
               
               <div className="text-right">
                 <h3 className="font-arabic text-gold text-lg">{surah.name}</h3>
                 <span className="text-xs text-sage opacity-80 font-medium">
                   {surah.revelationType === 'Medinan' ? q.medinan : q.meccan} · {surah.numberOfAyahs}
                 </span>
               </div>
            </motion.button>
          ))}
        </div>
      )}

      {wantsTextSearch && (
        <section className="pb-8" aria-live="polite">
          <div className="flex items-center justify-between mb-2 px-1">
            <p className="text-[11px] font-bold text-fg/60">{q.inText}</p>
            {textSearch.loading ? (
              <Loader2 size={14} className="animate-spin text-gold" />
            ) : textSearch.count > textSearch.matches.length ? (
              <p className="text-[11px] text-sage tabular-nums">
                {q.showing.replace('{n}', String(textSearch.matches.length)).replace('{total}', String(textSearch.count))}
              </p>
            ) : null}
          </div>
          {!textSearch.loading && textSearch.q === textQuery && textSearch.matches.length === 0 && filteredSurahs.length === 0 && (
            <p className="text-center text-sm text-sage/60 py-10">{q.none}</p>
          )}
          <div className={`space-y-2 transition-opacity ${textSearch.loading ? 'opacity-50' : ''}`}>
            {textSearch.matches.map(m => (
              <button
                key={`${m.surah}:${m.ayah}`}
                onClick={() => openSurah(m.surah, m.ayah)}
                className="w-full text-left bg-fg/[0.04] hover:bg-fg/[0.07] rounded-2xl p-4 transition-colors"
              >
                <span className="block text-[12px] font-semibold text-gold mb-1">
                  {surahs.find(x => x.number === m.surah)?.englishName || m.surah} · {m.surah}:{m.ayah}
                </span>
                <span
                  className={`block text-fg/85 leading-relaxed line-clamp-3 ${lang === 'ar' ? 'font-arabic text-lg text-right' : 'text-[13px]'}`}
                  dir={lang === 'ar' ? 'rtl' : undefined}
                >
                  <Highlight text={m.text} term={textSearch.q} />
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </motion.div>
    </>
  );
}

function Highlight({ text, term }: { text: string; term: string }) {
  // Accent-insensitive: compare on a folded copy, slice the original at the same offsets.
  const fold = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const plain = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const at = plain.toLowerCase().indexOf(fold(term));
  if (at < 0 || plain.length !== text.normalize('NFC').length) return <>{text}</>;
  const nfc = text.normalize('NFC');
  return (
    <>
      {nfc.slice(0, at)}
      <mark className="bg-gold/15 text-gold rounded px-0.5">{nfc.slice(at, at + term.length)}</mark>
      {nfc.slice(at + term.length)}
    </>
  );
}
