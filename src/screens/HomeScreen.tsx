import React, { useEffect, useMemo, useState, Suspense, lazy } from 'react';
import { usePrayerData } from '../context/PrayerContext';
import { useSettings } from '../hooks/useSettings';
import { translations } from '../utils/translations';
import { MapPin, Loader2, X, Sparkles, Calendar, Compass, Bell, BellOff, Flame, Star, Check, ChevronRight, ChevronLeft, Brain, Sun, Moon, Users, Quote, Settings as SettingsIcon, GraduationCap } from 'lucide-react';
import { cleanTime, formatPrayerTime, hijriMonthName, toMinutes } from '../utils/prayerTime';
import type { PrayerData, PrayerTimes } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { getIslamicDayInfo } from '../utils/islamicDays';
import { dailyDuas } from '../data/duas';
import { localizeDua } from '../data/localize';
import { useSalahTracker, OBLIGATORY_PRAYERS } from '../context/SalahTrackerContext';

// Overlays stay out of the initial bundle; they are fetched in idle time after
// the first paint so they open instantly and are cached for offline use.
const overlayImports = {
  names: () => import('./NamesOfAllahScreen').then(m => ({ default: m.NamesOfAllahScreen })),
  calendar: () => import('./HijriCalendarScreen').then(m => ({ default: m.HijriCalendarScreen })),
  hajj: () => import('./HajjUmrahScreen').then(m => ({ default: m.HajjUmrahScreen })),
  tracker: () => import('./PrayerTrackerScreen').then(m => ({ default: m.PrayerTrackerScreen })),
  memorize: () => import('./MemorizeScreen').then(m => ({ default: m.MemorizeScreen })),
  adhkar: () => import('./AdhkarScreen').then(m => ({ default: m.AdhkarScreen })),
  monthly: () => import('./MonthlyTimetableScreen').then(m => ({ default: m.MonthlyTimetableScreen })),
  learn: () => import('./LearnPrayerScreen').then(m => ({ default: m.LearnPrayerScreen })),
  community: () => import('./CommunityScreen').then(m => ({ default: m.CommunityScreen })),
  khatmah: () => import('./KhatmahScreen').then(m => ({ default: m.KhatmahScreen })),
};
const NamesOfAllahScreen = lazy(overlayImports.names);
const HijriCalendarScreen = lazy(overlayImports.calendar);
const HajjUmrahScreen = lazy(overlayImports.hajj);
const PrayerTrackerScreen = lazy(overlayImports.tracker);
const MemorizeScreen = lazy(overlayImports.memorize);
const AdhkarScreen = lazy(overlayImports.adhkar);
const MonthlyTimetableScreen = lazy(overlayImports.monthly);
const LearnPrayerScreen = lazy(overlayImports.learn);
const CommunityScreen = lazy(overlayImports.community);
const KhatmahScreen = lazy(overlayImports.khatmah);
import { isAccountable } from '../context/SettingsContext';
import { BookMarked } from 'lucide-react';

const ARABIC_PRAYER_NAMES: Record<string, string> = {
  Imsak: 'الإمساك',
  Fajr: 'الفجر',
  Sunrise: 'الشروق',
  Dhuhr: 'الظهر',
  Asr: 'العصر',
  Sunset: 'الغروب',
  Maghrib: 'المغرب',
  Isha: 'العشاء',
};

const PRAYER_NAMES: Record<string, Record<string, string>> = {
  en: { Imsak: 'Imsak', Fajr: 'Fajr', Sunrise: 'Sunrise', Dhuhr: 'Dhuhr', Asr: 'Asr', Sunset: 'Sunset', Maghrib: 'Maghrib', Isha: 'Isha' },
  es: { Imsak: 'Imsak', Fajr: 'Fajr', Sunrise: 'Amanecer', Dhuhr: 'Dhuhr', Asr: 'Asr', Sunset: 'Puesta del Sol', Maghrib: 'Maghrib', Isha: 'Isha' },
  ar: { Imsak: 'الإمساك', Fajr: 'الفجر', Sunrise: 'الشروق', Dhuhr: 'الظهر', Asr: 'العصر', Sunset: 'غروب الشمس', Maghrib: 'المغرب', Isha: 'العشاء' },
  fr: { Imsak: 'Imsak', Fajr: 'Fajr', Sunrise: 'Lever du Soleil', Dhuhr: 'Dhuhr', Asr: 'Asr', Sunset: 'Coucher du Soleil', Maghrib: 'Maghrib', Isha: 'Isha' },
  de: { Imsak: 'Imsak', Fajr: 'Fajr', Sunrise: 'Sonnenaufgang', Dhuhr: 'Dhuhr', Asr: 'Asr', Sunset: 'Sonnenuntergang', Maghrib: 'Maghrib', Isha: 'Isha' },
  tr: { Imsak: 'İmsak', Fajr: 'Fajr', Sunrise: 'Güneş', Dhuhr: 'Öğle', Asr: 'İkindi', Sunset: 'Akşam (Gün Batımı)', Maghrib: 'Akşam', Isha: 'Yatsı' },
  pt: { Imsak: 'Imsak', Fajr: 'Fajr', Sunrise: 'Amanhecer', Dhuhr: 'Dhuhr', Asr: 'Asr', Sunset: 'Pôr do Sol', Maghrib: 'Maghrib', Isha: 'Isha' },
};

