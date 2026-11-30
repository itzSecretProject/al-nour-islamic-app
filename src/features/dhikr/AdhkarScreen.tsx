import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence, type Variants } from 'motion/react';
import { Sunrise, Sunset, RotateCcw, Check, CheckCircle2, Volume2, VolumeX } from 'lucide-react';
import { adhkar, Dhikr } from './adhkar';
import { localizeDhikr } from './localize';
import { useSettings } from '../settings/useSettings';
import { localDateKey } from '../prayer/SalahTrackerContext';
import { useScrollLock } from '../../shared/useScrollLock';
import { speakArabic, stopSpeaking } from '../../shared/speak';
import { ScreenHeader, ui } from '../../shared/ScreenHeader';

const T: Record<string, Record<string, string>> = {
  en: { title: 'Daily Adhkar', morning: 'Morning', evening: 'Evening', reset: 'Reset', times: 'times', once: 'once', completed: 'completed', allDone: 'Adhkar complete — may Allah accept it!', tapHint: 'Tap the count to add one', listen: 'Listen', stop: 'Stop', keepGoing: 'Keep going, one remembrance at a time' },
  es: { title: 'Adhkar diario', morning: 'Mañana', evening: 'Tarde', reset: 'Reiniciar', times: 'veces', once: '1 vez', completed: 'completados', allDone: '¡Adhkar completado — que Allah lo acepte!', tapHint: 'Toca el contador para sumar', listen: 'Escuchar', stop: 'Detener', keepGoing: 'Sigue, un recuerdo cada vez' },
  ar: { title: 'الأذكار اليومية', morning: 'الصباح', evening: 'المساء', reset: 'إعادة', times: 'مرات', once: 'مرة', completed: 'مكتملة', allDone: 'اكتملت الأذكار — تقبّل الله!', tapHint: 'اضغط العدّاد للإضافة', listen: 'استماع', stop: 'إيقاف', keepGoing: 'واصل، ذِكرًا بعد ذِكر' },
  fr: { title: 'Adhkar quotidiens', morning: 'Matin', evening: 'Soir', reset: 'Réinitialiser', times: 'fois', once: '1 fois', completed: 'terminés', allDone: 'Adhkar terminés — qu’Allah les accepte !', tapHint: 'Touchez le compteur pour ajouter', listen: 'Écouter', stop: 'Arrêter', keepGoing: 'Continuez, un rappel après l’autre' },
  de: { title: 'Tägliche Adhkar', morning: 'Morgen', evening: 'Abend', reset: 'Zurücksetzen', times: 'Mal', once: '1 Mal', completed: 'erledigt', allDone: 'Adhkar fertig — möge Allah sie annehmen!', tapHint: 'Tippe den Zähler zum Erhöhen', listen: 'Anhören', stop: 'Stopp', keepGoing: 'Weiter so, ein Gedenken nach dem anderen' },
  tr: { title: 'Günlük Zikirler', morning: 'Sabah', evening: 'Akşam', reset: 'Sıfırla', times: 'kez', once: '1 kez', completed: 'tamamlandı', allDone: 'Zikirler tamam — Allah kabul etsin!', tapHint: 'Eklemek için sayaca dokun', listen: 'Dinle', stop: 'Durdur', keepGoing: 'Devam et, her seferinde bir zikir' },
  pt: { title: 'Adhkar diário', morning: 'Manhã', evening: 'Tarde', reset: 'Redefinir', times: 'vezes', once: '1 vez', completed: 'concluídos', allDone: 'Adhkar concluído — que Allah aceite!', tapHint: 'Toque no contador para somar', listen: 'Ouvir', stop: 'Parar', keepGoing: 'Continue, uma lembrança de cada vez' },
};

const STORAGE_KEY = 'adhkar_progress_v1';
type Session = 'morning' | 'evening';
type Progress = { date: string; morning: Record<string, number>; evening: Record<string, number> };

function loadProgress(): Progress {
  const today = localDateKey();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Progress;
      if (p.date === today) return p;
    }
  } catch {}
  return { date: today, morning: {}, evening: {} };
}

const sessionList = (s: Session) => adhkar.filter(d => d.time === 'both' || d.time === s);
const doneIn = (list: Dhikr[], counts: Record<string, number>) => list.filter(d => (counts[d.id] || 0) >= d.count).length;

const listVariants: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.04 } },
  exit: { opacity: 0, transition: { duration: 0.15 } },
};
const itemVariants: Variants = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.25, ease: 'easeOut' } },
};

