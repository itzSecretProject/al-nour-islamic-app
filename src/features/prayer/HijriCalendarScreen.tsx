import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ChevronLeft, ChevronRight, Bell, BellOff, CalendarDays, CalendarHeart,
  UtensilsCrossed, HandHeart, CornerUpLeft,
} from 'lucide-react';
import { useSettings } from '../settings/useSettings';
import { translations } from '../../shared/translations';
import { ScreenHeader, ui } from '../../shared/ScreenHeader';
import { useScrollLock } from '../../shared/useScrollLock';
import { getIslamicDayInfo } from './islamicDays';

const hijriFormatter = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', {
  day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC',
});

/** Gregorian → Hijri (Umm al-Qura), using the browser's Islamic calendar. */
export function g2h(gYear: number, gMonth: number, gDay: number): { day: number; month: number; year: number } {
  const parts = hijriFormatter.formatToParts(new Date(Date.UTC(gYear, gMonth - 1, gDay, 12)));
  const get = (type: string) => parseInt(parts.find(p => p.type === type)?.value || '0', 10);
  return { day: get('day'), month: get('month'), year: get('year') };
}

const HIJRI_MONTHS: Record<'es' | 'en' | 'ar', string[]> = {
  es: ["", "Muharram", "Safar", "Rabi' al-Awwal", "Rabi' al-Thani", "Jumada al-Awwal", "Jumada al-Thani", "Rajab", "Sha'ban", "Ramadán", "Shawwal", "Dhu al-Qi'dah", "Dhu al-Hijjah"],
  en: ["", "Muharram", "Safar", "Rabi' al-Awwal", "Rabi' al-Thani", "Jumada al-Awwal", "Jumada al-Thani", "Rajab", "Sha'ban", "Ramadan", "Shawwal", "Dhu al-Qi'dah", "Dhu al-Hijjah"],
  ar: ["", "محرم", "صفر", "ربيع الأول", "ربيع الآخر", "جمادى الأولى", "جمادى الآخرة", "رجب", "شعبان", "رمضان", "شوال", "ذو القعدة", "ذو الحجة"],
};