const RAKAT_MAP: Record<string, number> = {
  Fajr: 2,
  Dhuhr: 4,
  Asr: 4,
  Maghrib: 3,
  Isha: 4,
};

const MEMORIZE_T: Record<string, { title: string; sub: string }> = {
  en: { title: 'Memorize Duas', sub: 'Learn & test yourself' },
  es: { title: 'Memorizar Duas', sub: 'Aprende y ponte a prueba' },
  ar: { title: 'حفظ الأدعية', sub: 'تعلّم واختبر نفسك' },
  fr: { title: 'Mémoriser les Duas', sub: 'Apprends et teste-toi' },
  de: { title: 'Duas auswendig', sub: 'Lernen & testen' },
  tr: { title: 'Duaları Ezberle', sub: 'Öğren ve test et' },
  pt: { title: 'Memorizar Duas', sub: 'Aprenda e teste-se' },
};

const LEARN_T: Record<string, { title: string; sub: string; hide?: string }> = {
  en: { title: 'Learn to Pray', sub: 'Salah · Wudu · Ghusl — step by step', hide: 'Hide (find it in Settings)' },
  es: { title: 'Aprende a Rezar', sub: 'Salah · Wudu · Ghusl — paso a paso', hide: 'Ocultar (está en Ajustes)' },
  ar: { title: 'تعلّم الصلاة', sub: 'الصلاة · الوضوء · الغسل — خطوة بخطوة', hide: 'إخفاء (موجود في الإعدادات)' },
  fr: { title: 'Apprendre à Prier', sub: 'Salat · Woudou · Ghusl — étape par étape', hide: 'Masquer (dans Réglages)' },
  de: { title: 'Beten Lernen', sub: 'Salah · Wudu · Ghusl — Schritt für Schritt', hide: 'Ausblenden (in Einstellungen)' },
  tr: { title: 'Namaz Öğren', sub: 'Namaz · Abdest · Gusül — adım adım', hide: 'Gizle (Ayarlar\'da)' },
  pt: { title: 'Aprenda a Rezar', sub: 'Salah · Wudu · Ghusl — passo a passo', hide: 'Ocultar (está em Ajustes)' },
};

