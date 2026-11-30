import React, { useEffect, useMemo, useState, Suspense, lazy } from 'react';
import { usePrayerData } from '../context/PrayerContext';
import { useSettings } from '../hooks/useSettings';
import { translations } from '../utils/translations';
import { MapPin, Loader2, X, Sparkles, Calendar, Compass, Bell, BellOff, Flame, Star, Check, ChevronRight, ChevronLeft, Brain, Sun, Moon, Users, Settings as SettingsIcon, GraduationCap } from 'lucide-react';
import { cleanTime, formatPrayerTime, hijriMonthName, toMinutes } from '../utils/prayerTime';
import { SunPath } from '../components/SunPath';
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
  const { settings, updateSetting, notificationPermission, requestNotificationPermission } = useSettings();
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

  const gregorianLine = now.toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' });
  const hijriLine = prayerData ? `${hijriDay} ${hijriMonthName(hijriMonthNum, lang)} ${hijriYear}` : '';
  const nextFmt = nextPrayer ? fmt(nextPrayer.time) : null;
  const hh = Math.floor(countdownSeconds / 3600);
  const mm = Math.floor((countdownSeconds % 3600) / 60);
  const ss = countdownSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  const countdownText = hh > 0 ? `${hh} h ${pad(mm)} min` : mm >= 10 ? `${mm} min` : `${mm}:${pad(ss)}`;

  const exploreItems = [
    { id: 'adhkar', label: lang === 'ar' ? 'الأذكار' : 'Adhkar', icon: <Sun size={20} />, onClick: () => setShowAdhkar(true) },
    { id: 'names', label: t.namesOfAllahTitle, icon: <Sparkles size={20} />, onClick: () => setShowNamesOfAllah(true) },
    { id: 'calendar', label: t.calendarTitle, icon: <Calendar size={20} />, onClick: () => setShowHijriCalendar(true) },
    { id: 'khatmah', label: lang === 'es' ? 'Khatmah' : lang === 'ar' ? 'الختمة' : 'Khatmah', icon: <BookMarked size={20} />, onClick: () => setShowKhatmah(true),
      badge: settings.khatmahActive ? `${Math.round(((settings.khatmahPagesRead || 0) / 604) * 100)}%` : undefined },
    { id: 'memorize', label: MEMORIZE_T[lang]?.title || MEMORIZE_T.en.title, icon: <Brain size={20} />, onClick: () => setShowMemorize(true) },
    { id: 'hajj', label: t.hajjUmrahTitle, icon: <Compass size={20} />, onClick: () => setShowHajjUmrah(true) },
    ...(settings.showLearnOnHome ? [{ id: 'learn', label: LEARN_T[lang]?.title || LEARN_T.en.title, icon: <GraduationCap size={20} />, onClick: () => setShowLearn(true) }] : []),
    { id: 'community', label: COMMUNITY_T[lang]?.title || COMMUNITY_T.en.title, icon: <Users size={20} />, onClick: () => setShowCommunity(true) },
  ];

  return (
    <div className="flex flex-col min-h-full font-sans text-fg pb-24">
      {/* Header: greeting, place and dates — settings one tap away */}
      <header className="pt-safe px-5 pb-2 flex items-center justify-between gap-3">
        <button
          onClick={onOpenSettings}
          className="min-w-0 flex items-center gap-1.5 text-sage text-[13px] hover:text-fg transition-colors"
        >
          <MapPin size={13} className="shrink-0" />
          <span className="truncate">{resolvedCityName || (loading ? t.locating : t.defaultLocation)}</span>
        </button>
        {onOpenSettings && (
          <button
            onClick={onOpenSettings}
            aria-label={t.tabSettings}
            className="lg:hidden w-9 h-9 shrink-0 rounded-full flex items-center justify-center text-sage hover:text-fg hover:bg-white/5 active:scale-95 transition"
          >
            <SettingsIcon size={19} />
          </button>
        )}
      </header>

      <div className="px-5">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 bg-white/[0.02] backdrop-blur border border-white/5 rounded-3xl">
            <Loader2 className="animate-spin mb-3 text-gold" size={30} />
            <p className="text-xs font-bold text-sage opacity-70">{t.locating}</p>
          </div>
        ) : error && error.includes('Fallback') ? (
          <div className="bg-yellow-500/10 border border-yellow-500/20 px-4 py-2.5 rounded-2xl text-center text-xs text-gold font-semibold mb-4">
            {error}
          </div>
        ) : error ? (
          <div className="bg-red-500/10 p-4 rounded-3xl border border-red-500/20 text-center mb-4">
            <p className="text-xs text-red-300 font-bold">{error}</p>
          </div>
        ) : null}

        {!loading && prayerData && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
              <div className="space-y-8">
                {/* Next prayer */}
                <section className="pt-2">
                  <p className="text-[13px] text-sage">
                    {gregorianLine.charAt(0).toUpperCase() + gregorianLine.slice(1)} · {hijriLine}
                  </p>
                  <div className="mt-5 flex items-end justify-between gap-4">
                    <div>
                      <p className="text-[13px] text-sage">{t.nextPrayer}</p>
                      <h2 className="text-[44px] leading-[1.05] font-semibold tracking-tight text-fg">
                        {PRAYER_NAMES[lang]?.[nextPrayer?.name ?? ''] || nextPrayer?.name}
                      </h2>
                    </div>
                    {lang !== 'ar' && (
                      <p className="font-arabic text-3xl text-gold pb-1">{ARABIC_PRAYER_NAMES[nextPrayer?.name ?? ''] ?? ''}</p>
                    )}
                  </div>
                  <p className="mt-2 text-[17px] text-fg/75 tabular-nums">
                    {t.inTime} <span className="text-fg font-medium">{countdownText}</span>
                    {nextFmt && <> · {nextFmt.time}{nextFmt.suffix && ` ${nextFmt.suffix}`}</>}
                  </p>
                  <div className="mt-4 -mx-1 max-w-[440px]">
                    <SunPath
                      fajr={toMinutes(prayerData.timings.Fajr)}
                      sunrise={toMinutes(prayerData.timings.Sunrise)}
                      maghrib={toMinutes(prayerData.timings.Maghrib)}
                      isha={toMinutes(prayerData.timings.Isha)}
                      markers={mainPrayers.map(p => ({ name: p.name, minutes: toMinutes(p.time) }))}
                      nowMinutes={nowMinutes + now.getSeconds() / 60}
                      nextName={nextPrayer?.name ?? null}
                      nextLabel={PRAYER_NAMES[lang]?.[nextPrayer?.name ?? ''] || nextPrayer?.name || ''}
                    />
                  </div>
                </section>

                {/* Tomorrow Fasting Alert (Software Update style) */}
                <AnimatePresence>
                  {showTomorrowFastBanner && tomorrowFast && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95, y: -10 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95, y: -10 }}
                      className="bg-[#0b1c18]/90 backdrop-blur-xl border-2 border-gold/35 rounded-3xl p-5 relative overflow-hidden shadow-lg"
                    >
                      {/* Glowing golden border accent effect */}
                      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-gold via-emerald-500 to-gold" />
                      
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
                            <h3 className="font-bold text-white text-base leading-snug mt-1.5">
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
                                  ? 'bg-emerald-800/35 border border-emerald-500/40 text-emerald-300'
                                  : 'bg-gold text-ink border border-gold hover:bg-[#fcd960]'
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
                              className="px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white/70 hover:text-white text-xs font-bold transition-all cursor-pointer"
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
                      className="bg-white/[0.04] backdrop-blur-xl rounded-3xl border border-gold/20 p-5 relative overflow-hidden shadow-xl"
                    >
                      <button
                        onClick={() => setDismissedDay(`${hijriDay}-${hijriMonthNum}`)}
                        className="absolute top-3.5 right-3.5 text-sage opacity-50 hover:opacity-100 transition-opacity"
                      >
                        <X size={15} />
                      </button>
                      <div className="flex items-start gap-3">
                        <span className="text-3xl filter drop-shadow">{activeDayEvent.emoji}</span>
                        <div className="flex-1 pr-4">
                          <div className="flex items-center gap-2 flex-wrap mb-1.5">
                            <span className="text-[11px] font-semibold text-ink bg-gold px-2.5 py-0.5 rounded-full">
                              {islamicDayInfo.upcoming && !islamicDayInfo.today
                                ? (lang === 'es' ? `En ${islamicDayInfo.upcoming.daysUntil} días` : `In ${islamicDayInfo.upcoming.daysUntil} days`)
                                : (lang === 'es' ? 'Hoy' : 'Today')}
                            </span>
                          </div>
                          <h3 className="font-bold text-white text-base leading-tight">{activeDayEvent.name}</h3>
                          <p className="text-sage font-arabic text-sm mt-0.5">{activeDayEvent.nameAr}</p>
                          <p className="text-xs text-sage opacity-80 mt-2 leading-relaxed">{activeDayEvent.recommendation}</p>
                          
                          {activeDayEvent.duas[0] && (
                            <div className="mt-3.5 bg-black/25 rounded-2xl p-3.5 border border-white/5">
                              <p className="text-base font-arabic text-white leading-loose text-right" dir="rtl">
                                {activeDayEvent.duas[0].arabic}
                              </p>
                              <p className="text-[11px] text-sage/80 italic mt-2 leading-relaxed">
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
                  <div className={`rounded-3xl p-5 shadow-lg relative overflow-hidden border ${
                    ramadanCountdown.mode === 'iftar'
                      ? 'bg-gradient-to-br from-amber-500/15 via-orange-500/10 to-transparent border-amber-500/30'
                      : 'bg-gradient-to-br from-indigo-500/15 via-violet-500/10 to-transparent border-indigo-400/30'}`}>
                    <div className="flex items-center justify-between relative">
                      <div className="flex items-center gap-3">
                        <span className="text-3xl">{ramadanCountdown.mode === 'iftar' ? '🌅' : '🌙'}</span>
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
                      <p className="text-2xl tabular-nums font-bold text-white tabular-nums">
                        {formatCountdown(Math.max(0, ramadanCountdown.seconds))}
                      </p>
                    </div>
                  </div>
                )}


                {/* Schedule */}
                <section>
                  <div className="flex items-center justify-between mb-2">
                    <button
                      onClick={() => setDayOffset(0)}
                      className="text-left"
                      title={t.todaysSchedule}
                    >
                      <span className="text-[15px] font-semibold text-fg">{dayLabel}</span>
                      {viewData && (
                        <span className="ml-2 text-[13px] text-sage">
                          {viewData.date.hijri.day} {hijriMonthName(viewData.date.hijri.month.number, lang)}
                        </span>
                      )}
                    </button>
                    <div className="flex items-center">
                      <button
                        onClick={() => setDayOffset(o => o - 1)}
                        aria-label="Previous day"
                        className="w-9 h-9 rounded-full flex items-center justify-center text-sage hover:text-fg hover:bg-white/5 transition"
                      >
                        <ChevronLeft size={18} className="rtl:rotate-180" />
                      </button>
                      <button
                        onClick={() => setDayOffset(o => o + 1)}
                        aria-label="Next day"
                        className="w-9 h-9 rounded-full flex items-center justify-center text-sage hover:text-fg hover:bg-white/5 transition"
                      >
                        <ChevronRight size={18} className="rtl:rotate-180" />
                      </button>
                    </div>
                  </div>

                  {!viewData ? (
                    <div className="py-10 flex justify-center text-xs text-sage/60 rounded-2xl bg-white/[0.04]">
                      {dayLoading ? <Loader2 className="animate-spin text-gold" size={22} /> : error || '—'}
                    </div>
                  ) : (
                    <ul className="rounded-2xl bg-white/[0.04] divide-y divide-white/[0.06] overflow-hidden">
                      {viewPrayers.map(prayer => {
                        const isToday = dayOffset === 0;
                        const isNext = isToday && !nextIsTomorrow && nextPrayer?.name === prayer.name;
                        const passed = (isToday && toMinutes(prayer.time) <= nowMinutes) || dayOffset < 0;
                        const astro = !isMain(prayer.name);
                        const notifOn = !astro && !!settings[prayer.name as 'Fajr'];
                        const f = fmt(prayer.time);
                        const tone = isNext ? 'text-gold' : astro ? 'text-sage' : passed ? 'text-fg/45' : 'text-fg';
                        return (
                          <li key={prayer.name} className={`flex items-center gap-3 pl-4 pr-1 min-h-[52px] ${isNext ? 'bg-gold/[0.07]' : ''}`}>
                            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isNext ? 'bg-gold' : 'bg-transparent'}`} />
                            <div className="flex-1 min-w-0 flex items-baseline gap-2">
                              <span className={`text-[16px] ${isNext ? 'font-semibold' : 'font-medium'} ${tone}`}>
                                {PRAYER_NAMES[lang]?.[prayer.name] || prayer.name}
                              </span>
                              {lang !== 'ar' && !astro && (
                                <span className="font-arabic text-[13px] text-sage/60">{ARABIC_PRAYER_NAMES[prayer.name]}</span>
                              )}
                              {settings.showRakats && RAKAT_MAP[prayer.name] && (
                                <span className="text-[12px] text-sage/60 tabular-nums">· {RAKAT_MAP[prayer.name]} {lang === 'es' ? 'rak.' : lang === 'ar' ? 'ركعات' : 'rak.'}</span>
                              )}
                            </div>
                            <span className={`tabular-nums text-[16px] ${isNext ? 'font-semibold' : ''} ${tone}`}>
                              {f.time}{f.suffix && <span className="text-xs ml-1 opacity-70">{f.suffix}</span>}
                            </span>
                            {astro ? (
                              <span className="w-11 h-11 flex items-center justify-center">
                                {prayer.name === 'Sunrise' ? <Sun size={15} className="text-sage/50" /> : <Moon size={15} className="text-sage/50" />}
                              </span>
                            ) : (
                              <button
                                onClick={() => toggleNotif(prayer.name)}
                                aria-pressed={notifOn}
                                aria-label={`${PRAYER_NAMES[lang]?.[prayer.name] || prayer.name}: ${notifOn ? 'notifications on' : 'notifications off'}`}
                                className={`w-11 h-11 rounded-full flex items-center justify-center transition active:scale-90 hover:bg-white/5 ${
                                  notifOn ? (isNext ? 'text-gold' : 'text-sage') : 'text-white/20'
                                }`}
                              >
                                {notifOn ? <Bell size={16} /> : <BellOff size={16} />}
                              </button>
                            )}
                          </li>
                        );
                      })}
                      {viewData.timings?.Lastthird && (
                        <li className="flex items-center gap-3 pl-4 pr-1 min-h-[52px]">
                          <span className="w-1.5 h-1.5 shrink-0" />
                          <div className="flex-1 flex items-baseline gap-2">
                            <span className="text-[16px] font-medium text-sage/70">Tahajjud</span>
                            <span className="text-[12px] text-sage/60">
                              {lang === 'es' ? 'último tercio' : lang === 'ar' ? 'الثلث الأخير' : 'last third'}
                            </span>
                          </div>
                          <span className="tabular-nums text-[16px] text-sage/70">
                            {fmt(viewData.timings.Lastthird).time}
                            {fmt(viewData.timings.Lastthird).suffix && <span className="text-xs ml-1 opacity-70">{fmt(viewData.timings.Lastthird).suffix}</span>}
                          </span>
                          <span className="w-11 h-11 flex items-center justify-center"><Moon size={15} className="text-sage/50" /></span>
                        </li>
                      )}
                    </ul>
                  )}

                  <button
                    onClick={() => setShowMonthly(true)}
                    className="mt-1 w-full flex items-center justify-between px-4 min-h-[48px] text-[15px] text-gold hover:text-fg transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <Calendar size={15} />
                      {lang === 'es' ? 'Horario del mes' : lang === 'ar' ? 'جدول الشهر' : 'Monthly timetable'}
                    </span>
                    <ChevronRight size={16} className="text-sage/50 rtl:rotate-180" />
                  </button>
                </section>
              </div>

              <div className="space-y-8">
                {/* Prayer Tracker widget — hideable from Settings */}
                {settings.showPrayerTracker && (
                <section>
                  <button
                    onClick={() => setShowTracker(true)}
                    className="w-full flex items-center justify-between mb-2 group"
                  >
                    <span className="text-[15px] font-semibold text-fg">{TRACKER_T[lang]?.title || TRACKER_T.en.title}</span>
                    <span className="flex items-center gap-1 text-[13px] text-sage group-hover:text-fg transition-colors">
                      {accountable ? <Flame size={14} className="text-gold" /> : <Star size={14} className="text-gold" />}
                      {streak} {accountable ? (TRACKER_T[lang]?.streak || TRACKER_T.en.streak) : (TRACKER_T[lang]?.kidStreak || TRACKER_T.en.kidStreak)}
                      <ChevronRight size={15} className="text-sage/50 rtl:rotate-180" />
                    </span>
                  </button>
                  <div className="rounded-2xl bg-white/[0.04] px-3 py-4">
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
                          <div className={`w-11 h-11 rounded-full border flex items-center justify-center transition-all active:scale-90 ${
                            st === 'prayed'
                              ? 'bg-gold border-gold'
                              : st === 'missed'
                              ? 'border-red-400/50'
                              : 'border-white/15 group-hover:border-white/30'
                          }`}>
                            {st === 'prayed'
                              ? <Check size={18} className="text-ink" strokeWidth={2.5} />
                              : st === 'missed'
                              ? <X size={16} className="text-red-300" strokeWidth={2.5} />
                              : null}
                          </div>
                          <span className={`text-[12px] ${st === 'prayed' ? 'text-fg' : 'text-sage/70'}`}>
                            {PRAYER_NAMES[lang]?.[p] || p}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  </div>
                </section>
                )}

                {/* Islamic Dates Countdown */}
                {islamicCountdowns.length > 0 && (
                  <div className="grid grid-cols-2 gap-3">
                    {islamicCountdowns.map(ev => (
                      <div key={ev.label} className="bg-ink/70 backdrop-blur-xl border border-white/10 rounded-2xl p-4 text-center">
                        <div className="text-2xl mb-1">{ev.emoji}</div>
                        <div className="text-xs font-bold text-gold">
                          {lang === 'ar' ? ev.labelAr : lang === 'es' ? ev.labelEs : ev.label}
                        </div>
                        <div className="text-xl font-bold text-white mt-1 tabular-nums">{ev.daysUntil}</div>
                        <div className="text-[11px] text-sage/60">
                          {lang === 'ar' ? 'يوم' : lang === 'es' ? 'días' : 'days'}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Dua of the Day */}
                {dailyDua && (
                  <section>
                    <p className="text-[15px] font-semibold text-fg mb-2">
                      {lang === 'ar' ? 'دعاء اليوم' : lang === 'es' ? 'Dua del día' : 'Dua of the day'}
                    </p>
                    <div className="rounded-2xl bg-white/[0.04] p-5">
                    <p className="text-[13px] text-gold mb-3">{dailyDua.title}</p>
                    <p className="font-arabic text-xl text-fg leading-loose text-right" dir="rtl">
                      {dailyDua.arabic}
                    </p>
                    {dailyDua.transliteration && (
                      <p className="text-[11px] text-sage/60 italic mt-2 leading-relaxed">
                        {dailyDua.transliteration}
                      </p>
                    )}
                    <p className="text-[15px] text-fg/85 mt-3 leading-relaxed">
                      {dailyDua.translation}
                    </p>
                    {dailyDua.reference && (
                      <p className="text-[12px] text-sage/60 mt-2">{dailyDua.reference}</p>
                    )}
                    </div>
                  </section>
                )}

              </div>
            </div>

            {/* Explore — compact icon grid, like a home screen */}
            <section>
              <h3 className="text-[15px] font-semibold text-fg mb-3">{t.exploreTitle}</h3>
              <div className="grid grid-cols-4 gap-x-2 gap-y-4">
                {exploreItems.map(item => (
                  <button key={item.id} onClick={item.onClick} className="group flex flex-col items-center gap-2 text-center">
                    <span className="relative w-[58px] h-[58px] rounded-[18px] bg-white/[0.05] text-gold flex items-center justify-center group-active:scale-90 group-hover:bg-white/[0.08] transition">
                      {item.icon}
                      {item.badge && (
                        <span className="absolute -top-1.5 -right-1.5 text-[11px] font-bold tabular-nums bg-gold text-ink px-1.5 py-0.5 rounded-full">{item.badge}</span>
                      )}
                    </span>
                    <span className="text-[12px] leading-tight text-fg/80 line-clamp-2 px-0.5">{item.label}</span>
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
