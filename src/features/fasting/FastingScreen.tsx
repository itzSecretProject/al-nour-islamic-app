import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Check, Minus, Plus, Sunrise, Sunset } from 'lucide-react';
import { useSettings } from '../settings/useSettings';
import { usePrayerData } from '../prayer/PrayerContext';
import { localDateKey } from '../prayer/SalahTrackerContext';
import { cleanTime, formatPrayerTime, hijriMonthName, toMinutes } from '../prayer/prayerTime';
import { useScrollLock } from '../../shared/useScrollLock';
import { ScreenHeader, ui } from '../../shared/ScreenHeader';
import { FAST_LABEL, FastKind, fastKind, g2h, hijriOf, isDatedSunnah } from './fastingDays';

// r = Ramadan, v = voluntary, q = making up a missed Ramadan day.
type Mark = 'r' | 'v' | 'q';
const LOG_KEY = 'fasting_log_v1';
const OWED_KEY = 'fasting_owed_v1';

type Copy = {
  title: string; dayN: string; recommended: string; forbidden: string; none: string;
  suhoor: string; iftar: string; toSuhoor: string; toIftar: string; done: string;
  fasted: string; voluntary: string; qada: string; logged: string; undo: string;
  ramadanTitle: string; ramadanCount: string; ramadanHint: string; inDays: string; estimate: string;
  owedTitle: string; owedDesc: string; upcoming: string; weekly: string; yearCount: string;
  dua: string; duaTr: string;
};