const L: Record<string, {
  title: string; greg: string; hijri: string; today: string; prev: string; next: string;
  fastLegend: string; eventLegend: string; ramadan: string; ah: string;
  recommendedFast: string; ramadanTitle: string; specialDate: string; recommendedAction: string;
  noEvents: string; noEventsDesc: string;
}> = {
  en: { title: 'Hijri Calendar', greg: 'Gregorian', hijri: 'Hijri', today: 'Today', prev: 'Previous month', next: 'Next month', fastLegend: 'Recommended fast', eventLegend: 'Special day', ramadan: 'Ramadan', ah: 'AH', recommendedFast: 'Recommended fast (Sunnah)', ramadanTitle: 'Holy month of Ramadan', specialDate: 'Special day', recommendedAction: 'Recommended action', noEvents: 'No special events', noEventsDesc: 'There are no voluntary fasts or historical events on this day.' },
  es: { title: 'Calendario Hégira', greg: 'Gregoriano', hijri: 'Hégira', today: 'Hoy', prev: 'Mes anterior', next: 'Mes siguiente', fastLegend: 'Ayuno recomendado', eventLegend: 'Fecha especial', ramadan: 'Ramadán', ah: 'H', recommendedFast: 'Ayuno recomendado (Sunnah)', ramadanTitle: 'Mes sagrado de Ramadán', specialDate: 'Fecha especial', recommendedAction: 'Práctica recomendada', noEvents: 'Sin eventos especiales', noEventsDesc: 'No hay ayunos recomendados ni festividades en este día.' },
  ar: { title: 'التقويم الهجري', greg: 'ميلادي', hijri: 'هجري', today: 'اليوم', prev: 'الشهر السابق', next: 'الشهر التالي', fastLegend: 'صيام مستحب', eventLegend: 'يوم مميز', ramadan: 'رمضان', ah: 'هـ', recommendedFast: 'صيام مستحب (سنة)', ramadanTitle: 'شهر رمضان المبارك', specialDate: 'يوم مميز', recommendedAction: 'العمل المستحب', noEvents: 'لا مناسبات خاصة', noEventsDesc: 'لا يوجد صيام تطوع أو مناسبة في هذا اليوم.' },
  fr: { title: 'Calendrier hégirien', greg: 'Grégorien', hijri: 'Hégirien', today: 'Aujourd’hui', prev: 'Mois précédent', next: 'Mois suivant', fastLegend: 'Jeûne recommandé', eventLegend: 'Jour spécial', ramadan: 'Ramadan', ah: 'H', recommendedFast: 'Jeûne recommandé (Sunna)', ramadanTitle: 'Mois sacré du Ramadan', specialDate: 'Jour spécial', recommendedAction: 'Action recommandée', noEvents: 'Aucun événement', noEventsDesc: 'Aucun jeûne surérogatoire ni événement ce jour-là.' },
  de: { title: 'Hidschri-Kalender', greg: 'Gregorianisch', hijri: 'Hidschri', today: 'Heute', prev: 'Vorheriger Monat', next: 'Nächster Monat', fastLegend: 'Empfohlenes Fasten', eventLegend: 'Besonderer Tag', ramadan: 'Ramadan', ah: 'n. H.', recommendedFast: 'Empfohlenes Fasten (Sunna)', ramadanTitle: 'Heiliger Monat Ramadan', specialDate: 'Besonderer Tag', recommendedAction: 'Empfohlene Handlung', noEvents: 'Keine besonderen Ereignisse', noEventsDesc: 'An diesem Tag gibt es kein freiwilliges Fasten und kein Ereignis.' },
  tr: { title: 'Hicri Takvim', greg: 'Miladi', hijri: 'Hicri', today: 'Bugün', prev: 'Önceki ay', next: 'Sonraki ay', fastLegend: 'Tavsiye edilen oruç', eventLegend: 'Özel gün', ramadan: 'Ramazan', ah: 'H', recommendedFast: 'Tavsiye edilen oruç (Sünnet)', ramadanTitle: 'Mübarek Ramazan ayı', specialDate: 'Özel gün', recommendedAction: 'Tavsiye edilen amel', noEvents: 'Özel gün yok', noEventsDesc: 'Bu gün için nafile oruç veya özel bir gün yok.' },
  pt: { title: 'Calendário Hijri', greg: 'Gregoriano', hijri: 'Hijri', today: 'Hoje', prev: 'Mês anterior', next: 'Próximo mês', fastLegend: 'Jejum recomendado', eventLegend: 'Dia especial', ramadan: 'Ramadã', ah: 'H', recommendedFast: 'Jejum recomendado (Sunnah)', ramadanTitle: 'Mês sagrado do Ramadã', specialDate: 'Dia especial', recommendedAction: 'Prática recomendada', noEvents: 'Sem eventos especiais', noEventsDesc: 'Não há jejuns voluntários nem eventos neste dia.' },
};

type View = 'greg' | 'hijri';
type DayCell = { date: Date; h: { day: number; month: number; year: number } };

const VIEW_KEY = 'alnour.calendarView';

const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const hOf = (d: Date) => g2h(d.getFullYear(), d.getMonth() + 1, d.getDate());
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// Days on which fasting is forbidden: Eid al-Fitr and Eid al-Adha + the days of Tashreeq.
const isForbiddenFast = (d: number, m: number) => (m === 10 && d === 1) || (m === 12 && d >= 10 && d <= 13);

// Specific (non-weekly) recommended fasts: Arafah, Tasu'a, Ashura, White Days.
const isSpecialFast = (d: number, m: number) => {
  if (m === 9 || isForbiddenFast(d, m)) return false;
  if (m === 12 && d === 9) return true;
  if (m === 1 && (d === 9 || d === 10)) return true;
  return d === 13 || d === 14 || d === 15;
};

