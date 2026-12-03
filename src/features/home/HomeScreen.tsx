import React, { useEffect, useMemo, useState, Suspense, lazy } from 'react';
import { usePrayerData } from '../prayer/PrayerContext';
import { useSettings } from '../settings/useSettings';
import { translations } from '../../shared/translations';
import { CalendarDays, MapPin, Navigation, Loader2, X, Calendar, Bell, BellOff, Flame, Heart, Check, ChevronRight, ChevronLeft, Sun, SunDim, Sunrise, Sunset, LampCeiling, Lamp, Hourglass, BookOpenText, type LucideIcon } from 'lucide-react';
import { cleanTime, formatPrayerTime, hijriMonthName, toMinutes } from '../prayer/prayerTime';
import type { PrayerData, PrayerTimes } from '../../shared/types';
import { motion, AnimatePresence } from 'motion/react';
import { getIslamicDayInfo, getSeasonalWallpaper } from '../prayer/islamicDays';
import type { Dua } from '../../shared/types';
import { MosqueSilhouette } from '../../shared/MosqueSilhouette';
import { useNearbyMosques, directionsUrl } from '../prayer/nearbyMosques';
import { useSalahTracker, OBLIGATORY_PRAYERS, localDateKey } from '../prayer/SalahTrackerContext';

// Overlays stay out of the initial bundle; they are fetched in idle time after
// the first paint so they open instantly and are cached for offline use.
const overlayImports = {
  tracker: () => import('../prayer/PrayerTrackerScreen').then(m => ({ default: m.PrayerTrackerScreen })),
  monthly: () => import('../prayer/MonthlyTimetableScreen').then(m => ({ default: m.MonthlyTimetableScreen })),
};
const PrayerTrackerScreen = lazy(overlayImports.tracker);
const MonthlyTimetableScreen = lazy(overlayImports.monthly);
import { isAccountable } from '../settings/SettingsContext';

const PRAYER_NAMES: Record<string, Record<string, string>> = {
  en: { Imsak: 'Imsak', Fajr: 'Fajr', Sunrise: 'Sunrise', Dhuhr: 'Dhuhr', Asr: 'Asr', Sunset: 'Sunset', Maghrib: 'Maghrib', Isha: 'Isha' },
  es: { Imsak: 'Imsak', Fajr: 'Fajr', Sunrise: 'Amanecer', Dhuhr: 'Dhuhr', Asr: 'Asr', Sunset: 'Puesta del Sol', Maghrib: 'Maghrib', Isha: 'Isha' },
  ar: { Imsak: 'الإمساك', Fajr: 'الفجر', Sunrise: 'الشروق', Dhuhr: 'الظهر', Asr: 'العصر', Sunset: 'غروب الشمس', Maghrib: 'المغرب', Isha: 'العشاء' },
  fr: { Imsak: 'Imsak', Fajr: 'Fajr', Sunrise: 'Lever du Soleil', Dhuhr: 'Dhuhr', Asr: 'Asr', Sunset: 'Coucher du Soleil', Maghrib: 'Maghrib', Isha: 'Isha' },
  de: { Imsak: 'Imsak', Fajr: 'Fajr', Sunrise: 'Sonnenaufgang', Dhuhr: 'Dhuhr', Asr: 'Asr', Sunset: 'Sonnenuntergang', Maghrib: 'Maghrib', Isha: 'Isha' },
  tr: { Imsak: 'İmsak', Fajr: 'Fajr', Sunrise: 'Güneş', Dhuhr: 'Öğle', Asr: 'İkindi', Sunset: 'Akşam (Gün Batımı)', Maghrib: 'Akşam', Isha: 'Yatsı' },
  pt: { Imsak: 'Imsak', Fajr: 'Fajr', Sunrise: 'Amanhecer', Dhuhr: 'Dhuhr', Asr: 'Asr', Sunset: 'Pôr do Sol', Maghrib: 'Maghrib', Isha: 'Isha' },
};

// On Friday the Dhuhr slot is the Jumu'ah prayer (two rak'at with the khutbah).
const JUMUAH: Record<string, string> = { ar: 'الجمعة', tr: 'Cuma' };
const prayerLabel = (name: string, lang: string, day: Date) =>
  name === 'Dhuhr' && day.getDay() === 5 ? JUMUAH[lang] || 'Jumu‘ah' : PRAYER_NAMES[lang]?.[name] || name;

// Obligatory (fard) rak'at.
const RAKAT_MAP: Record<string, number> = {
  Fajr: 2,
  Dhuhr: 4,
  Asr: 4,
  Maghrib: 3,
  Isha: 4,
};
const RAKAT_WORD: Record<string, string> = { es: 'rakats', en: "rak'at", fr: "rak'at", de: "Rak'at", tr: 'rekât', pt: 'rakats' };
// Arabic counts: two is the dual form, three to ten take the plural.
const rakatLabel = (n: number, lang: string) =>
  lang === 'ar' ? (n === 2 ? 'ركعتان' : `${n} ركعات`) : `${n} ${RAKAT_WORD[lang] || RAKAT_WORD.en}`;

const LAST_THIRD: Record<string, string> = {
  es: 'último tercio', en: 'last third', ar: 'الثلث الأخير', fr: 'dernier tiers', de: 'letztes Drittel', tr: 'son üçte bir', pt: 'último terço',
};

const TRACKER_T: Record<string, { title: string; streak: string; kidStreak: string }> = {
  en: { title: 'My prayers today', streak: 'day streak', kidStreak: 'days prayed' },
  es: { title: 'Mis rezos de hoy', streak: 'días seguidos', kidStreak: 'días rezados' },
  ar: { title: 'صلواتي اليوم', streak: 'أيام متتالية', kidStreak: 'أيام صليت' },
  fr: { title: "Mes prières d'aujourd'hui", streak: 'jours de suite', kidStreak: 'jours priés' },
  de: { title: 'Meine Gebete heute', streak: 'Tage-Serie', kidStreak: 'Tage gebetet' },
  tr: { title: 'Bugünkü namazlarım', streak: 'gün seri', kidStreak: 'gün kılındı' },
  pt: { title: 'Minhas orações de hoje', streak: 'dias seguidos', kidStreak: 'dias orados' },
};