const T: Record<string, Copy> = {
  es: {
    title: 'Ayuno', dayN: 'Ramadán · día {n}', recommended: 'Hoy se recomienda ayunar', forbidden: 'Ayunar hoy no está permitido', none: 'Hoy no hay un ayuno especial',
    suhoor: 'Fin del suhoor', iftar: 'Iftar', toSuhoor: 'Faltan {t} para el fin del suhoor', toIftar: 'Faltan {t} para el iftar', done: 'El ayuno de hoy ha terminado',
    fasted: 'He ayunado hoy', voluntary: 'Voluntario', qada: 'Recuperación', logged: 'Ayuno registrado', undo: 'Quitar',
    ramadanTitle: 'Tu Ramadán', ramadanCount: '{n} de {total} días', ramadanHint: 'Toca un día para marcarlo.',
    inDays: 'Empieza en {n} días, hacia el {date}.', estimate: 'Fecha estimada: el inicio depende del avistamiento en tu país.',
    owedTitle: 'Días por recuperar', owedDesc: 'Los días de Ramadán que no ayunaste se recuperan antes del siguiente Ramadán. Al marcar un ayuno como Recuperación se descuenta solo.',
    upcoming: 'Próximos ayunos recomendados', weekly: 'Lunes y jueves, cada semana', yearCount: '{n} ayunos registrados en {y} H',
    dua: 'Al romper el ayuno', duaTr: 'La sed se ha ido, las venas se han humedecido y la recompensa queda asegurada, si Allah quiere.',
  },
  en: {
    title: 'Fasting', dayN: 'Ramadan · day {n}', recommended: 'Fasting today is recommended', forbidden: 'Fasting today is not allowed', none: 'No special fast today',
    suhoor: 'Suhoor ends', iftar: 'Iftar', toSuhoor: '{t} until suhoor ends', toIftar: '{t} until iftar', done: "Today's fast is over",
    fasted: 'I fasted today', voluntary: 'Voluntary', qada: 'Make-up', logged: 'Fast logged', undo: 'Remove',
    ramadanTitle: 'Your Ramadan', ramadanCount: '{n} of {total} days', ramadanHint: 'Tap a day to mark it.',
    inDays: 'Starts in {n} days, around {date}.', estimate: 'Estimated: the start depends on the sighting in your country.',
    owedTitle: 'Days to make up', owedDesc: "Ramadan days you didn't fast are made up before the next Ramadan. Marking a fast as Make-up takes one off.",
    upcoming: 'Upcoming recommended fasts', weekly: 'Mondays and Thursdays, every week', yearCount: '{n} fasts logged in {y} AH',
    dua: 'When breaking the fast', duaTr: 'The thirst has gone, the veins are moistened, and the reward is certain, if Allah wills.',
  },
  ar: {
    title: 'الصيام', dayN: 'رمضان · اليوم {n}', recommended: 'يُستحب الصيام اليوم', forbidden: 'لا يجوز الصيام اليوم', none: 'لا صيام خاص اليوم',
    suhoor: 'نهاية السحور', iftar: 'الإفطار', toSuhoor: 'باقٍ {t} على نهاية السحور', toIftar: 'باقٍ {t} على الإفطار', done: 'انتهى صيام اليوم',
    fasted: 'صمت اليوم', voluntary: 'تطوع', qada: 'قضاء', logged: 'تم تسجيل الصيام', undo: 'إزالة',
    ramadanTitle: 'رمضانك', ramadanCount: '{n} من {total} يومًا', ramadanHint: 'اضغط على يوم لتسجيله.',
    inDays: 'يبدأ بعد {n} يومًا، نحو {date}.', estimate: 'تاريخ تقديري: البداية تتبع الرؤية في بلدك.',
    owedTitle: 'أيام القضاء', owedDesc: 'الأيام التي أفطرتها من رمضان تُقضى قبل رمضان التالي. عند تسجيل صيام قضاء يُخصم يوم تلقائيًا.',
    upcoming: 'الصيام المستحب القادم', weekly: 'الاثنين والخميس من كل أسبوع', yearCount: '{n} يوم صيام مسجل في {y} هـ',
    dua: 'عند الإفطار', duaTr: '',
  },
  fr: {
    title: 'Jeûne', dayN: 'Ramadan · jour {n}', recommended: "Jeûner aujourd'hui est recommandé", forbidden: "Jeûner aujourd'hui n'est pas permis", none: "Pas de jeûne particulier aujourd'hui",
    suhoor: 'Fin du suhour', iftar: 'Iftar', toSuhoor: '{t} avant la fin du suhour', toIftar: "{t} avant l'iftar", done: 'Le jeûne du jour est terminé',
    fasted: "J'ai jeûné aujourd'hui", voluntary: 'Surérogatoire', qada: 'Rattrapage', logged: 'Jeûne enregistré', undo: 'Retirer',
    ramadanTitle: 'Votre Ramadan', ramadanCount: '{n} sur {total} jours', ramadanHint: 'Touchez un jour pour le cocher.',
    inDays: 'Commence dans {n} jours, vers le {date}.', estimate: "Date estimée : le début dépend de l'observation dans votre pays.",
    owedTitle: 'Jours à rattraper', owedDesc: 'Les jours de Ramadan non jeûnés se rattrapent avant le Ramadan suivant. Un jeûne marqué Rattrapage en retire un.',
    upcoming: 'Prochains jeûnes recommandés', weekly: 'Lundi et jeudi, chaque semaine', yearCount: '{n} jeûnes enregistrés en {y} H',
    dua: 'À la rupture du jeûne', duaTr: 'La soif est partie, les veines sont humectées et la récompense est acquise, si Allah le veut.',
  },
  de: {
    title: 'Fasten', dayN: 'Ramadan · Tag {n}', recommended: 'Heute wird Fasten empfohlen', forbidden: 'Heute ist Fasten nicht erlaubt', none: 'Heute kein besonderes Fasten',
    suhoor: 'Suhur endet', iftar: 'Iftar', toSuhoor: 'Noch {t} bis Suhur-Ende', toIftar: 'Noch {t} bis Iftar', done: 'Das heutige Fasten ist vorbei',
    fasted: 'Ich habe heute gefastet', voluntary: 'Freiwillig', qada: 'Nachholen', logged: 'Fasten eingetragen', undo: 'Entfernen',
    ramadanTitle: 'Dein Ramadan', ramadanCount: '{n} von {total} Tagen', ramadanHint: 'Tippe auf einen Tag, um ihn abzuhaken.',
    inDays: 'Beginnt in {n} Tagen, etwa am {date}.', estimate: 'Geschätzt: Der Beginn hängt von der Sichtung in deinem Land ab.',
    owedTitle: 'Nachzuholende Tage', owedDesc: 'Nicht gefastete Ramadan-Tage werden vor dem nächsten Ramadan nachgeholt. Ein als Nachholen markiertes Fasten zieht einen Tag ab.',
    upcoming: 'Nächste empfohlene Fastentage', weekly: 'Montags und donnerstags, jede Woche', yearCount: '{n} Fastentage eingetragen in {y} n. H.',
    dua: 'Beim Fastenbrechen', duaTr: 'Der Durst ist vergangen, die Adern sind befeuchtet, und der Lohn ist sicher, so Allah will.',
  },
  tr: {
    title: 'Oruç', dayN: 'Ramazan · {n}. gün', recommended: 'Bugün oruç tutmak tavsiye edilir', forbidden: 'Bugün oruç tutulmaz', none: 'Bugün özel bir oruç yok',
    suhoor: 'Sahur bitişi', iftar: 'İftar', toSuhoor: 'Sahurun bitmesine {t}', toIftar: 'İftara {t}', done: 'Bugünkü oruç tamamlandı',
    fasted: 'Bugün oruç tuttum', voluntary: 'Nafile', qada: 'Kaza', logged: 'Oruç kaydedildi', undo: 'Kaldır',
    ramadanTitle: 'Ramazanın', ramadanCount: '{total} günün {n} günü', ramadanHint: 'İşaretlemek için bir güne dokun.',
    inDays: '{n} gün sonra, yaklaşık {date} tarihinde başlıyor.', estimate: 'Tahmini: başlangıç ülkendeki rüyete bağlıdır.',
    owedTitle: 'Kaza edilecek günler', owedDesc: "Tutulamayan Ramazan günleri bir sonraki Ramazan'dan önce kaza edilir. Kaza olarak işaretlenen her oruç bir gün düşer.",
    upcoming: 'Yaklaşan tavsiye edilen oruçlar', weekly: 'Her hafta pazartesi ve perşembe', yearCount: '{y} H yılında {n} oruç kaydedildi',
    dua: 'İftar duası', duaTr: 'Susuzluk gitti, damarlar ıslandı ve inşallah sevap sabit oldu.',
  },
  pt: {
    title: 'Jejum', dayN: 'Ramadã · dia {n}', recommended: 'Hoje é recomendado jejuar', forbidden: 'Hoje não é permitido jejuar', none: 'Hoje não há jejum especial',
    suhoor: 'Fim do suhoor', iftar: 'Iftar', toSuhoor: 'Faltam {t} para o fim do suhoor', toIftar: 'Faltam {t} para o iftar', done: 'O jejum de hoje terminou',
    fasted: 'Jejuei hoje', voluntary: 'Voluntário', qada: 'Reposição', logged: 'Jejum registrado', undo: 'Remover',
    ramadanTitle: 'Seu Ramadã', ramadanCount: '{n} de {total} dias', ramadanHint: 'Toque num dia para marcá-lo.',
    inDays: 'Começa em {n} dias, por volta de {date}.', estimate: 'Data estimada: o início depende do avistamento no seu país.',
    owedTitle: 'Dias a repor', owedDesc: 'Os dias de Ramadã sem jejum são repostos antes do próximo Ramadã. Marcar um jejum como Reposição desconta um.',
    upcoming: 'Próximos jejuns recomendados', weekly: 'Segundas e quintas, toda semana', yearCount: '{n} jejuns registrados em {y} H',
    dua: 'Ao quebrar o jejum', duaTr: 'A sede se foi, as veias se umedeceram e a recompensa está garantida, se Allah quiser.',
  },
};