/** All the days of the month containing `anchor`, Gregorian or Hijri. */
function buildMonth(anchor: Date, view: View): DayCell[] {
  if (view === 'greg') {
    const y = anchor.getFullYear();
    const m = anchor.getMonth();
    const len = new Date(y, m + 1, 0).getDate();
    return Array.from({ length: len }, (_, i) => {
      const date = new Date(y, m, i + 1);
      return { date, h: hOf(date) };
    });
  }
  const target = hOf(anchor);
  let start = anchor;
  for (let i = 0; i < 31; i++) {
    const prev = addDays(start, -1);
    if (hOf(prev).month !== target.month) break;
    start = prev;
  }
  const days: DayCell[] = [];
  for (let d = start, i = 0; i < 31; i++, d = addDays(d, 1)) {
    const h = hOf(d);
    if (h.month !== target.month) break;
    days.push({ date: d, h });
  }
  return days;
}

interface HijriCalendarScreenProps {
  onClose?: () => void; // omitted when shown as a tab
}

function ScrollLock() {
  useScrollLock();
  return null;
}

export function HijriCalendarScreen({ onClose }: HijriCalendarScreenProps) {
  const { settings, updateSetting } = useSettings();
  const lang = settings.language || 'es';
  const t = translations[lang] || translations.es;
  const l = L[lang] || L.en;
  const loc = `${lang}-u-nu-latn`;
  const hm = HIJRI_MONTHS[lang === 'es' || lang === 'ar' ? lang : 'en'];
  const rtl = typeof document !== 'undefined' && document.documentElement.dir === 'rtl';

  const today = useMemo(() => {
    const n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), n.getDate());
  }, []);

  const [view, setView] = useState<View>(() => {
    try { return localStorage.getItem(VIEW_KEY) === 'hijri' ? 'hijri' : 'greg'; } catch { return 'greg'; }
  });
  const [cursor, setCursor] = useState<Date>(today);
  const [selected, setSelected] = useState<Date>(today);
  const [dir, setDir] = useState(0);

  const days = useMemo(() => buildMonth(cursor, view), [cursor, view]);
  const first = days[0];
  const last = days[days.length - 1];
  const monthKey = `${view}-${first.date.toDateString()}`;
  const containsToday = days.some(d => sameDay(d.date, today));

  const getFastingReason = (d: number, m: number, gregDayIndex: number) => {
    if (m === 9) return null; // Ramadan (obligatory, handled separately)
    if (isForbiddenFast(d, m)) return null; // Eid / Tashreeq: fasting is not allowed

    // Day of Arafah
    if (m === 12 && d === 9) {
      return lang === 'es' ? 'Día de Arafah (Ayuno muy recomendado)' : 'Day of Arafah (Highly recommended)';
    }
    // Ashura & Tasua
    if (m === 1 && d === 9) {
      return lang === 'es' ? 'Día de Tasu\'a (Ayuno recomendado)' : 'Day of Tasu\'a (Recommended)';
    }
    if (m === 1 && d === 10) {
      return lang === 'es' ? 'Día de Ashura (Ayuno muy recomendado)' : 'Day of Ashura (Highly recommended)';
    }
    // Ayyam al-Bidh (White Days - 13, 14, 15 except 13th of Dhul-Hijjah)
    if ((d === 13 || d === 14 || d === 15) && !(m === 12 && d === 13)) {
      return lang === 'es' ? 'Día Blanco (Ayuno recomendado)' : 'White Day (Recommended)';
    }
    // Mondays and Thursdays
    if (gregDayIndex === 1) {
      return lang === 'es' ? 'Lunes (Ayuno de Sunnah)' : 'Monday (Sunnah Fast)';
    }
    if (gregDayIndex === 4) {
      return lang === 'es' ? 'Jueves (Ayuno de Sunnah)' : 'Thursday (Sunnah Fast)';
    }
    return null;
  };

  const fastingExplanation = (d: number, m: number) => {
    const es = lang === 'es';
    if (m === 12 && d === 9) {
      return es
        ? 'El Profeta ﷺ dijo que el ayuno del día de Arafah expía los pecados del año anterior y del siguiente (Muslim).'
        : 'The Prophet ﷺ said fasting the Day of Arafah expiates the sins of the previous year and the coming year (Muslim).';
    }
    if (m === 1 && (d === 9 || d === 10)) {
      return es
        ? 'El ayuno de Ashura expía los pecados del año anterior, y el Profeta ﷺ quiso ayunar también el día 9 (Muslim).'
        : 'Fasting Ashura expiates the sins of the previous year, and the Prophet ﷺ intended to fast the 9th as well (Muslim).';
    }
    if (d === 13 || d === 14 || d === 15) {
      return es
        ? 'El Profeta ﷺ solía ayunar en los Días Blancos (13, 14 y 15 de cada mes lunar) equiparándolo al ayuno continuo.'
        : 'The Prophet ﷺ used to fast on the White Days (13th, 14th, and 15th of each lunar month), comparing it to continuous fasting.';
    }
    return es
      ? 'El ayuno de lunes y jueves es una práctica establecida de la Sunnah del Profeta Muhammad ﷺ.'
      : 'Fasting on Mondays and Thursdays is a well-established practice from the Sunnah of the Prophet Muhammad ﷺ.';
  };

  // ---- navigation ----
  const showMonth = (anchor: Date, nextView: View, direction: number) => {
    const month = buildMonth(anchor, nextView);
    setDir(direction);
    setCursor(anchor);
    const todayCell = month.find(d => sameDay(d.date, today));
    setSelected(todayCell ? today : month[0].date);
  };

  const goMonth = (delta: 1 | -1) => {
    const anchor = view === 'greg'
      ? new Date(cursor.getFullYear(), cursor.getMonth() + delta, 1)
      : delta < 0 ? addDays(first.date, -1) : addDays(last.date, 1);
    showMonth(anchor, view, delta);
  };

  const goToday = () => showMonth(today, view, today < first.date ? -1 : 1);

  const switchView = (v: View) => {
    if (v === view) return;
    try { localStorage.setItem(VIEW_KEY, v); } catch { /* storage unavailable */ }
    setView(v);
    setDir(0);
    setCursor(selected); // keep the selected day visible in the new view
  };

  // ---- labels ----
  const hijriLabel = (h: { day: number; month: number; year: number }) =>
    lang === 'es' ? `${h.day} de ${hm[h.month]} de ${h.year} ${l.ah}` : `${h.day} ${hm[h.month]} ${h.year} ${l.ah}`;

  const gregTitle = cap(cursor.toLocaleDateString(loc, { month: 'long', year: 'numeric' }));
  const hijriRange = (() => {
    const a = first.h, b = last.h;
    const months = a.month === b.month ? hm[a.month] : `${hm[a.month]} – ${hm[b.month]}`;
    const years = a.year === b.year ? `${a.year}` : `${a.year}–${b.year}`;
    return `${months} ${years} ${l.ah}`;
  })();
  const gregRange = (() => {
    const a = first.date, b = last.date;
    const short = (d: Date) => cap(d.toLocaleDateString(loc, { month: 'short' }));
    if (a.getMonth() === b.getMonth()) return `${cap(a.toLocaleDateString(loc, { month: 'long' }))} ${a.getFullYear()}`;
    return a.getFullYear() === b.getFullYear()
      ? `${short(a)} – ${short(b)} ${b.getFullYear()}`
      : `${short(a)} ${a.getFullYear()} – ${short(b)} ${b.getFullYear()}`;
  })();
  const title = view === 'greg' ? gregTitle : `${hm[first.h.month]} ${first.h.year} ${l.ah}`;
  const subtitle = view === 'greg' ? hijriRange : gregRange;

  // Monday-first week; 2024-01-01 was a Monday.
  const weekdays = useMemo(
    () => Array.from({ length: 7 }, (_, i) =>
      cap(new Date(2024, 0, 1 + i).toLocaleDateString(loc, { weekday: 'short' }).replace('.', ''))),
    [loc],
  );
  const padding = (first.date.getDay() + 6) % 7;
  const monthHasRamadan = days.some(d => d.h.month === 9);

  // ---- selected day details ----
  const sh = hOf(selected);
  const info = getIslamicDayInfo(sh.day, sh.month);
  const fastingReason = getFastingReason(sh.day, sh.month, selected.getDay());
  const arabicHijri = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', {
    day: 'numeric', month: 'long', year: 'numeric',
  }).format(selected);

  const slide = {
    enter: (d: number) => ({ opacity: 0, x: (rtl ? -d : d) * 24 }),
    center: { opacity: 1, x: 0 },
    exit: (d: number) => ({ opacity: 0, x: (rtl ? d : -d) * 24 }),
  };

  const body = (
    <>
      <ScreenHeader
        title={l.title}
        onBack={onClose}
        right={
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => updateSetting('fastingReminders', !settings.fastingReminders)}
            aria-pressed={settings.fastingReminders}
            aria-label={t.fastingRemindersOpt}
            title={t.fastingRemindersOpt}
            className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors ${
              settings.fastingReminders ? 'bg-gold/10 text-gold' : 'text-sage hover:bg-fg/5'
            }`}
          >
            {settings.fastingReminders ? <Bell size={20} /> : <BellOff size={20} />}
          </motion.button>
        }
      />

      <div className="max-w-xl mx-auto px-4 pt-2 space-y-4">
        {/* View toggle + jump to today */}
        <div className="flex items-center gap-2">
          <div role="radiogroup" aria-label={l.title} className="flex-1 grid grid-cols-2 p-[3px] rounded-xl bg-fg/[0.06]">
            {(['greg', 'hijri'] as const).map(v => {
              const active = view === v;
              return (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => switchView(v)}
                  className={`relative h-10 rounded-[9px] text-[13px] font-semibold transition-colors ${active ? 'text-fg' : 'text-sage'}`}
                >
                  {active && (
                    <motion.span
                      layoutId="cal-view"
                      className="absolute inset-0 rounded-[9px] bg-surface shadow-sm"
                      transition={{ type: 'spring', stiffness: 500, damping: 38 }}
                    />
                  )}
                  <span className="relative">{v === 'greg' ? l.greg : l.hijri}</span>
                </button>
              );
            })}
          </div>
          <AnimatePresence initial={false}>
            {!containsToday && (
              <motion.button
                type="button"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                whileTap={{ scale: 0.96 }}
                onClick={goToday}
                className={`${ui.chip} h-11 px-4 flex items-center gap-1.5 text-[13px] font-semibold shrink-0`}
              >
                <CornerUpLeft size={16} />
                {l.today}
              </motion.button>
            )}
          </AnimatePresence>
        </div>

        {/* Month card */}
        <div className={`${ui.card} p-3`}>
          <div className="flex items-center gap-1 mb-2">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => goMonth(-1)}
              aria-label={l.prev}
              className="w-11 h-11 rounded-full flex items-center justify-center text-fg hover:bg-fg/5 shrink-0"
            >
              <ChevronLeft size={22} className="rtl:rotate-180" />
            </motion.button>
            <div className="flex-1 min-w-0 text-center" aria-live="polite">
              <h2 className="text-[17px] font-semibold text-fg truncate">{title}</h2>
              <p className="text-[13px] leading-snug text-gold">{subtitle}</p>
            </div>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => goMonth(1)}
              aria-label={l.next}
              className="w-11 h-11 rounded-full flex items-center justify-center text-fg hover:bg-fg/5 shrink-0"
            >
              <ChevronRight size={22} className="rtl:rotate-180" />
            </motion.button>
          </div>

          {/* Weekday header — Mon & Thu carry the weekly Sunnah fast marker */}
          <div className="grid grid-cols-7 text-center" aria-hidden>
            {weekdays.map((w, i) => (
              <div key={i} className="h-8 flex flex-col items-center justify-center">
                <span className="text-[12px] font-medium text-sage truncate max-w-full">{w}</span>
                <span className={`w-1 h-1 rounded-full mt-0.5 ${i === 0 || i === 3 ? 'bg-emerald-500' : 'bg-transparent'}`} />
              </div>
            ))}
          </div>

          {/* Day grid */}
          <div className="overflow-hidden">
            <AnimatePresence mode="wait" initial={false} custom={dir}>
              <motion.div
                key={monthKey}
                custom={dir}
                variants={slide}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.12}
                onDragEnd={(_, info) => {
                  const dx = rtl ? -info.offset.x : info.offset.x;
                  if (dx < -50) goMonth(1);
                  else if (dx > 50) goMonth(-1);
                }}
                className="grid grid-cols-7 gap-y-1 touch-pan-y"
              >
                {Array.from({ length: padding }).map((_, i) => <div key={`pad-${i}`} aria-hidden />)}
                {days.map(({ date, h }) => {
                  const isSelected = sameDay(date, selected);
                  const isToday = sameDay(date, today);
                  const isRamadan = h.month === 9;
                  const fast = isSpecialFast(h.day, h.month);
                  const event = getIslamicDayInfo(h.day, h.month).today !== null;
                  const num = view === 'greg' ? date.getDate() : h.day;
                  return (
                    <motion.button
                      key={date.toDateString()}
                      type="button"
                      aria-pressed={isSelected}
                      aria-current={isToday ? 'date' : undefined}
                      aria-label={`${date.toLocaleDateString(loc, { weekday: 'long', day: 'numeric', month: 'long' })} · ${hijriLabel(h)}`}
                      whileTap={{ scale: 0.96 }}
                      onClick={() => setSelected(date)}
                      className={`h-12 flex flex-col items-center justify-center rounded-xl ${isRamadan ? 'bg-gold/[0.07]' : ''}`}
                    >
                      <span
                        className={`w-9 h-9 flex items-center justify-center rounded-full text-[16px] tabular-nums transition-colors ${
                          isSelected
                            ? 'bg-accent text-white font-semibold'
                            : isToday
                            ? 'text-gold font-semibold ring-[1.5px] ring-gold/60'
                            : 'text-fg'
                        }`}
                      >
                        {num}
                      </span>
                      <span className="flex items-center gap-[3px] h-[5px] mt-[2px]">
                        {fast && <span className="w-[5px] h-[5px] rounded-full bg-emerald-500" />}
                        {event && <span className="w-[5px] h-[5px] rounded-full bg-gold" />}
                      </span>
                    </motion.button>
                  );
                })}
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-2 pt-3 px-1 border-t border-line text-[12px] text-sage">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />{l.fastLegend}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-gold" />{l.eventLegend}
            </span>
            {monthHasRamadan && (
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-gold/15" />{l.ramadan}
              </span>
            )}
          </div>
        </div>

        {/* Selected day */}
        <AnimatePresence mode="wait" initial={false}>
          <motion.section
            key={selected.toDateString()}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.2 }}
            className={`${ui.card} p-5`}
            aria-live="polite"
          >
            <p className="text-[13px] text-sage">{cap(selected.toLocaleDateString(loc, { weekday: 'long' }))}</p>
            <h3 className="text-[20px] font-semibold text-fg leading-tight mt-0.5">
              {selected.toLocaleDateString(loc, { day: 'numeric', month: 'long', year: 'numeric' })}
            </h3>
            <p className="text-[15px] font-medium text-gold mt-1">{hijriLabel(sh)}</p>
            {lang !== 'ar' && <p className="font-arabic text-[15px] text-sage w-fit" dir="rtl">{arabicHijri}</p>}

            <div className="mt-4 space-y-3">
              {sh.month === 9 && (
                <DetailCard icon={UtensilsCrossed} title={l.ramadanTitle}>
                  <p className="text-[13px] leading-relaxed text-sage mt-1">
                    {lang === 'es'
                      ? 'El ayuno diario es obligatorio para todos los musulmanes adultos sanos durante este mes bendito.'
                      : 'Daily fasting is obligatory for all healthy adult Muslims throughout this blessed month.'}
                  </p>
                </DetailCard>
              )}

              {fastingReason && (
                <DetailCard icon={UtensilsCrossed} tone="fast" title={l.recommendedFast}>
                  <p className="text-[14px] font-medium text-fg mt-1">{fastingReason}</p>
                  <p className="text-[13px] leading-relaxed text-sage mt-1">{fastingExplanation(sh.day, sh.month)}</p>
                </DetailCard>
              )}

              {info.today && (
                <DetailCard icon={CalendarHeart} title={lang === 'ar' ? info.today.nameAr : info.today.name} eyebrow={l.specialDate}>
                  {lang !== 'ar' && (
                    <p className="font-arabic text-[16px] text-gold mt-0.5 w-fit" dir="rtl">{info.today.nameAr}</p>
                  )}
                  <p className="text-[14px] leading-relaxed text-fg mt-1.5">{info.today.description}</p>
                  {info.today.recommendation && (
                    <div className="mt-3 pt-3 border-t border-line flex gap-2">
                      <HandHeart size={16} className="text-gold shrink-0 mt-0.5" />
                      <div>
                        <p className="text-[13px] font-semibold text-fg">{l.recommendedAction}</p>
                        <p className="text-[13px] leading-relaxed text-sage mt-0.5">{info.today.recommendation}</p>
                      </div>
                    </div>
                  )}
                </DetailCard>
              )}

              {!fastingReason && !info.today && sh.month !== 9 && (
                <div className="text-center py-6">
                  <span className="mx-auto w-11 h-11 rounded-2xl bg-fg/[0.05] text-sage flex items-center justify-center mb-2">
                    <CalendarDays size={20} />
                  </span>
                  <p className="text-[15px] font-semibold text-fg">{l.noEvents}</p>
                  <p className="text-[13px] text-sage mt-1 leading-relaxed max-w-[260px] mx-auto">{l.noEventsDesc}</p>
                </div>
              )}
            </div>
          </motion.section>
        </AnimatePresence>
      </div>
    </>
  );

  if (onClose) {
    return (
      <motion.div
        className={`${ui.overlay} app-scroll pb-12`}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 8 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      >
        <ScrollLock />
        {body}
      </motion.div>
    );
  }

  return <div className="min-h-full text-fg pb-28">{body}</div>;
}

function DetailCard({
  icon: Icon, title, eyebrow, tone, children,
}: { icon: React.ComponentType<{ size?: number }>; title: string; eyebrow?: string; tone?: 'fast'; children?: React.ReactNode }) {
  return (
    <div className={`rounded-2xl p-4 flex gap-3 items-start ${tone === 'fast' ? 'bg-emerald-500/[0.07]' : 'bg-gold/[0.06]'}`}>
      <span
        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
          tone === 'fast' ? 'bg-emerald-500/15 text-emerald-700' : 'bg-gold/10 text-gold'
        }`}
      >
        <Icon size={20} />
      </span>
      <div className="flex-1 min-w-0">
        {eyebrow && <span className={`${ui.chip} inline-block px-2 py-0.5 text-[12px] font-semibold mb-1`}>{eyebrow}</span>}
        <h4 className="text-[15px] font-semibold text-fg leading-snug">{title}</h4>
        {children}
      </div>
    </div>
  );
}