interface Props {
  onClose: () => void;
}

export function AdhkarScreen({ onClose }: Props) {
  useScrollLock();
  const { settings } = useSettings();
  const lang = settings.language || 'es';
  const t = T[lang] || T.en;

  const [session, setSession] = useState<Session>(() => (new Date().getHours() < 15 ? 'morning' : 'evening'));
  const [progress, setProgress] = useState<Progress>(loadProgress);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  const toggleSpeak = (id: string, text: string) => {
    if (speakingId === id) { stopSpeaking(); setSpeakingId(null); return; }
    setSpeakingId(id);
    speakArabic(text, () => setSpeakingId(null));
  };

  useEffect(() => () => stopSpeaking(), []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {}
  }, [progress]);

  const list = useMemo<Dhikr[]>(
    () => sessionList(session).map(d => localizeDhikr(d, lang)),
    [session, lang]
  );

  const counts = progress[session];
  const completedCount = doneIn(list, counts);
  const allDone = completedCount === list.length;
  const ratio = list.length ? completedCount / list.length : 0;
  const hasAny = Object.keys(counts).some(k => (counts[k] || 0) > 0);

  const inc = (d: Dhikr) => {
    const cur = counts[d.id] || 0;
    const next = cur >= d.count ? 0 : cur + 1; // tap again after complete to reset that dhikr
    if (settings.tasbihHaptics && navigator.vibrate) navigator.vibrate(next === d.count ? [30, 50, 30] : 12);
    setProgress(prev => ({ ...prev, [session]: { ...prev[session], [d.id]: next } }));
  };

  const resetSession = () => {
    setProgress(prev => ({ ...prev, [session]: {} }));
  };

  const sessions: { id: Session; label: string; Icon: typeof Sunrise }[] = [
    { id: 'morning', label: t.morning, Icon: Sunrise },
    { id: 'evening', label: t.evening, Icon: Sunset },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      transition={{ duration: 0.25 }}
      className={`${ui.overlay} overscroll-contain`}
    >
      <ScreenHeader
        title={t.title}
        onBack={onClose}
        right={
          <button
            onClick={resetSession}
            disabled={!hasAny}
            aria-label={t.reset}
            title={t.reset}
            className="w-11 h-11 rounded-full flex items-center justify-center text-fg hover:bg-fg/5 active:scale-95 transition disabled:opacity-30"
          >
            <RotateCcw size={19} />
          </button>
        }
      />

      <div className="max-w-lg mx-auto px-4 pb-28">
        {/* Morning / Evening switch */}
        <div role="tablist" className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-surface border border-line">
          {sessions.map(({ id, label, Icon }) => {
            const active = session === id;
            const sList = sessionList(id);
            const sDone = doneIn(sList, progress[id]);
            return (
              <button
                key={id}
                role="tab"
                aria-selected={active}
                onClick={() => setSession(id)}
                className="relative h-11 rounded-xl"
              >
                {active && (
                  <motion.span
                    layoutId="adhkar-session-pill"
                    className="absolute inset-0 rounded-xl bg-accent shadow-[0_8px_18px_-10px_rgba(127,37,132,0.8)]"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  />
                )}
                <span className={`relative flex items-center justify-center gap-2 text-[14px] font-semibold transition-colors ${active ? 'text-white' : 'text-sage'}`}>
                  <Icon size={17} />
                  {label}
                  <span className={`text-[12px] font-medium tabular-nums ${active ? 'text-white/75' : 'text-sage/80'}`}>
                    {sDone}/{sList.length}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {/* Progress summary */}
        <div className={`${ui.hero} mt-4 p-5 flex items-center gap-4`}>
          <ProgressRing ratio={ratio} done={allDone} />
          <div className="min-w-0 flex-1">
            <p className="text-[20px] font-semibold tabular-nums leading-tight">
              {completedCount} / {list.length} <span className="text-[15px] font-medium text-white/80">{t.completed}</span>
            </p>
            <AnimatePresence mode="wait" initial={false}>
              <motion.p
                key={allDone ? 'done' : 'going'}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                className="mt-1 text-[13px] text-white/80 leading-snug"
              >
                {allDone ? t.allDone : t.keepGoing}
              </motion.p>
            </AnimatePresence>
          </div>
        </div>

        {/* Dhikr list */}
        <AnimatePresence mode="wait">
          <motion.ul
            key={session}
            variants={listVariants}
            initial="hidden"
            animate="show"
            exit="exit"
            className="mt-4 space-y-3"
          >
            {list.map((d, i) => {
              const cur = counts[d.id] || 0;
              const done = cur >= d.count;
              const speaking = speakingId === d.id;
              return (
                <motion.li
                  key={d.id}
                  variants={itemVariants}
                  className={`${ui.card} p-5 transition-shadow ${done ? 'ring-1 ring-gold/25' : ''}`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className={`w-8 h-8 rounded-full flex items-center justify-center text-[13px] font-semibold tabular-nums transition-colors ${
                      done ? 'bg-accent text-white' : 'bg-gold/10 text-gold'
                    }`}>
                      <AnimatePresence mode="wait" initial={false}>
                        {done ? (
                          <motion.span key="c" initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.5, opacity: 0 }}>
                            <Check size={16} strokeWidth={3} />
                          </motion.span>
                        ) : (
                          <motion.span key="n" initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.5, opacity: 0 }}>
                            {i + 1}
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </span>
                    <span className="text-[12px] font-medium text-sage tabular-nums">
                      {d.count === 1 ? t.once : `${d.count} ${t.times}`}
                    </span>
                  </div>

                  <p className={`font-arabic text-[22px] leading-[2.1] text-right transition-colors ${done ? 'text-fg/60' : 'text-fg'}`} dir="rtl">
                    {d.arabic}
                  </p>
                  <p className="mt-3 text-[13px] italic text-gold leading-relaxed">{d.transliteration}</p>
                  <p dir="auto" className="mt-1.5 text-[14px] text-sage leading-relaxed">{d.translation}</p>

                  <div className="mt-4 pt-3 border-t border-line flex items-center gap-2">
                    <span className="flex-1 min-w-0 text-[12px] text-sage leading-snug line-clamp-2">{d.reference}</span>
                    <button
                      onClick={() => toggleSpeak(d.id, d.arabic)}
                      aria-label={speaking ? t.stop : t.listen}
                      title={speaking ? t.stop : t.listen}
                      className={`shrink-0 w-11 h-11 rounded-full flex items-center justify-center transition-colors active:scale-95 ${
                        speaking ? 'bg-accent text-white' : 'bg-gold/10 text-gold'
                      }`}
                    >
                      {speaking ? <VolumeX size={18} /> : <Volume2 size={18} />}
                    </button>
                    <motion.button
                      whileTap={{ scale: 0.96 }}
                      onClick={() => inc(d)}
                      title={t.tapHint}
                      aria-label={`${cur} / ${d.count}. ${t.tapHint}`}
                      className={`relative shrink-0 overflow-hidden h-11 min-w-[104px] px-4 rounded-full flex items-center justify-center gap-1.5 text-[15px] font-semibold tabular-nums transition-colors ${
                        done ? 'bg-accent text-white shadow-[0_8px_18px_-10px_rgba(127,37,132,0.8)]' : 'bg-gold/10 text-gold'
                      }`}
                    >
                      {!done && (
                        <motion.span
                          aria-hidden="true"
                          className="absolute inset-y-0 start-0 bg-gold/15"
                          initial={false}
                          animate={{ width: `${(cur / d.count) * 100}%` }}
                          transition={{ type: 'spring', stiffness: 200, damping: 26 }}
                        />
                      )}
                      <span className="relative flex items-center gap-1.5">
                        {done && <Check size={16} strokeWidth={3} />}
                        {cur} / {d.count}
                      </span>
                    </motion.button>
                  </div>
                </motion.li>
              );
            })}
          </motion.ul>
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

function ProgressRing({ ratio, done }: { ratio: number; done: boolean }) {
  return (
    <div className="relative w-16 h-16 shrink-0">
      <svg viewBox="0 0 64 64" className="w-full h-full -rotate-90" aria-hidden="true">
        <circle cx="32" cy="32" r="27" fill="none" strokeWidth="5" className="stroke-white/20" />
        <motion.circle
          cx="32" cy="32" r="27"
          fill="none"
          strokeWidth="5"
          strokeLinecap="round"
          className="stroke-white"
          initial={false}
          animate={{ pathLength: ratio, opacity: ratio > 0 ? 1 : 0 }}
          transition={{ type: 'spring', stiffness: 120, damping: 22 }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <AnimatePresence mode="wait" initial={false}>
          {done ? (
            <motion.span key="done" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.6, opacity: 0 }}>
              <CheckCircle2 size={24} />
            </motion.span>
          ) : (
            <motion.span key="pct" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-[13px] font-semibold tabular-nums">
              {Math.round(ratio * 100)}%
            </motion.span>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