// Abu Dawud 2357 (hasan).
const IFTAR_DUA = {
  arabic: 'ذَهَبَ الظَّمَأُ وَابْتَلَّتِ الْعُرُوقُ، وَثَبَتَ الْأَجْرُ إِنْ شَاءَ اللَّهُ',
  transliteration: "Dhahaba al-ẓama'u wabtallatil-'urūqu, wa thabatal-ajru in shā' Allāh",
};

const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

function readJSON<V>(key: string, fallback: V): V {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function duration(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.ceil((seconds % 3600) / 60);
  return h > 0 ? `${h} h ${String(m).padStart(2, '0')} min` : `${m} min`;
}

export function FastingScreen({ onClose }: { onClose: () => void }) {
  useScrollLock();
  const { settings } = useSettings();
  const { prayerData } = usePrayerData();
  const lang = settings.language || 'es';
  const t = T[lang] || T.en;
  const labels = FAST_LABEL[lang] || FAST_LABEL.en;
  const loc = lang === 'ar' ? 'ar-u-ca-gregory-nu-latn' : lang;

  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const [log, setLog] = useState<Record<string, Mark>>(() => readJSON(LOG_KEY, {}));
  const [owed, setOwed] = useState<number>(() => readJSON(OWED_KEY, 0));
  useEffect(() => { localStorage.setItem(LOG_KEY, JSON.stringify(log)); }, [log]);
  useEffect(() => { localStorage.setItem(OWED_KEY, JSON.stringify(owed)); }, [owed]);

  const todayKey = localDateKey(now);
  const today = useMemo(() => new Date(now.getFullYear(), now.getMonth(), now.getDate()), [todayKey]);
  const h = useMemo(() => hijriOf(today), [today]);
  const kind = fastKind(h.day, h.month, today.getDay());

  const setMark = (key: string, next: Mark | null) => {
    const prev = log[key];
    if (prev === next) return;
    if (prev === 'q') setOwed(o => o + 1);
    if (next === 'q') setOwed(o => Math.max(0, o - 1));
    setLog(l => {
      const copy = { ...l };
      if (next) copy[key] = next;
      else delete copy[key];
      return copy;
    });
  };

  // Suhoor ends at Fajr; the fast is broken at Maghrib.
  const fajr = prayerData ? cleanTime(prayerData.timings.Fajr) : null;
  const maghrib = prayerData ? cleanTime(prayerData.timings.Maghrib) : null;
  const nowSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
  const countdown = fajr && maghrib
    ? nowSec < toMinutes(fajr) * 60 ? fill(t.toSuhoor, { t: duration(toMinutes(fajr) * 60 - nowSec) })
    : nowSec < toMinutes(maghrib) * 60 ? fill(t.toIftar, { t: duration(toMinutes(maghrib) * 60 - nowSec) })
    : t.done
    : null;
  const fmt = (hhmm: string) => {
    const f = formatPrayerTime(hhmm, settings.use24h);
    return `${f.time}${f.suffix ? ` ${f.suffix}` : ''}`;
  };

  const ramadanDays = useMemo(() => {
    if (h.month !== 9) return null;
    const start = addDays(today, 1 - h.day);
    const days: Date[] = [];
    for (let i = 0; i < 30; i++) {
      const d = addDays(start, i);
      if (hijriOf(d).month !== 9) break;
      days.push(d);
    }
    return days;
  }, [today, h]);

  const nextRamadan = useMemo(() => {
    if (h.month === 9) return null;
    for (let i = 1; i < 400; i++) {
      const d = addDays(today, i);
      const hd = hijriOf(d);
      if (hd.month === 9 && hd.day === 1) return { date: d, days: i, year: hd.year };
    }
    return null;
  }, [today, h]);

  // The next dated sunnah fasts, with consecutive days (White Days, Shawwal) as one entry.
  const upcoming = useMemo(() => {
    const groups: { kind: FastKind; from: Date; to: Date; offset: number }[] = [];
    for (let i = 0; i < 120; i++) {
      const d = addDays(today, i);
      const hd = hijriOf(d);
      const k = hd.month === 10 && hd.day >= 2 ? 'shawwal' : fastKind(hd.day, hd.month, d.getDay());
      if (!k || (!isDatedSunnah(k) && k !== 'shawwal')) continue;
      const last = groups[groups.length - 1];
      if (last && last.kind === k && addDays(last.to, 1).getTime() === d.getTime()) {
        last.to = d;
        continue;
      }
      if (groups.length === 4) break;
      groups.push({ kind: k, from: d, to: d, offset: i });
    }
    return groups;
  }, [today]);

  const yearCount = useMemo(
    () => Object.keys(log).filter(k => {
      const [y, m, d] = k.split('-').map(Number);
      return g2h(y, m, d).year === h.year;
    }).length,
    [log, h.year],
  );

  const todayMark = log[todayKey];
  const heroTitle = kind === 'ramadan' ? fill(t.dayN, { n: h.day })
    : kind === 'forbidden' ? labels.forbidden
    : kind ? t.recommended
    : t.none;
  const heroSub = kind === 'forbidden' ? t.forbidden : kind && kind !== 'ramadan' ? labels[kind] : null;

  const dateLabel = (from: Date, to: Date) => {
    const opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' };
    return from.getTime() === to.getTime()
      ? from.toLocaleDateString(loc, { weekday: 'short', ...opts })
      : `${from.toLocaleDateString(loc, opts)} – ${to.toLocaleDateString(loc, opts)}`;
  };
  const relative = new Intl.RelativeTimeFormat(loc, { numeric: 'auto' });

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      transition={{ duration: 0.25 }}
      className={`${ui.overlay} overscroll-contain`}
    >
      <ScreenHeader title={t.title} onBack={onClose} />

      <div className="max-w-lg mx-auto px-4 pb-28 space-y-4">
        {/* Today */}
        <div className={`${ui.hero} p-5`}>
          <p className="text-[13px] text-white/75">{h.day} {hijriMonthName(h.month, lang)} {h.year}</p>
          <p className="text-[24px] leading-tight font-semibold mt-1">{heroTitle}</p>
          {heroSub && <p className="text-[14px] text-white/80 mt-0.5">{heroSub}</p>}
          {fajr && maghrib && kind !== 'forbidden' && (
            <>
              <div className="grid grid-cols-2 gap-2 mt-4">
                {([[t.suhoor, fajr, Sunrise], [t.iftar, maghrib, Sunset]] as const).map(([label, time, Icon]) => (
                  <div key={label} className="rounded-2xl bg-white/10 px-3 py-2.5">
                    <span className="flex items-center gap-1.5 text-[12px] text-white/75"><Icon size={14} />{label}</span>
                    <span className="block text-[22px] font-semibold tabular-nums mt-0.5">{fmt(time)}</span>
                  </div>
                ))}
              </div>
              <p className="text-[13px] text-white/80 mt-3 tabular-nums">{countdown}</p>
            </>
          )}
        </div>

        {/* Log today's fast */}
        {kind !== 'forbidden' && (
          <div className={`${ui.card} p-4`}>
            {todayMark ? (
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-full bg-accent text-white flex items-center justify-center shrink-0"><Check size={20} /></span>
                <div className="flex-1 min-w-0">
                  <p className="text-[15px] font-semibold text-fg">{t.logged}</p>
                  {todayMark !== 'r' && <p className="text-[12px] text-sage">{todayMark === 'q' ? t.qada : t.voluntary}</p>}
                </div>
                <button onClick={() => setMark(todayKey, null)} className="text-[14px] font-semibold text-gold px-2 py-1">{t.undo}</button>
              </div>
            ) : kind !== 'ramadan' && owed > 0 ? (
              <>
                <p className="text-[15px] font-semibold text-fg mb-3">{t.fasted}</p>
                <div className="grid grid-cols-2 gap-2">
                  <button onClick={() => setMark(todayKey, 'v')} className="rounded-2xl bg-fg/[0.06] py-3 text-[14px] font-semibold text-fg active:scale-[0.98] transition">{t.voluntary}</button>
                  <button onClick={() => setMark(todayKey, 'q')} className="rounded-2xl bg-accent py-3 text-[14px] font-semibold text-white active:scale-[0.98] transition">{t.qada}</button>
                </div>
              </>
            ) : (
              <button
                onClick={() => setMark(todayKey, kind === 'ramadan' ? 'r' : 'v')}
                className="w-full rounded-2xl bg-accent py-3.5 text-[15px] font-semibold text-white active:scale-[0.98] transition"
              >
                {t.fasted}
              </button>
            )}
          </div>
        )}

        {/* Ramadan: this month's days, or when the next one starts */}
        {ramadanDays ? (
          <div className={`${ui.card} p-4`}>
            <div className="flex items-baseline justify-between">
              <p className="text-[15px] font-semibold text-fg">{t.ramadanTitle}</p>
              <p className="text-[13px] text-sage tabular-nums">
                {fill(t.ramadanCount, { n: ramadanDays.filter(d => log[localDateKey(d)] === 'r').length, total: ramadanDays.length })}
              </p>
            </div>
            <div className="grid grid-cols-6 gap-2 mt-3">
              {ramadanDays.map((d, i) => {
                const key = localDateKey(d);
                const done = log[key] === 'r';
                const future = d > today;
                return (
                  <button
                    key={key}
                    disabled={future}
                    onClick={() => setMark(key, done ? null : 'r')}
                    aria-pressed={done}
                    className={`aspect-square rounded-xl text-[14px] font-semibold tabular-nums transition active:scale-95 ${
                      done ? 'bg-accent text-white' : 'bg-fg/[0.06] text-fg'} ${future ? 'opacity-35' : ''} ${key === todayKey ? 'ring-2 ring-gold' : ''}`}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </div>
            <p className="text-[12px] text-sage mt-3">{t.ramadanHint}</p>
          </div>
        ) : nextRamadan && (
          <div className={`${ui.card} p-4`}>
            <p className="text-[15px] font-semibold text-fg">{labels.ramadan} {nextRamadan.year}</p>
            <p className="text-[14px] text-fg/85 mt-1">
              {fill(t.inDays, { n: nextRamadan.days, date: nextRamadan.date.toLocaleDateString(loc, { weekday: 'long', day: 'numeric', month: 'long' }) })}
            </p>
            <p className="text-[12px] text-sage mt-1">{t.estimate}</p>
          </div>
        )}

        {/* Make-up days */}
        <div className={`${ui.card} p-4`}>
          <div className="flex items-center gap-3">
            <p className="flex-1 text-[15px] font-semibold text-fg">{t.owedTitle}</p>
            <button onClick={() => setOwed(o => Math.max(0, o - 1))} disabled={owed === 0} aria-label="−" className="w-9 h-9 rounded-full bg-fg/[0.06] text-fg flex items-center justify-center disabled:opacity-35"><Minus size={16} /></button>
            <span className="w-8 text-center text-[20px] font-semibold tabular-nums text-fg">{owed}</span>
            <button onClick={() => setOwed(o => o + 1)} aria-label="+" className="w-9 h-9 rounded-full bg-fg/[0.06] text-fg flex items-center justify-center"><Plus size={16} /></button>
          </div>
          <p className="text-[12px] text-sage mt-2 leading-relaxed">{t.owedDesc}</p>
        </div>

        {/* Upcoming sunnah fasts */}
        <div className={`${ui.card} p-4`}>
          <p className="text-[15px] font-semibold text-fg mb-1">{t.upcoming}</p>
          {upcoming.map(g => (
            <div key={g.from.getTime()} className="flex items-center gap-3 py-2.5 border-b border-line last:border-0">
              <div className="flex-1 min-w-0">
                <p className="text-[14px] font-medium text-fg">{labels[g.kind]}</p>
                <p className="text-[12px] text-sage">{dateLabel(g.from, g.to)}</p>
              </div>
              <span className="text-[12px] font-semibold text-gold shrink-0">{relative.format(g.offset, 'day')}</span>
            </div>
          ))}
          <p className="text-[13px] text-sage pt-2.5">{t.weekly}</p>
        </div>

        {/* Iftar dua */}
        <div className={`${ui.card} p-4`}>
          <p className="text-[13px] font-semibold text-gold">{t.dua}</p>
          <p dir="rtl" className="font-arabic text-[22px] leading-loose text-fg text-right mt-2">{IFTAR_DUA.arabic}</p>
          {lang !== 'ar' && (
            <>
              <p className="text-[13px] italic text-sage mt-2">{IFTAR_DUA.transliteration}</p>
              <p className="text-[14px] text-fg/85 mt-1.5 leading-relaxed">{t.duaTr}</p>
            </>
          )}
          <p className="text-[11px] text-sage mt-2">Abu Dawud 2357</p>
        </div>

        {yearCount > 0 && <p className="text-center text-[12px] text-sage">{fill(t.yearCount, { n: yearCount, y: h.year })}</p>}
      </div>
    </motion.div>
  );
}