const COMMUNITY_T: Record<string, { title: string; sub: string }> = {
  en: { title: 'Community', sub: 'Friends · shared streaks · listen together' },
  es: { title: 'Comunidad', sub: 'Amigos · rachas compartidas · escuchar juntos' },
  ar: { title: 'المجتمع', sub: 'الأصدقاء · التتابع المشترك · الاستماع معًا' },
  fr: { title: 'Communauté', sub: 'Amis · séries partagées · écouter ensemble' },
  de: { title: 'Community', sub: 'Freunde · geteilte Serien · zusammen hören' },
  tr: { title: 'Topluluk', sub: 'Arkadaşlar · ortak seriler · birlikte dinle' },
  pt: { title: 'Comunidade', sub: 'Amigos · sequências · ouvir juntos' },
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
export function HomeScreen({ onOpenSettings }: { onOpenSettings?: () => void } = {}) {
  const { prayerData, loading, error, resolvedCityName, loadDay } = usePrayerData();
  const { settings, currentUser, updateSetting, notificationPermission, requestNotificationPermission } = useSettings();
  const [now, setNow] = useState(new Date());
  const [dismissedDay, setDismissedDay] = useState<string | null>(null);

  // Navigation modal states
  const [showNamesOfAllah, setShowNamesOfAllah] = useState(false);
  const [showHijriCalendar, setShowHijriCalendar] = useState(false);
  const [showHajjUmrah, setShowHajjUmrah] = useState(false);
  const [showTracker, setShowTracker] = useState(false);
  const [showMemorize, setShowMemorize] = useState(false);
  const [showKhatmah, setShowKhatmah] = useState(false);
  const [showAdhkar, setShowAdhkar] = useState(false);
  const [showMonthly, setShowMonthly] = useState(false);
  const [showLearn, setShowLearn] = useState(false);
  const [showCommunity, setShowCommunity] = useState(false);

  // Prayer tracker
  const { today: trackerToday, todayKey, setStatus, streak } = useSalahTracker();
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

  const prevPrayer = (() => {
    if (!nextPrayer) return null;
    if (nextIsTomorrow) return mainPrayers[mainPrayers.length - 1] ?? null;
    const idx = mainPrayers.findIndex(p => p.name === nextPrayer.name);
    return idx > 0 ? mainPrayers[idx - 1] : mainPrayers[mainPrayers.length - 1] ?? null;
  })();

  const countdownSeconds = nextPrayer
    ? (() => {
        const diff = (toMinutes(nextPrayer.time) - nowMinutes) * 60 - now.getSeconds();
        return diff < 0 ? diff + 24 * 3600 : diff;
      })()
    : 0;

  const progressPercent = (() => {
    if (!nextPrayer || !prevPrayer) return 0;
    const from = toMinutes(prevPrayer.time);
    let to = toMinutes(nextPrayer.time);
    let curr = nowMinutes;
    if (to <= from) {
      to += 24 * 60;
      if (curr < from) curr += 24 * 60;
    }
    if (to <= from) return 0;
    return Math.min(Math.max(((curr - from) / (to - from)) * 100, 0), 100);
  })();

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

  const toggleNotif = async (name: string) => {
    const key = name as 'Fajr' | 'Dhuhr' | 'Asr' | 'Maghrib' | 'Isha';
    const turningOn = !settings[key];
    if (turningOn && notificationPermission !== 'granted') {
      const res = await requestNotificationPermission();
      if (res !== 'granted') return;
    }
    updateSetting(key, turningOn);
    if (navigator.vibrate) navigator.vibrate(8);
  };

  const islamicDayInfo = prayerData ? getIslamicDayInfo(hijriDay, hijriMonthNum) : { today: null, upcoming: null };

  // Live countdown to the next prayer in the tab/PWA title — a lightweight
  // "always-visible" widget without needing native OS widgets.
  useEffect(() => {
    if (!nextPrayer) return;
    const name = PRAYER_NAMES[lang]?.[nextPrayer.name] || nextPrayer.name;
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

  // Dua of the Day — rotates by calendar day, recomputes once per day
  const todayDateStr = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
  const dailyDua = useMemo(() => {
    const dayOfYear = Math.floor((Date.now() - new Date(now.getFullYear(), 0, 0).getTime()) / 86400000);
    return localizeDua(dailyDuas[dayOfYear % dailyDuas.length], lang);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [todayDateStr, lang]);

  // Islamic dates countdown based on current hijri
  const islamicCountdowns = useMemo(() => {
    if (!prayerData) return [];
    const events: { label: string; labelAr: string; labelEs: string; emoji: string; month: number; day: number }[] = [
      { label: 'Ramadan', labelAr: 'رمضان', labelEs: 'Ramadán', emoji: '🌙', month: 9, day: 1 },
      { label: 'Eid al-Fitr', labelAr: 'عيد الفطر', labelEs: 'Eid al-Fitr', emoji: '🎉', month: 10, day: 1 },
      { label: 'Eid al-Adha', labelAr: 'عيد الأضحى', labelEs: 'Eid al-Adha', emoji: '🐑', month: 12, day: 10 },
      { label: 'Laylatul Qadr', labelAr: 'ليلة القدر', labelEs: 'Laylatul Qadr', emoji: '⭐', month: 9, day: 27 },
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

  const logoSrc = settings.appLogo === 'golden-crescent' ? '/al_nour_logo.png' : '/icon-512.png';
  const gregorianLine = now.toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' });
  const hijriLine = prayerData ? `${hijriDay} ${hijriMonthName(hijriMonthNum, lang)} ${hijriYear}` : '';
  const nextFmt = nextPrayer ? fmt(nextPrayer.time) : null;
  const hh = Math.floor(countdownSeconds / 3600);
  const mm = Math.floor((countdownSeconds % 3600) / 60);
  const ss = countdownSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');

  const exploreItems = [
    { id: 'adhkar', label: lang === 'ar' ? 'الأذكار' : 'Adhkar', icon: <Sun size={20} />, tint: 'from-sky-400/25 to-sky-400/5 text-sky-200', onClick: () => setShowAdhkar(true) },
    { id: 'names', label: t.namesOfAllahTitle, icon: <Sparkles size={20} />, tint: 'from-emerald-400/25 to-emerald-400/5 text-emerald-200', onClick: () => setShowNamesOfAllah(true) },
    { id: 'calendar', label: t.calendarTitle, icon: <Calendar size={20} />, tint: 'from-cyan-400/25 to-cyan-400/5 text-cyan-200', onClick: () => setShowHijriCalendar(true) },
    { id: 'khatmah', label: lang === 'es' ? 'Khatmah' : lang === 'ar' ? 'الختمة' : 'Khatmah', icon: <BookMarked size={20} />, tint: 'from-amber-400/25 to-amber-400/5 text-amber-200', onClick: () => setShowKhatmah(true),
      badge: settings.khatmahActive ? `${Math.round(((settings.khatmahPagesRead || 0) / 604) * 100)}%` : undefined },
    { id: 'memorize', label: MEMORIZE_T[lang]?.title || MEMORIZE_T.en.title, icon: <Brain size={20} />, tint: 'from-fuchsia-400/25 to-fuchsia-400/5 text-fuchsia-200', onClick: () => setShowMemorize(true) },
    { id: 'hajj', label: t.hajjUmrahTitle, icon: <Compass size={20} />, tint: 'from-orange-400/25 to-orange-400/5 text-orange-200', onClick: () => setShowHajjUmrah(true) },
    ...(settings.showLearnOnHome ? [{ id: 'learn', label: LEARN_T[lang]?.title || LEARN_T.en.title, icon: <GraduationCap size={20} />, tint: 'from-lime-400/25 to-lime-400/5 text-lime-200', onClick: () => setShowLearn(true) }] : []),
    { id: 'community', label: COMMUNITY_T[lang]?.title || COMMUNITY_T.en.title, icon: <Users size={20} />, tint: 'from-violet-400/25 to-violet-400/5 text-violet-200', onClick: () => setShowCommunity(true) },
  ];

  return (
    <div className="flex flex-col min-h-full font-sans text-[#F3F4F6] pb-24">
      {/* Header: greeting, place and dates — settings one tap away */}
      <header className="pt-safe px-5 pb-5 flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <img src={logoSrc} alt="" className="w-11 h-11 shrink-0 object-contain rounded-full bg-white/5 p-1 border border-white/10" />
          <div className="min-w-0">
            <h1 className="text-lg font-bold text-[#FCD34D] leading-tight truncate">
              {t.greeting}{currentUser && `, ${currentUser.name.split(' ')[0]}`}
            </h1>
            <button
              onClick={onOpenSettings}
              className="flex items-center gap-1 text-[#A7F3D0]/85 text-xs mt-0.5 max-w-full hover:text-white transition-colors"
            >
              <MapPin size={11} className="text-[#FCD34D] shrink-0" />
              <span className="truncate">{resolvedCityName || (loading ? t.locating : t.defaultLocation)}</span>
            </button>
          </div>
        </div>
        {onOpenSettings && (
          <button
            onClick={onOpenSettings}
            aria-label={t.tabSettings}
            className="lg:hidden w-10 h-10 shrink-0 rounded-full bg-white/[0.06] border border-white/10 flex items-center justify-center text-[#A7F3D0] hover:text-white active:scale-95 transition"
          >
            <SettingsIcon size={18} />
          </button>
        )}
      </header>

      <div className="px-5">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 bg-white/[0.02] backdrop-blur border border-white/5 rounded-3xl">
            <Loader2 className="animate-spin mb-3 text-[#FCD34D]" size={30} />
            <p className="text-xs uppercase tracking-widest font-bold text-[#A7F3D0] opacity-70">{t.locating}</p>
          </div>
        ) : error && error.includes('Fallback') ? (
          <div className="bg-yellow-500/10 border border-yellow-500/20 px-4 py-2.5 rounded-2xl text-center text-xs text-[#FCD34D] font-semibold mb-4">
            {error}
          </div>
        ) : error ? (
          <div className="bg-red-500/10 p-4 rounded-3xl border border-red-500/20 text-center mb-4">
            <p className="text-xs text-red-300 font-bold">{error}</p>
          </div>
        ) : null}

        {!loading && prayerData && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
              <div className="space-y-4">
                {/* Next prayer — the countdown is the hero */}
                <section className="relative overflow-hidden rounded-[28px] border border-white/10 bg-gradient-to-br from-[#065F46]/80 via-[#064E3B]/70 to-[#022C22]/85 backdrop-blur-xl p-6 shadow-2xl">
                  <div className="pointer-events-none absolute -right-16 -top-16 w-52 h-52 rounded-full bg-[#FCD34D]/10 blur-3xl" />
                  <div className="relative flex items-center justify-between gap-3 text-[11px] font-semibold text-[#A7F3D0]/80">
                    <span className="capitalize whitespace-nowrap">{gregorianLine}</span>
                    <span className="truncate text-right">{hijriLine} {lang === 'ar' ? 'هـ' : 'AH'}</span>
                  </div>

                  <div className="relative mt-6 flex items-end justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#FCD34D]/90">{t.nextPrayer}</p>
                      <h2 className="mt-1 text-[34px] leading-none font-bold text-white">
                        {PRAYER_NAMES[lang]?.[nextPrayer?.name ?? ''] || nextPrayer?.name}
                      </h2>
                      <p className="font-arabic text-[#A7F3D0] text-lg mt-1">{ARABIC_PRAYER_NAMES[nextPrayer?.name ?? ''] ?? ''}</p>
                    </div>
                    {nextFmt && (
                      <p className="text-right text-white/90 font-semibold tabular-nums">
                        <span className="text-2xl">{nextFmt.time}</span>
                        {nextFmt.suffix && <span className="text-xs ml-1 text-white/60">{nextFmt.suffix}</span>}
                      </p>
                    )}
                  </div>

                  <div className="relative mt-5 flex items-baseline gap-1 font-mono tabular-nums text-[#FCD34D]" aria-live="off">
                    <span className="mr-1 text-sm font-sans font-semibold text-[#A7F3D0]/75">{t.inTime}</span>
                    <span className="text-5xl font-bold tracking-tight">{hh > 0 ? `${hh}:${pad(mm)}` : pad(mm)}</span>
                    <span className="text-2xl font-bold opacity-70">:{pad(ss)}</span>
                  </div>

                  <div className="relative mt-5">
                    <div className="h-1.5 bg-black/30 rounded-full overflow-hidden">
                      <motion.div
                        className="h-full bg-gradient-to-r from-[#10B981] to-[#FCD34D] rounded-full"
                        initial={false}
                        animate={{ width: `${progressPercent}%` }}
                        transition={{ duration: 0.8 }}
                      />
                    </div>
                    <div className="flex justify-between mt-2 text-[10px] font-bold uppercase tracking-wide text-[#A7F3D0]/55">
                      <span>{PRAYER_NAMES[lang]?.[prevPrayer?.name || ''] || prevPrayer?.name}</span>
                      <span>{PRAYER_NAMES[lang]?.[nextPrayer?.name || ''] || nextPrayer?.name}</span>
                    </div>
                  </div>
                </section>

                {/* Tomorrow Fasting Alert (Software Update style) */}
                <AnimatePresence>
                  {showTomorrowFastBanner && tomorrowFast && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95, y: -10 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95, y: -10 }}
                      className="bg-[#0b1c18]/90 backdrop-blur-xl border-2 border-[#FCD34D]/35 rounded-[2rem] p-5 relative overflow-hidden shadow-2xl"
                    >
                      {/* Glowing golden border accent effect */}
                      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-[#FCD34D] via-emerald-500 to-[#FCD34D]" />
                      
                      <button
                        onClick={() => {
                          setDismissedTomorrowFast(tomorrowFast.dateKey);
                          localStorage.setItem('app_dismissed_tomorrow_fast', tomorrowFast.dateKey);
                        }}
                        className="absolute top-4 right-4 text-[#A7F3D0] opacity-45 hover:opacity-100 transition-opacity cursor-pointer border-none bg-transparent"
                      >
                        <X size={16} />
                      </button>

                      <div className="flex items-start gap-4 pr-6 text-left">
                        {/* Software Update Icon */}
                        <div className="p-3 bg-[#FCD34D]/10 border border-[#FCD34D]/25 text-[#FCD34D] rounded-2xl shrink-0 mt-0.5 animate-pulse">
                          <Bell size={20} />
                        </div>

                        <div className="flex-1 space-y-2">
                          <div>
                            <span className="text-[8px] font-black bg-[#FCD34D] text-[#022C22] px-2.5 py-0.5 rounded-md uppercase tracking-widest inline-block">
                              {FASTING_ALERT_TRANSLATIONS[lang]?.updateTitle || FASTING_ALERT_TRANSLATIONS.en.updateTitle}
                            </span>
                            <h3 className="font-bold text-white text-base leading-snug mt-1.5">
                              {tomorrowFast.name}
                            </h3>
                          </div>

                          <p className="text-xs text-[#A7F3D0]/95 leading-relaxed font-light">
                            {tomorrowFast.desc}
                          </p>

                          <div className="flex items-center gap-2 pt-1 flex-wrap">
                            {/* Toggle Morning Notification Action */}
                            <button
                              onClick={() => updateSetting('fastingReminders', !settings.fastingReminders)}
                              className={`px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer ${
                                settings.fastingReminders
                                  ? 'bg-emerald-800/35 border border-emerald-500/40 text-emerald-300'
                                  : 'bg-[#FCD34D] text-[#022C22] border border-[#FCD34D] hover:bg-[#fcd960]'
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
                              className="px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white/70 hover:text-white text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer"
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
                      className="bg-white/[0.04] backdrop-blur-xl rounded-3xl border border-[#FCD34D]/20 p-5 relative overflow-hidden shadow-xl"
                    >
                      <button
                        onClick={() => setDismissedDay(`${hijriDay}-${hijriMonthNum}`)}
                        className="absolute top-3.5 right-3.5 text-[#A7F3D0] opacity-50 hover:opacity-100 transition-opacity"
                      >
                        <X size={15} />
                      </button>
                      <div className="flex items-start gap-3">
                        <span className="text-3xl filter drop-shadow">{activeDayEvent.emoji}</span>
                        <div className="flex-1 pr-4">
                          <div className="flex items-center gap-2 flex-wrap mb-1.5">
                            <span className="text-[9px] font-extrabold text-[#022C22] bg-[#FCD34D] uppercase tracking-widest px-2.5 py-0.5 rounded-full">
                              {islamicDayInfo.upcoming && !islamicDayInfo.today
                                ? (lang === 'es' ? `En ${islamicDayInfo.upcoming.daysUntil} días` : `In ${islamicDayInfo.upcoming.daysUntil} days`)
                                : (lang === 'es' ? 'Hoy' : 'Today')}
                            </span>
                          </div>
                          <h3 className="font-bold text-white text-base leading-tight">{activeDayEvent.name}</h3>
                          <p className="text-[#A7F3D0] font-arabic text-sm mt-0.5">{activeDayEvent.nameAr}</p>
                          <p className="text-xs text-[#A7F3D0] opacity-80 mt-2 leading-relaxed">{activeDayEvent.recommendation}</p>
                          
                          {activeDayEvent.duas[0] && (
                            <div className="mt-3.5 bg-black/25 rounded-2xl p-3.5 border border-white/5">
                              <p className="text-base font-arabic text-white leading-loose text-right" dir="rtl">
                                {activeDayEvent.duas[0].arabic}
                              </p>
                              <p className="text-[11px] text-[#A7F3D0]/80 italic mt-2 leading-relaxed">
                                {activeDayEvent.duas[0].transliteration}
                              </p>
                              <p className="text-xs text-white opacity-90 mt-2 leading-relaxed border-t border-white/5 pt-2">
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
                  <div className={`rounded-3xl p-5 shadow-2xl relative overflow-hidden border ${
                    ramadanCountdown.mode === 'iftar'
                      ? 'bg-gradient-to-br from-amber-500/15 via-orange-500/10 to-transparent border-amber-500/30'
                      : 'bg-gradient-to-br from-indigo-500/15 via-violet-500/10 to-transparent border-indigo-400/30'}`}>
                    <div className="absolute -right-4 -top-4 w-24 h-24 rounded-full blur-2xl pointer-events-none bg-[#FCD34D]/15" />
                    <div className="flex items-center justify-between relative">
                      <div className="flex items-center gap-3">
                        <span className="text-3xl">{ramadanCountdown.mode === 'iftar' ? '🌅' : '🌙'}</span>
                        <div>
                          <p className="text-[10px] font-extrabold uppercase tracking-widest text-[#FCD34D]">
                            {ramadanCountdown.mode === 'iftar'
                              ? (lang === 'es' ? 'Ramadán · Iftar en' : lang === 'ar' ? 'رمضان · الإفطار بعد' : 'Ramadan · Iftar in')
                              : (lang === 'es' ? 'Ramadán · Suhoor termina en' : lang === 'ar' ? 'رمضان · ينتهي السحور بعد' : 'Ramadan · Suhoor ends in')}
                          </p>
                          <p className="text-[10px] text-[#A7F3D0]/60 mt-0.5">
                            {ramadanCountdown.mode === 'iftar'
                              ? (lang === 'es' ? 'Que tu ayuno sea aceptado' : lang === 'ar' ? 'تقبل الله صيامك' : 'May your fast be accepted')
                              : (lang === 'es' ? 'No olvides la intención' : lang === 'ar' ? 'لا تنسَ النية' : "Don't forget the intention")}
                          </p>
                        </div>
                      </div>
                      <p className="text-2xl font-mono font-black text-white tabular-nums">
                        {formatCountdown(Math.max(0, ramadanCountdown.seconds))}
                      </p>
                    </div>
                  </div>
                )}


                {/* Schedule — right under the hero, with day navigation and per-prayer alerts */}
                <section className="bg-[#022C22]/75 backdrop-blur-xl border border-white/10 rounded-[28px] p-4 shadow-xl">
                  <div className="flex items-center justify-between mb-3 px-1">
                    <button
                      onClick={() => setDayOffset(o => o - 1)}
                      aria-label="Previous day"
                      className="w-9 h-9 rounded-full flex items-center justify-center text-[#A7F3D0]/70 hover:text-white hover:bg-white/5 transition"
                    >
                      <ChevronLeft size={18} className="rtl:rotate-180" />
                    </button>
                    <button
                      onClick={() => setDayOffset(0)}
                      className="flex flex-col items-center"
                      title={t.todaysSchedule}
                    >
                      <span className="text-sm font-bold text-white">{dayLabel}</span>
                      {viewData && (
                        <span className="text-[10px] text-[#A7F3D0]/60 font-semibold">
                          {viewData.date.hijri.day} {hijriMonthName(viewData.date.hijri.month.number, lang)}
                        </span>
                      )}
                    </button>
                    <button
                      onClick={() => setDayOffset(o => o + 1)}
                      aria-label="Next day"
                      className="w-9 h-9 rounded-full flex items-center justify-center text-[#A7F3D0]/70 hover:text-white hover:bg-white/5 transition"
                    >
                      <ChevronRight size={18} className="rtl:rotate-180" />
                    </button>
                  </div>

                  {!viewData ? (
                    <div className="py-10 flex justify-center text-xs text-[#A7F3D0]/60">
                      {dayLoading ? <Loader2 className="animate-spin text-[#FCD34D]" size={22} /> : error || '—'}
                    </div>
                  ) : (
                    <ul className="space-y-1">
                      {viewPrayers.map(prayer => {
                        const isToday = dayOffset === 0;
                        const isNext = isToday && !nextIsTomorrow && nextPrayer?.name === prayer.name;
                        const passed = (isToday && toMinutes(prayer.time) <= nowMinutes) || dayOffset < 0;
                        const astro = !isMain(prayer.name);
                        const notifOn = !astro && !!settings[prayer.name as 'Fajr'];
                        const f = fmt(prayer.time);
                        return (
                          <li
                            key={prayer.name}
                            className={`flex items-center gap-2 pl-4 pr-1.5 py-2 rounded-2xl transition-colors ${
                              isNext
                                ? 'bg-[#059669] shadow-lg shadow-[#059669]/25'
                                : passed && !astro ? 'opacity-55' : ''
                            } ${astro ? 'opacity-60' : ''}`}
                          >
                            <div className="flex-1 min-w-0 flex items-center gap-2">
                              <span className={`text-[15px] font-semibold ${isNext ? 'text-white' : 'text-[#E6FFF5]'}`}>
                                {PRAYER_NAMES[lang]?.[prayer.name] || prayer.name}
                              </span>
                              {lang !== 'ar' && (
                                <span className={`font-arabic text-xs ${isNext ? 'text-white/70' : 'text-[#A7F3D0]/50'}`}>{ARABIC_PRAYER_NAMES[prayer.name]}</span>
                              )}
                              {settings.showRakats && RAKAT_MAP[prayer.name] && (
                                <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md ${isNext ? 'bg-white/20 text-white' : 'bg-white/5 text-[#FCD34D]/80'}`}>
                                  {RAKAT_MAP[prayer.name]}
                                </span>
                              )}
                            </div>
                            <span className={`tabular-nums font-semibold text-[15px] ${isNext ? 'text-white' : 'text-[#E6FFF5]/90'}`}>
                              {f.time}{f.suffix && <span className="text-[10px] ml-0.5 opacity-60">{f.suffix}</span>}
                            </span>
                            {astro ? (
                              <span className="w-9 h-9 flex items-center justify-center">
                                {prayer.name === 'Sunrise' ? <Sun size={14} className="text-[#FCD34D]/60" /> : <Moon size={14} className="text-[#FCD34D]/60" />}
                              </span>
                            ) : (
                              <button
                                onClick={() => toggleNotif(prayer.name)}
                                aria-pressed={notifOn}
                                aria-label={`${PRAYER_NAMES[lang]?.[prayer.name] || prayer.name}: ${notifOn ? 'notifications on' : 'notifications off'}`}
                                className={`w-9 h-9 rounded-full flex items-center justify-center transition active:scale-90 ${
                                  notifOn ? (isNext ? 'text-white' : 'text-[#FCD34D]') : (isNext ? 'text-white/50' : 'text-white/25')
                                } hover:bg-white/10`}
                              >
                                {notifOn ? <Bell size={16} /> : <BellOff size={16} />}
                              </button>
                            )}
                          </li>
                        );
                      })}
                      {viewData.timings?.Lastthird && (
                        <li className="flex items-center gap-2 pl-4 pr-1.5 py-2 rounded-2xl opacity-60">
                          <div className="flex-1 flex items-center gap-2">
                            <span className="text-[15px] font-semibold text-[#E6FFF5]">Tahajjud</span>
                            <span className="text-[9px] text-[#A7F3D0]/60 uppercase tracking-wider">
                              {lang === 'es' ? 'último tercio' : lang === 'ar' ? 'الثلث الأخير' : 'last third'}
                            </span>
                          </div>
                          <span className="tabular-nums font-semibold text-[15px] text-[#E6FFF5]/90">
                            {fmt(viewData.timings.Lastthird).time}
                            {fmt(viewData.timings.Lastthird).suffix && <span className="text-[10px] ml-0.5 opacity-60">{fmt(viewData.timings.Lastthird).suffix}</span>}
                          </span>
                          <span className="w-9 h-9 flex items-center justify-center"><Moon size={14} className="text-[#FCD34D]/60" /></span>
                        </li>
                      )}
                    </ul>
                  )}

                  <button
                    onClick={() => setShowMonthly(true)}
                    className="mt-2 w-full flex items-center justify-center gap-1.5 py-2.5 rounded-2xl text-[11px] font-bold uppercase tracking-wider text-[#FCD34D] hover:bg-white/5 transition-colors"
                  >
                    <Calendar size={13} />
                    {lang === 'es' ? 'Horario del mes' : lang === 'ar' ? 'جدول الشهر' : 'Monthly timetable'}
                  </button>
                </section>
              </div>

              <div className="space-y-4">
                {/* Prayer Tracker widget — hideable from Settings */}
                {settings.showPrayerTracker && (
                <div className="bg-[#022C22]/70 backdrop-blur-xl border border-white/10 rounded-3xl p-5 shadow-xl">
                  <button
                    onClick={() => setShowTracker(true)}
                    className="w-full flex items-center justify-between mb-4 group"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-[#FCD34D]/10 border border-[#FCD34D]/25 flex items-center justify-center">
                        {accountable ? <Flame size={16} className="text-[#FCD34D]" /> : <Star size={16} className="text-[#FCD34D] fill-[#FCD34D]/30" />}
                      </div>
                      <div className="text-left">
                        <p className="text-xs font-bold text-white">
                          {TRACKER_T[lang]?.title || TRACKER_T.en.title}
                        </p>
                        <p className="text-[10px] text-[#A7F3D0]/60">
                          {streak} {accountable ? (TRACKER_T[lang]?.streak || TRACKER_T.en.streak) : (TRACKER_T[lang]?.kidStreak || TRACKER_T.en.kidStreak)}
                        </p>
                      </div>
                    </div>
                    <ChevronRight size={18} className="text-[#A7F3D0]/40 group-hover:text-[#FCD34D] transition-colors" />
                  </button>
                  <div className="grid grid-cols-5 gap-2">
                    {OBLIGATORY_PRAYERS.map(p => {
                      const st = trackerToday[p];
                      return (
                        <button
                          key={p}
                          onClick={() => {
                            const cur = trackerToday[p];
                            if (!accountable) {
                              setStatus(todayKey, p, cur === 'prayed' ? null : 'prayed');
                            } else {
                              setStatus(todayKey, p, cur === undefined ? 'prayed' : cur === 'prayed' ? 'missed' : null);
                            }
                          }}
                          className="flex flex-col items-center gap-1.5 group"
                        >
                          <div className={`w-full aspect-square rounded-xl border flex items-center justify-center transition-all active:scale-90 ${
                            st === 'prayed'
                              ? 'bg-[#059669] border-[#10B981] shadow-md shadow-[#059669]/20'
                              : st === 'missed'
                              ? 'bg-red-500/15 border-red-500/40'
                              : 'bg-white/[0.02] border-white/10 group-hover:border-white/25'
                          }`}>
                            {st === 'prayed'
                              ? <Check size={15} className="text-white" strokeWidth={3} />
                              : st === 'missed'
                              ? <X size={13} className="text-red-300" strokeWidth={3} />
                              : <div className="w-1.5 h-1.5 rounded-full bg-white/20" />}
                          </div>
                          <span className={`text-[8px] font-bold ${st === 'prayed' ? 'text-[#FCD34D]' : 'text-[#A7F3D0]/60'}`}>
                            {PRAYER_NAMES[lang]?.[p] || p}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                )}

                {/* Islamic Dates Countdown */}
                {islamicCountdowns.length > 0 && (
                  <div className="grid grid-cols-2 gap-3">
                    {islamicCountdowns.map(ev => (
                      <div key={ev.label} className="bg-[#022C22]/70 backdrop-blur-xl border border-white/10 rounded-2xl p-4 text-center">
                        <div className="text-2xl mb-1">{ev.emoji}</div>
                        <div className="text-[10px] font-bold text-[#FCD34D] uppercase tracking-wider">
                          {lang === 'ar' ? ev.labelAr : lang === 'es' ? ev.labelEs : ev.label}
                        </div>
                        <div className="text-xl font-bold text-white mt-1 tabular-nums">{ev.daysUntil}</div>
                        <div className="text-[9px] text-[#A7F3D0]/60 uppercase tracking-wider">
                          {lang === 'ar' ? 'يوم' : lang === 'es' ? 'días' : 'days'}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Dua of the Day */}
                {dailyDua && (
                  <div className="bg-[#022C22]/70 backdrop-blur-xl border border-white/10 rounded-3xl p-5 shadow-xl">
                    <div className="flex items-center gap-2 mb-3">
                      <Quote size={14} className="text-[#FCD34D]" />
                      <span className="text-[10px] font-extrabold text-[#FCD34D] uppercase tracking-widest">
                        {lang === 'ar' ? 'دعاء اليوم' : lang === 'es' ? 'Dua del Día' : 'Dua of the Day'}
                      </span>
                    </div>
                    <p className="text-xs text-[#A7F3D0]/80 font-semibold mb-3 truncate">{dailyDua.title}</p>
                    <p className="font-arabic text-base text-white leading-loose text-right" dir="rtl">
                      {dailyDua.arabic}
                    </p>
                    {dailyDua.transliteration && (
                      <p className="text-[11px] text-[#A7F3D0]/60 italic mt-2 leading-relaxed">
                        {dailyDua.transliteration}
                      </p>
                    )}
                    <p className="text-xs text-[#A7F3D0]/90 mt-2 leading-relaxed border-t border-white/5 pt-2">
                      {dailyDua.translation}
                    </p>
                    {dailyDua.reference && (
                      <p className="text-[9px] text-[#A7F3D0]/40 mt-1.5 font-semibold">{dailyDua.reference}</p>
                    )}
                  </div>
                )}

              </div>
            </div>

            {/* Explore — compact icon grid, like a home screen */}
            <section>
              <h3 className="text-[11px] font-bold text-white/60 uppercase tracking-[0.16em] mb-3 px-1">{t.exploreTitle}</h3>
              <div className="grid grid-cols-4 gap-x-2 gap-y-4">
                {exploreItems.map(item => (
                  <button key={item.id} onClick={item.onClick} className="group flex flex-col items-center gap-2 text-center">
                    <span className={`relative w-[60px] h-[60px] rounded-[20px] bg-gradient-to-b ${item.tint} border border-white/10 flex items-center justify-center shadow-lg group-active:scale-90 group-hover:-translate-y-0.5 transition`}>
                      {item.icon}
                      {item.badge && (
                        <span className="absolute -top-1.5 -right-1.5 text-[9px] font-bold tabular-nums bg-[#FCD34D] text-[#022C22] px-1.5 py-0.5 rounded-full">{item.badge}</span>
                      )}
                    </span>
                    <span className="text-[11px] leading-tight font-semibold text-white/85 line-clamp-2 px-0.5">{item.label}</span>
                  </button>
                ))}
              </div>
            </section>
          </div>
        )}
      </div>

      {/* Overlays / Modal Screens */}
      <Suspense fallback={null}>
        <AnimatePresence>
          {showNamesOfAllah && <NamesOfAllahScreen key="names" onClose={() => setShowNamesOfAllah(false)} />}
          {showHijriCalendar && <HijriCalendarScreen key="calendar" onClose={() => setShowHijriCalendar(false)} />}
          {showHajjUmrah && <HajjUmrahScreen key="hajj" onClose={() => setShowHajjUmrah(false)} />}
          {showTracker && <PrayerTrackerScreen key="tracker" onClose={() => setShowTracker(false)} />}
          {showAdhkar && <AdhkarScreen key="adhkar" onClose={() => setShowAdhkar(false)} />}
          {showMemorize && <MemorizeScreen key="memorize" onClose={() => setShowMemorize(false)} />}
          {showKhatmah && <KhatmahScreen key="khatmah" onClose={() => setShowKhatmah(false)} />}
          {showMonthly && <MonthlyTimetableScreen key="monthly" onClose={() => setShowMonthly(false)} />}
          {showLearn && <LearnPrayerScreen key="learn" onClose={() => setShowLearn(false)} />}
          {showCommunity && <CommunityScreen key="community" onClose={() => setShowCommunity(false)} />}
        </AnimatePresence>
      </Suspense>
    </div>
  );
}