function formatCountdown(totalSeconds: number) {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  if (h > 0) return `${h}h ${m.toString().padStart(2, '0')}m`;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

const FASTING_ALERT_TRANSLATIONS: Record<string, Record<string, string>> = {
  en: {
    updateTitle: 'Fasting Alert Available',
    actionActive: 'Reminders Active ✓',
    actionEnable: 'Enable 07:30 AM Alert',
    dismiss: 'Dismiss',
    tomorrowFast: 'Tomorrow is recommended to fast',
  },
  es: {
    updateTitle: 'Alerta de Ayuno Disponible',
    actionActive: 'Alertas Activas ✓',
    actionEnable: 'Activar Alerta 07:30 AM',
    dismiss: 'Descartar',
    tomorrowFast: 'Se recomienda ayunar mañana',
  },
  ar: {
    updateTitle: 'تنبيه صيام الغد متوفر',
    actionActive: 'التنبيهات مفعلة ✓',
    actionEnable: 'تفعيل تنبيه 07:30 ص',
    dismiss: 'تجاهل',
    tomorrowFast: 'يُستحب صيام يوم غدٍ',
  },
  fr: {
    updateTitle: 'Alerte de Jeûne Disponible',
    actionActive: 'Rappels Actifs ✓',
    actionEnable: 'Activer l’alerte 07h30',
    dismiss: 'Ignorer',
    tomorrowFast: 'Il est recommandé de jeûner demain',
  },
  de: {
    updateTitle: 'Fasten-Empfehlung verfügbar',
    actionActive: 'Erinnerungen Aktiv ✓',
    actionEnable: '07:30 Uhr Alarm aktivieren',
    dismiss: 'Verwerfen',
    tomorrowFast: 'Morgen wird Fasten empfohlen',
  },
  tr: {
    updateTitle: 'Oruç Uyarısı Mevcut',
    actionActive: 'Hatırlatıcılar Aktif ✓',
    actionEnable: '07:30 Uyarısını Aç',
    dismiss: 'Kapat',
    tomorrowFast: 'Yarın oruç tutulması tavsiye edilir',
  },
  pt: {
    updateTitle: 'Alerta de Jejum Disponível',
    actionActive: 'Alertas Ativas ✓',
    actionEnable: 'Ativar Alerta 07:30 AM',
    dismiss: 'Descartar',
    tomorrowFast: 'Recomenda-se jejuar amanhã',
  }
};
const KAHF: Record<string, [string, string, string, string]> = {
  es: ['Viernes · Sura Al-Kahf', 'Quien la lee el viernes tendrá una luz que le ilumina hasta el viernes siguiente.', 'Leer', 'Ya la leí'],
  en: ['Friday · Surat Al-Kahf', 'Whoever reads it on Friday is given a light that lasts until the next Friday.', 'Read', 'Done'],
  ar: ['الجمعة · سورة الكهف', 'من قرأها يوم الجمعة أضاء له من النور ما بين الجمعتين.', 'اقرأ', 'قرأتها'],
};

export function HomeScreen({ onOpenSettings, onOpenSurah }: { onOpenSettings?: () => void; onOpenSurah?: (surah: number) => void } = {}) {
  const { prayerData, loading, error, resolvedCityName, loadDay } = usePrayerData();
  const { settings, updateSetting } = useSettings();
  const [now, setNow] = useState(new Date());
  const [dismissedDay, setDismissedDay] = useState<string | null>(null);

  // Navigation modal states
  const [showTracker, setShowTracker] = useState(false);
  const [showMonthly, setShowMonthly] = useState(false);

  // Prayer tracker
  const { today: trackerToday, todayKey, setStatus, streak } = useSalahTracker();
  const { mosques, loading: mosquesLoading } = useNearbyMosques(prayerData?.meta?.latitude ?? null, prayerData?.meta?.longitude ?? null, settings.language || 'es');
  const accountable = isAccountable(settings.age);

  // Tomorrow Fasting Banner State
  const [dismissedTomorrowFast, setDismissedTomorrowFast] = useState<string | null>(() =>
    localStorage.getItem('app_dismissed_tomorrow_fast')
  );

  const lang = settings.language || 'es';
  const t = translations[lang] || translations.es;

  useEffect(() => {
    const warm = () => Object.values(overlayImports).forEach(load => load());
    if ('requestIdleCallback' in window) window.requestIdleCallback(warm);
    else setTimeout(warm, 1500);
  }, []);

  useEffect(() => {
    const intervalId = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(intervalId);
  }, []);

  // Hijri date details
  const hijriDay = prayerData ? parseInt(prayerData.date.hijri.day) : 0;
  const hijriMonthNum = prayerData?.date.hijri.month.number ?? 0;
  const hijriYear = prayerData?.date.hijri.year ?? '';

  // Tomorrow Fasting Calculations
  const checkTomorrowFasting = () => {
    if (!prayerData) return null;
    
    const tomorrowDate = new Date(now);
    tomorrowDate.setDate(tomorrowDate.getDate() + 1);
    const tomorrowDayOfWeek = tomorrowDate.getDay();

    // Derive tomorrow's Hijri from the API's Hijri (single source of truth),
    // rolling over the month/year. Avoids drift vs the displayed date & banner.
    let d = hijriDay + 1;
    let m = hijriMonthNum;
    let y = typeof hijriYear === 'string' ? parseInt(hijriYear) : (hijriYear as number);
    if (d > 30) { d = 1; m += 1; if (m > 12) { m = 1; y += 1; } }
    const tomorrowHijri = { day: d, month: m, year: y };
    const dow = tomorrowDayOfWeek;
    
    if (m === 9) return null; // Ramadan (obligatory, not voluntary)
    
    // Day of Arafah (9th of Dhul-Hijjah)
    if (m === 12 && d === 9) {
      return {
        type: 'arafah',
        name: lang === 'es' ? 'Día de Arafah' : 'Day of Arafah',
        desc: lang === 'es' ? 'Mañana es el bendito Día de Arafah. El ayuno en este día expía los pecados del año anterior y del próximo.' : 'Tomorrow is the blessed Day of Arafah. Fasting on this day expiates the sins of the past and coming year.',
        dateKey: `${d}-${m}-${tomorrowHijri.year}`
      };
    }
    // Ashura & Tasua (9th & 10th of Muharram)
    if (m === 1 && d === 9) {
      return {
        type: 'tasua',
        name: lang === 'es' ? 'Día de Tasu\'a' : 'Day of Tasu\'a',
        desc: lang === 'es' ? 'Mañana es el Día de Tasu\'a. Se recomienda ayunar este día junto con el de Ashura.' : 'Tomorrow is the Day of Tasu\'a. It is recommended to fast this day along with Ashura.',
        dateKey: `${d}-${m}-${tomorrowHijri.year}`
      };
    }
    if (m === 1 && d === 10) {
      return {
        type: 'ashura',
        name: lang === 'es' ? 'Día de Ashura' : 'Day of Ashura',
        desc: lang === 'es' ? 'Mañana es el Día de Ashura. El ayuno en este día expía los pecados del año pasado.' : 'Tomorrow is the Day of Ashura. Fasting on this day expiates the sins of the past year.',
        dateKey: `${d}-${m}-${tomorrowHijri.year}`
      };
    }
    // Ayyam al-Bidh (White Days - 13, 14, 15 except 13th of Dhul-Hijjah)
    if ((d === 13 || d === 14 || d === 15) && !(m === 12 && d === 13)) {
      return {
        type: 'white_day',
        name: lang === 'es' ? `Día Blanco (${d})` : `White Day (${d})`,
        desc: lang === 'es' ? `Mañana es un Día Blanco (${d} del mes lunar ${m}). Es muy recomendado ayunar en estos días.` : `Tomorrow is a White Day (${d} of lunar month ${m}). It is highly recommended to fast on these days.`,
        dateKey: `${d}-${m}-${tomorrowHijri.year}`
      };
    }
    // Mondays and Thursdays
    if (dow === 1) { // Monday
      return {
        type: 'monday',
        name: lang === 'es' ? 'Lunes (Ayuno de Sunnah)' : 'Monday (Sunnah Fast)',
        desc: lang === 'es' ? 'Mañana es lunes. El Profeta ﷺ solía ayunar los lunes ya que las acciones se exponen ante Allah.' : 'Tomorrow is Monday. The Prophet ﷺ used to fast on Mondays as deeds are presented to Allah.',
        dateKey: `${d}-${m}-${tomorrowHijri.year}`
      };
    }
    if (dow === 4) { // Thursday
      return {
        type: 'thursday',
        name: lang === 'es' ? 'Jueves (Ayuno de Sunnah)' : 'Thursday (Sunnah Fast)',
        desc: lang === 'es' ? 'Mañana es jueves. El Profeta ﷺ solía ayunar los jueves ya que las acciones se exponen ante Allah.' : 'Tomorrow is Thursday. The Prophet ﷺ used to fast on Thursdays as deeds are presented to Allah.',
        dateKey: `${d}-${m}-${tomorrowHijri.year}`
      };
    }
    return null;
  };

  const tomorrowFast = checkTomorrowFasting();
  const showTomorrowFastBanner = settings.fastingReminders && tomorrowFast && dismissedTomorrowFast !== tomorrowFast.dateKey;

  // Day navigation for the schedule (0 = today). Other days come from the
  // monthly cache, or are fetched once and cached.
  const [dayOffset, setDayOffset] = useState(0);
  const [otherDay, setOtherDay] = useState<PrayerData | null>(null);
  const [dayLoading, setDayLoading] = useState(false);
  const [tomorrowData, setTomorrowData] = useState<PrayerData | null>(null);
  const todayStamp = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;

  useEffect(() => {
    if (dayOffset === 0) { setOtherDay(null); return; }
    let cancelled = false;
    const d = new Date(); d.setDate(d.getDate() + dayOffset);
    setOtherDay(null);
    setDayLoading(true);
    loadDay(d).then(r => { if (!cancelled) { setOtherDay(r); setDayLoading(false); } });
    return () => { cancelled = true; };
  }, [dayOffset, loadDay, prayerData]);

  // Tomorrow's real Fajr for the after-Isha countdown (not today's Fajr).
  useEffect(() => {
    let cancelled = false;
    const d = new Date(); d.setDate(d.getDate() + 1);
    loadDay(d).then(r => { if (!cancelled) setTomorrowData(r); });
    return () => { cancelled = true; };
  }, [loadDay, todayStamp]);

  // Real prayer times: Settings "offsets" only shift the notification, not the time shown.
  const buildList = (data: PrayerData | null) => {
    const list: { name: string; time: string }[] = [];
    if (!data) return list;
    const ramadan = data.date.hijri.month.number === 9;
    const push = (name: keyof PrayerTimes) => list.push({ name, time: cleanTime(data.timings[name]) });
    if (ramadan) push('Imsak');
    push('Fajr');
    if (settings.showSunrise) push('Sunrise');
    push('Dhuhr');
    push('Asr');
    if (ramadan) push('Sunset');
    push('Maghrib');
    push('Isha');
    return list;
  };

  const prayers = buildList(prayerData);
  const viewData = dayOffset === 0 ? prayerData : otherDay;
  const viewPrayers = dayOffset === 0 ? prayers : buildList(otherDay);

  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const isMain = (n: string) => n !== 'Sunrise' && n !== 'Sunset' && n !== 'Imsak';
  const mainPrayers = prayers.filter(p => isMain(p.name));

  const upcomingToday = mainPrayers.find(p => toMinutes(p.time) > nowMinutes) ?? null;
  const tomorrowFajr = tomorrowData ? cleanTime(tomorrowData.timings.Fajr) : prayers.find(p => p.name === 'Fajr')?.time;
  const nextPrayer = upcomingToday ?? (tomorrowFajr ? { name: 'Fajr', time: tomorrowFajr } : null);
  const nextIsTomorrow = !upcomingToday && !!nextPrayer;

  const countdownSeconds = nextPrayer
    ? (() => {
        const diff = (toMinutes(nextPrayer.time) - nowMinutes) * 60 - now.getSeconds();
        return diff < 0 ? diff + 24 * 3600 : diff;
      })()
    : 0;

  const fmt = (hhmm: string) => formatPrayerTime(hhmm, settings.use24h);
  const locale = lang === 'ar' ? 'ar-SA' : lang;
  const dayLabel = (() => {
    if (Math.abs(dayOffset) <= 1) {
      try {
        const r = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(dayOffset, 'day');
        return r.charAt(0).toUpperCase() + r.slice(1);
      } catch {}
    }
    const d = new Date(); d.setDate(d.getDate() + dayOffset);
    return d.toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' });
  })();

  const islamicDayInfo = prayerData ? getIslamicDayInfo(hijriDay, hijriMonthNum) : { today: null, upcoming: null };

  // Live countdown to the next prayer in the tab/PWA title — a lightweight
  // "always-visible" widget without needing native OS widgets.
  useEffect(() => {
    if (!nextPrayer) return;
    const name = prayerLabel(nextPrayer.name, lang, new Date());
    document.title = `${formatCountdown(Math.max(0, countdownSeconds))} · ${name} — Al Nour`;
    return () => { document.title = 'Al Nour'; };
  }, [nextPrayer?.name, countdownSeconds, lang]);

  // ── Ramadan iftar / suhoor countdown (only during Ramadan, month 9) ──
  const ramadanCountdown = (() => {
    if (!prayerData || hijriMonthNum !== 9) return null;
    const fajrM = toMinutes(prayerData.timings.Fajr);
    const maghribM = toMinutes(prayerData.timings.Maghrib);
    const secsTo = (targetMin: number) => {
      let diff = (targetMin - nowMinutes) * 60 - now.getSeconds();
      if (diff < 0) diff += 24 * 3600;
      return diff;
    };
    if (nowMinutes >= fajrM && nowMinutes < maghribM) {
      // Fasting → countdown to iftar (Maghrib)
      return { mode: 'iftar' as const, seconds: secsTo(maghribM) };
    }
    // Not fasting hours → countdown to suhoor end (Fajr)
    return { mode: 'suhoor' as const, seconds: secsTo(fajrM) };
  })();

  // Surat al-Kahf on Friday — the Islamic Friday runs from Thursday's Maghrib to Friday's.
  const kahf = (() => {
    if (!prayerData) return null;
    const dow = now.getDay();
    const maghrib = toMinutes(prayerData.timings.Maghrib);
    if (!((dow === 4 && nowMinutes >= maghrib) || (dow === 5 && nowMinutes < maghrib))) return null;
    const friday = new Date(now);
    if (dow === 4) friday.setDate(friday.getDate() + 1);
    return `kahf_read_${localDateKey(friday)}`;
  })();
  const [kahfDone, setKahfDone] = useState<string | null>(null);
  const kahfRead = !!kahf && (kahfDone === kahf || localStorage.getItem(kahf) === '1');
  const markKahfRead = () => {
    if (!kahf) return;
    try { localStorage.setItem(kahf, '1'); } catch {}
    setKahfDone(kahf);
  };

  // Dua of the Day — rotates by calendar day, recomputes once per day
  const todayDateStr = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
  // The duas and their translations are ~100 KB, so they load after first paint.
  const [dailyDua, setDailyDua] = useState<Dua | null>(null);
  useEffect(() => {
    let alive = true;
    Promise.all([import('../dhikr/duas'), import('../dhikr/localize')]).then(([{ dailyDuas }, { localizeDua }]) => {
      if (!alive) return;
      const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000);
      setDailyDua(localizeDua(dailyDuas[dayOfYear % dailyDuas.length], lang));
    });
    return () => { alive = false; };
  }, [todayDateStr, lang]);

  // Islamic dates countdown based on current hijri
  const islamicCountdowns = useMemo(() => {
    if (!prayerData) return [];
    const events: { label: string; labelAr: string; labelEs: string; month: number; day: number }[] = [
      { label: 'Ramadan', labelAr: 'رمضان', labelEs: 'Ramadán', month: 9, day: 1 },
      { label: 'Eid al-Fitr', labelAr: 'عيد الفطر', labelEs: 'Eid al-Fitr', month: 10, day: 1 },
      { label: 'Eid al-Adha', labelAr: 'عيد الأضحى', labelEs: 'Eid al-Adha', month: 12, day: 10 },
      { label: 'Laylatul Qadr', labelAr: 'ليلة القدر', labelEs: 'Laylatul Qadr', month: 9, day: 27 },
    ];
    const curM = hijriMonthNum;
    const curD = parseInt(prayerData.date.hijri.day);
    return events.map(e => {
      let diff = (e.month - curM) * 30 + (e.day - curD);
      if (diff < 0) diff += 355; // rough hijri year length
      return { ...e, daysUntil: Math.round(diff) };
    }).filter(e => e.daysUntil > 0 && e.daysUntil <= 60).sort((a, b) => a.daysUntil - b.daysUntil).slice(0, 2);
  }, [prayerData, hijriMonthNum]);
  const activeDayEvent = islamicDayInfo.today || islamicDayInfo.upcoming;
  const showBanner = settings.fastingReminders && activeDayEvent && dismissedDay !== `${hijriDay}-${hijriMonthNum}`;

  const hh = Math.floor(countdownSeconds / 3600);
  const mm = Math.floor((countdownSeconds % 3600) / 60);
  const ss = countdownSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  const countdownText = hh > 0 ? `${hh} h ${pad(mm)} min` : mm >= 10 ? `${mm} min` : `${mm}:${pad(ss)}`;

  const hijriFull = prayerData ? `${hijriDay} ${hijriMonthName(hijriMonthNum, lang)} ${hijriYear} ${lang === 'ar' ? 'هـ' : 'AH'}` : '';
  const gregorianFull = now.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const clock = fmt(`${pad(now.getHours())}:${pad(now.getMinutes())}`);
  const nextName = nextPrayer ? prayerLabel(nextPrayer.name, lang, now) : '';
  const leftText = lang === 'es' ? `Faltan ${countdownText} para ${nextName}`
    : lang === 'ar' ? `${countdownText} حتى ${nextName}`
    : lang === 'fr' ? `${countdownText} avant ${nextName}`
    : lang === 'de' ? `Noch ${countdownText} bis ${nextName}`
    : lang === 'tr' ? `${nextName} vaktine ${countdownText}`
    : lang === 'pt' ? `Faltam ${countdownText} para ${nextName}`
    : `${countdownText} left until ${nextName}`;
  const seasonal = settings.autoWallpaper && hijriDay ? getSeasonalWallpaper(hijriDay, hijriMonthNum) : null;
  const wallpaper = seasonal || settings.wallpaper;
  const heroImage = HERO_IMAGES[wallpaper];
  const heroStyle: React.CSSProperties | undefined = heroImage
    ? { backgroundImage: `linear-gradient(120deg, rgba(168,57,159,0.92), rgba(86,21,96,0.88)), url("${heroImage}")`, backgroundSize: 'cover', backgroundPosition: 'center' }
    : HERO_GRADIENTS[wallpaper] ? { backgroundImage: HERO_GRADIENTS[wallpaper] } : undefined;
  const scheduleTitle = dayOffset === 0
    ? (lang === 'es' ? 'Horarios de hoy' : lang === 'ar' ? 'مواقيت اليوم' : t.todaysSchedule)
    : dayLabel;

  return (
    <div className="flex flex-col min-h-full font-sans text-fg pb-24">
      <header className="pt-safe px-5 pb-4 text-center">
        <p className="pt-3 text-[17px] font-semibold text-fg">{hijriFull}</p>
        <p className="text-[12px] text-sage mt-0.5">
          {gregorianFull.charAt(0).toUpperCase() + gregorianFull.slice(1)}
        </p>
        <button onClick={onOpenSettings} className="mt-1 inline-flex items-center gap-1 text-[12px] text-sage hover:text-fg max-w-full">
          <MapPin size={11} className="shrink-0" />
          <span className="truncate">{resolvedCityName || (loading ? t.locating : t.defaultLocation)}</span>
        </button>
      </header>

      <div className="px-5">
        {loading ? (
          <div className="flex justify-center py-20"><Loader2 className="animate-spin text-gold" size={28} /></div>
        ) : error ? (
          <div className={`px-4 py-2.5 rounded-2xl text-center text-xs font-semibold mb-4 ${error.includes('Fallback') ? 'bg-amber-500/10 text-amber-700' : 'bg-red-500/10 text-red-700'}`}>
            {error}
          </div>
        ) : null}

        {!loading && prayerData && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
            <div className="space-y-5">
              {/* Greeting card */}
              <section
                className="relative overflow-hidden rounded-3xl p-6 min-h-[170px] text-white bg-gradient-to-br from-accent-bright via-accent to-accent-deep shadow-[0_16px_32px_-14px_rgba(127,37,132,0.6)]"
                style={heroStyle}
              >
                <MosqueSilhouette className="absolute -right-2 bottom-0 w-[66%] text-black/30" />
                <p className="relative text-[15px] text-white/90">{t.greeting}</p>
                <p className="relative mt-5 text-[46px] leading-none font-bold tabular-nums tracking-tight">
                  {clock.time}{clock.suffix && <span className="text-lg font-semibold ml-1">{clock.suffix}</span>}
                </p>
                <p className="relative mt-2 text-[12px] text-white/80">{leftText}</p>
              </section>

                {/* Tomorrow Fasting Alert (Software Update style) */}
                <AnimatePresence>
                  {showTomorrowFastBanner && tomorrowFast && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95, y: -10 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95, y: -10 }}
                      className="bg-surface border border-gold/25 shadow-[0_8px_24px_-12px_rgba(35,21,42,0.15)] rounded-3xl p-5 relative overflow-hidden shadow-lg"
                    >
                      {/* Glowing golden border accent effect */}
                      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-gold via-accent to-gold" />
                      
                      <button
                        onClick={() => {
                          setDismissedTomorrowFast(tomorrowFast.dateKey);
                          localStorage.setItem('app_dismissed_tomorrow_fast', tomorrowFast.dateKey);
                        }}
                        className="absolute top-4 right-4 text-sage opacity-45 hover:opacity-100 transition-opacity cursor-pointer border-none bg-transparent"
                      >
                        <X size={16} />
                      </button>

                      <div className="flex items-start gap-4 pr-6 text-left">
                        {/* Software Update Icon */}
                        <div className="p-3 bg-gold/10 border border-gold/25 text-gold rounded-2xl shrink-0 mt-0.5 animate-pulse">
                          <Bell size={20} />
                        </div>

                        <div className="flex-1 space-y-2">
                          <div>
                            <span className="text-[11px] font-bold bg-gold text-ink px-2.5 py-0.5 rounded-md inline-block">
                              {FASTING_ALERT_TRANSLATIONS[lang]?.updateTitle || FASTING_ALERT_TRANSLATIONS.en.updateTitle}
                            </span>
                            <h3 className="font-bold text-fg text-base leading-snug mt-1.5">
                              {tomorrowFast.name}
                            </h3>
                          </div>

                          <p className="text-xs text-sage/95 leading-relaxed font-light">
                            {tomorrowFast.desc}
                          </p>

                          <div className="flex items-center gap-2 pt-1 flex-wrap">
                            {/* Toggle Morning Notification Action */}
                            <button
                              onClick={() => updateSetting('fastingReminders', !settings.fastingReminders)}
                              className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                                settings.fastingReminders
                                  ? 'bg-accent/35 border border-accent/40 text-accent'
                                  : 'bg-gold text-ink border border-gold hover:opacity-90'
                              }`}
                            >
                              {settings.fastingReminders ? <BellOff size={11} /> : <Bell size={11} />}
                              {settings.fastingReminders 
                                ? (FASTING_ALERT_TRANSLATIONS[lang]?.actionActive || FASTING_ALERT_TRANSLATIONS.en.actionActive) 
                                : (FASTING_ALERT_TRANSLATIONS[lang]?.actionEnable || FASTING_ALERT_TRANSLATIONS.en.actionEnable)}
                            </button>

                            <button
                              onClick={() => {
                                setDismissedTomorrowFast(tomorrowFast.dateKey);
                                localStorage.setItem('app_dismissed_tomorrow_fast', tomorrowFast.dateKey);
                              }}
                              className="px-3 py-2 rounded-xl bg-fg/5 border border-fg/10 text-fg/70 hover:text-fg text-xs font-bold transition-all cursor-pointer"
                            >
                              {FASTING_ALERT_TRANSLATIONS[lang]?.dismiss || FASTING_ALERT_TRANSLATIONS.en.dismiss}
                            </button>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Special day banner */}
                <AnimatePresence>
                  {showBanner && activeDayEvent && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="bg-fg/[0.04] backdrop-blur-xl rounded-3xl border border-gold/20 p-5 relative overflow-hidden shadow-xl"
                    >
                      <button
                        onClick={() => setDismissedDay(`${hijriDay}-${hijriMonthNum}`)}
                        className="absolute top-3.5 right-3.5 text-sage opacity-50 hover:opacity-100 transition-opacity"
                      >
                        <X size={15} />
                      </button>
                      <div className="flex items-start gap-3">
                        <span className="w-11 h-11 shrink-0 rounded-2xl bg-gold/10 text-gold flex items-center justify-center"><CalendarDays size={20} /></span>
                        <div className="flex-1 pr-4">
                          <div className="flex items-center gap-2 flex-wrap mb-1.5">
                            <span className="text-[11px] font-semibold text-ink bg-gold px-2.5 py-0.5 rounded-full">
                              {islamicDayInfo.upcoming && !islamicDayInfo.today
                                ? (lang === 'es' ? `En ${islamicDayInfo.upcoming.daysUntil} días` : `In ${islamicDayInfo.upcoming.daysUntil} days`)
                                : (lang === 'es' ? 'Hoy' : 'Today')}
                            </span>
                          </div>
                          <h3 className="font-bold text-fg text-base leading-tight">{activeDayEvent.name}</h3>
                          <p className="text-sage font-arabic text-sm mt-0.5">{activeDayEvent.nameAr}</p>
                          <p className="text-xs text-sage opacity-80 mt-2 leading-relaxed">{activeDayEvent.recommendation}</p>
                          
                          {activeDayEvent.duas[0] && (
                            <div className="mt-3.5 bg-fg/[0.06] rounded-2xl p-3.5 border border-fg/5">
                              <p className="text-base font-arabic text-fg leading-loose text-right" dir="rtl">
                                {activeDayEvent.duas[0].arabic}
                              </p>
                              <p className="text-[11px] text-sage/80 italic mt-2 leading-relaxed">
                                {activeDayEvent.duas[0].transliteration}
                              </p>
                              <p className="text-xs text-fg opacity-90 mt-2 leading-relaxed border-t border-fg/5 pt-2">
                                {activeDayEvent.duas[0].translations?.[lang] || activeDayEvent.duas[0].translation}
                              </p>
                            </div>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Ramadan iftar/suhoor countdown — only during Ramadan */}
                {ramadanCountdown && (
                  <div className={`rounded-3xl p-5 shadow-lg relative overflow-hidden border ${
                    ramadanCountdown.mode === 'iftar'
                      ? 'bg-surface border-line'
                      : 'bg-surface border-line'}`}>
                    <div className="flex items-center justify-between relative">
                      <div className="flex items-center gap-3">
                        <span className="w-11 h-11 rounded-2xl bg-gold/10 text-gold flex items-center justify-center">{ramadanCountdown.mode === 'iftar' ? <Sunset size={20} /> : <Sunrise size={20} />}</span>
                        <div>
                          <p className="text-xs font-semibold text-gold">
                            {ramadanCountdown.mode === 'iftar'
                              ? (lang === 'es' ? 'Ramadán · Iftar en' : lang === 'ar' ? 'رمضان · الإفطار بعد' : 'Ramadan · Iftar in')
                              : (lang === 'es' ? 'Ramadán · Suhoor termina en' : lang === 'ar' ? 'رمضان · ينتهي السحور بعد' : 'Ramadan · Suhoor ends in')}
                          </p>
                          <p className="text-xs text-sage/60 mt-0.5">
                            {ramadanCountdown.mode === 'iftar'
                              ? (lang === 'es' ? 'Que tu ayuno sea aceptado' : lang === 'ar' ? 'تقبل الله صيامك' : 'May your fast be accepted')
                              : (lang === 'es' ? 'No olvides la intención' : lang === 'ar' ? 'لا تنسَ النية' : "Don't forget the intention")}
                          </p>
                        </div>
                      </div>
                      <p className="text-2xl tabular-nums font-bold text-fg tabular-nums">
                        {formatCountdown(Math.max(0, ramadanCountdown.seconds))}
                      </p>
                    </div>
                  </div>
                )}



              {kahf && !kahfRead && (
                <motion.section
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-3xl bg-surface p-5 shadow-[0_8px_24px_-12px_rgba(35,21,42,0.15)]"
                >
                  <div className="flex items-start gap-3">
                    <span className="w-11 h-11 shrink-0 rounded-2xl bg-gold/10 text-gold flex items-center justify-center"><BookOpenText size={20} /></span>
                    <div className="flex-1 min-w-0">
                      <p className="text-[15px] font-semibold text-fg">{KAHF[lang]?.[0] || KAHF.en[0]}</p>
                      <p className="text-[13px] text-sage leading-snug mt-0.5">{KAHF[lang]?.[1] || KAHF.en[1]}</p>
                      <p className="text-[11px] text-sage/70 mt-1">Al-Hakim · Al-Bayhaqi</p>
                    </div>
                  </div>
                  <div className="flex gap-2 mt-4">
                    <button onClick={() => onOpenSurah?.(18)} className="flex-1 py-2.5 rounded-xl bg-accent text-white text-[14px] font-semibold active:scale-[0.98] transition-transform">
                      {KAHF[lang]?.[2] || KAHF.en[2]}
                    </button>
                    <button onClick={markKahfRead} className="flex-1 py-2.5 rounded-xl bg-gold/10 text-gold text-[14px] font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform">
                      <Check size={15} /> {KAHF[lang]?.[3] || KAHF.en[3]}
                    </button>
                  </div>
                </motion.section>
              )}

              {/* Prayer times */}
              <section className="rounded-3xl bg-surface p-5 shadow-[0_8px_24px_-12px_rgba(35,21,42,0.15)]">
                <div className="flex items-center gap-2 mb-3">
                  <h2 className="flex-1 text-[19px] font-semibold text-fg">{scheduleTitle}</h2>
                  <button onClick={() => setDayOffset(o => o - 1)} aria-label="Previous day" className="w-8 h-8 rounded-full flex items-center justify-center text-sage hover:bg-fg/5">
                    <ChevronLeft size={18} className="rtl:rotate-180" />
                  </button>
                  <button onClick={() => setDayOffset(o => o + 1)} aria-label="Next day" className="w-8 h-8 rounded-full flex items-center justify-center text-sage hover:bg-fg/5">
                    <ChevronRight size={18} className="rtl:rotate-180" />
                  </button>
                  <button
                    onClick={onOpenSettings}
                    aria-label={t.notificationsSound || 'Notifications'}
                    className="w-10 h-10 rounded-xl bg-gold/10 text-gold flex items-center justify-center hover:bg-gold/15"
                  >
                    <Bell size={18} fill="currentColor" />
                  </button>
                </div>

                {!viewData ? (
                  <div className="py-10 flex justify-center text-xs text-sage">
                    {dayLoading ? <Loader2 className="animate-spin text-gold" size={22} /> : error || '—'}
                  </div>
                ) : (
                  <ul className="divide-y divide-line">
                    {viewPrayers.map(prayer => {
                      const isToday = dayOffset === 0;
                      const isNext = isToday && !nextIsTomorrow && nextPrayer?.name === prayer.name;
                      const passed = (isToday && toMinutes(prayer.time) <= nowMinutes) || dayOffset < 0;
                      const f = fmt(prayer.time);
                      const tone = isNext ? 'text-gold font-semibold' : passed ? 'text-sage/60' : 'text-fg';
                      const Icon = PRAYER_ICONS[prayer.name] || Sun;
                      const day = new Date(now);
                      day.setDate(day.getDate() + dayOffset);
                      const isJumuah = prayer.name === 'Dhuhr' && day.getDay() === 5;
                      const rakats = isJumuah ? 2 : RAKAT_MAP[prayer.name];
                      return (
                        <li key={prayer.name} className={`flex items-center gap-3 min-h-[50px] ${tone}`}>
                          <Icon size={20} strokeWidth={1.75} className="shrink-0" />
                          <span className="flex-1 text-[16px]">
                            {prayerLabel(prayer.name, lang, day)}
                            {settings.showRakats && rakats && (
                              <span className="text-[12px] text-sage font-normal"> · {rakatLabel(rakats, lang)}</span>
                            )}
                          </span>
                          <span className="text-[16px] tabular-nums">
                            {f.time}{f.suffix && <span className="ml-1">{f.suffix}</span>}
                          </span>
                        </li>
                      );
                    })}
                    {viewData.timings?.Lastthird && (
                      <li className="flex items-center gap-3 min-h-[50px] text-sage">
                        <Lamp size={20} strokeWidth={1.75} className="shrink-0" />
                        <span className="flex-1 text-[16px]">
                          Tahajjud <span className="text-[12px]">· {LAST_THIRD[lang] || LAST_THIRD.en}</span>
                        </span>
                        <span className="text-[16px] tabular-nums">
                          {fmt(viewData.timings.Lastthird).time}{fmt(viewData.timings.Lastthird).suffix && <span className="ml-1">{fmt(viewData.timings.Lastthird).suffix}</span>}
                        </span>
                      </li>
                    )}
                  </ul>
                )}

                <button
                  onClick={() => setShowMonthly(true)}
                  className="mt-2 w-full flex items-center justify-center gap-2 h-11 rounded-xl bg-gold/10 text-gold text-[14px] font-semibold hover:bg-gold/15"
                >
                  <Calendar size={15} />
                  {lang === 'es' ? 'Horario del mes' : lang === 'ar' ? 'جدول الشهر' : 'Monthly timetable'}
                </button>
              </section>
              {/* Nearest mosques (OpenStreetMap) */}
              {(mosquesLoading || (mosques && mosques.length > 0)) && (
                <section className="rounded-3xl bg-surface p-5 shadow-[0_8px_24px_-12px_rgba(35,21,42,0.15)]">
                  <h2 className="text-[19px] font-semibold text-fg mb-2">{MOSQUES_T[lang] || MOSQUES_T.en}</h2>
                  {mosquesLoading && !mosques ? (
                    <div className="py-6 flex justify-center"><Loader2 className="animate-spin text-gold" size={20} /></div>
                  ) : (
                    <ul className="divide-y divide-line">
                      {mosques!.map(m => (
                        <li key={`${m.lat},${m.lng}`}>
                          <a
                            href={directionsUrl(m)}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center gap-3 min-h-[56px] group"
                          >
                            <span className="w-10 h-10 shrink-0 rounded-2xl bg-gold/10 text-gold flex items-center justify-center">
                              <MapPin size={18} />
                            </span>
                            <span className="flex-1 min-w-0">
                              <span className="block text-[15px] font-medium text-fg truncate">{m.name || (MOSQUE_T[lang] || MOSQUE_T.en)}</span>
                              <span className="block text-[12px] text-sage tabular-nums">
                                {m.distanceKm < 1 ? `${Math.round(m.distanceKm * 1000)} m` : `${m.distanceKm.toFixed(1)} km`}
                              </span>
                            </span>
                            <Navigation size={18} className="text-gold shrink-0 group-hover:translate-x-0.5 transition-transform" />
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              )}
            </div>

            <div className="space-y-5">
              {/* Prayer tracker */}
              {settings.showPrayerTracker && (
                <section className="rounded-3xl bg-surface p-5 shadow-[0_8px_24px_-12px_rgba(35,21,42,0.15)]">
                  <button onClick={() => setShowTracker(true)} className="w-full flex items-center justify-between mb-4 group">
                    <span className="text-[19px] font-semibold text-fg">{TRACKER_T[lang]?.title || TRACKER_T.en.title}</span>
                    <span className="flex items-center gap-1 text-[13px] text-sage group-hover:text-fg">
                      {accountable ? <Flame size={14} className="text-gold" /> : <Heart size={14} className="text-gold" />}
                      {streak} {accountable ? (TRACKER_T[lang]?.streak || TRACKER_T.en.streak) : (TRACKER_T[lang]?.kidStreak || TRACKER_T.en.kidStreak)}
                      <ChevronRight size={15} className="rtl:rotate-180" />
                    </span>
                  </button>
                  <div className="grid grid-cols-5 gap-2">
                    {OBLIGATORY_PRAYERS.map(p => {
                      const st = trackerToday[p];
                      return (
                        <button
                          key={p}
                          onClick={() => {
                            const cur = trackerToday[p];
                            if (!accountable) setStatus(todayKey, p, cur === 'prayed' ? null : 'prayed');
                            else setStatus(todayKey, p, cur === undefined ? 'prayed' : cur === 'prayed' ? 'missed' : null);
                          }}
                          className="flex flex-col items-center gap-1.5"
                        >
                          <span className={`w-11 h-11 rounded-full flex items-center justify-center transition active:scale-90 ${
                            st === 'prayed' ? 'bg-gold text-ink' : st === 'missed' ? 'border-2 border-red-400 text-red-500' : 'bg-gold/10 text-gold/40'
                          }`}>
                            {st === 'prayed' ? <Check size={18} strokeWidth={2.5} /> : st === 'missed' ? <X size={16} strokeWidth={2.5} /> : null}
                          </span>
                          <span className="text-[12px] text-sage">{PRAYER_NAMES[lang]?.[p] || p}</span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

                {/* Islamic Dates Countdown */}
                {islamicCountdowns.length > 0 && (
                  <div className="grid grid-cols-2 gap-3">
                    {islamicCountdowns.map(ev => (
                      <div key={ev.label} className="rounded-3xl bg-surface p-4 text-center shadow-[0_8px_24px_-12px_rgba(35,21,42,0.15)]">
                        <CalendarDays size={20} className="mx-auto mb-1.5 text-gold" />
                        <div className="text-xs font-bold text-gold">
                          {lang === 'ar' ? ev.labelAr : lang === 'es' ? ev.labelEs : ev.label}
                        </div>
                        <div className="text-xl font-bold text-fg mt-1 tabular-nums">{ev.daysUntil}</div>
                        <div className="text-[11px] text-sage/60">
                          {lang === 'ar' ? 'يوم' : lang === 'es' ? 'días' : 'days'}
                        </div>
                      </div>
                    ))}
                  </div>
                )}


              {/* Dua of the day */}
              {dailyDua && (
                <section>
                  <h2 className="text-[19px] font-semibold text-fg mb-3">
                    {lang === 'ar' ? 'دعاء اليوم' : lang === 'es' ? 'Dua del día' : 'Dua of the day'}
                  </h2>
                  <div className="rounded-3xl bg-surface p-5 shadow-[0_8px_24px_-12px_rgba(35,21,42,0.15)]">
                    <p className="text-[13px] font-semibold text-gold mb-3">{dailyDua.title}</p>
                    <p className="font-arabic text-xl text-fg leading-loose text-right" dir="rtl">{dailyDua.arabic}</p>
                    {dailyDua.transliteration && (
                      <p className="text-[12px] text-sage italic mt-2 leading-relaxed">{dailyDua.transliteration}</p>
                    )}
                    <p className="text-[15px] text-fg/85 mt-3 leading-relaxed">{dailyDua.translation}</p>
                    {dailyDua.reference && <p className="text-[12px] text-sage mt-2">{dailyDua.reference}</p>}
                  </div>
                </section>
              )}
            </div>
          </div>
        )}
      </div>

      <Suspense fallback={null}>
        <AnimatePresence>
          {showTracker && <PrayerTrackerScreen key="tracker" onClose={() => setShowTracker(false)} />}
          {showMonthly && <MonthlyTimetableScreen key="monthly" onClose={() => setShowMonthly(false)} />}
        </AnimatePresence>
      </Suspense>
    </div>
  );
}

const HERO_IMAGES: Record<string, string> = {
  arafat: '/arafat_wallpaper.png',
  mosque: '/mosque_night_wp.png',
  navy_gold: '/navy_gold_wp.png',
};

// Gradient wallpapers tint the greeting card; 'plum' is the default purple.
const MOSQUES_T: Record<string, string> = {
  en: 'Nearby mosques', es: 'Mezquitas cercanas', ar: 'المساجد القريبة', fr: 'Mosquées proches', de: 'Moscheen in der Nähe', tr: 'Yakındaki camiler', pt: 'Mesquitas próximas',
};
const MOSQUE_T: Record<string, string> = {
  en: 'Mosque', es: 'Mezquita', ar: 'مسجد', fr: 'Mosquée', de: 'Moschee', tr: 'Cami', pt: 'Mesquita',
};

const HERO_GRADIENTS: Record<string, string> = {
  emerald: 'linear-gradient(135deg, #2a9a75, #0e4f3d)',
  charcoal: 'linear-gradient(135deg, #4a4a55, #17171c)',
  midnight: 'linear-gradient(135deg, #3d5a95, #162443)',
  rose: 'linear-gradient(135deg, #d0587d, #7c2146)',
  ocean: 'linear-gradient(135deg, #2b96ad, #0e4c5e)',
};

const PRAYER_ICONS: Record<string, LucideIcon> = {
  Imsak: Hourglass,
  Fajr: Sunrise,
  Sunrise: Sun,
  Dhuhr: Sun,
  Asr: SunDim,
  Sunset: Sunset,
  Maghrib: Sunset,
  Isha: LampCeiling,
};
