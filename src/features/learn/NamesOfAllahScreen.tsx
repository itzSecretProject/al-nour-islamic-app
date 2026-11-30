import React, { useState, useRef, useEffect, useMemo, useDeferredValue } from 'react';
import { motion, AnimatePresence, useDragControls } from 'motion/react';
import { BookOpen, ChevronLeft, ChevronRight, Heart, Lightbulb, Pause, Play, Quote, Search, X } from 'lucide-react';
import { namesOfAllah, NameOfAllah } from './namesOfAllah';
import type { NameI18n, NameI18nLang } from './namesI18n/types';

// One file per language, fetched only for the language in use.
type NameMap = Record<number, NameI18n>;
const I18N_LOADERS: Record<NameI18nLang, () => Promise<{ default: NameMap }>> = {
  es: () => import('./namesI18n/es'),
  fr: () => import('./namesI18n/fr'),
  de: () => import('./namesI18n/de'),
  tr: () => import('./namesI18n/tr'),
  pt: () => import('./namesI18n/pt'),
};
import { useSettings } from '../settings/useSettings';
import { useScrollLock } from '../../shared/useScrollLock';
import { ScreenHeader, ui } from '../../shared/ScreenHeader';

interface NamesOfAllahScreenProps {
  onClose: () => void;
}

type Copy = {
  title: string; heroLine: string; search: string; results: string; none: string;
  listen: string; pause: string; meaning: string; about: string; prev: string; next: string; close: string;
  quran: string; hadith: string; reflection: string; benefit: string;
};

const COPY: Record<string, Copy> = {
  en: {
    title: '99 Names of Allah', heroLine: 'The Most Beautiful Names. Tap a name to learn its meaning.',
    search: 'Search names or meanings', results: 'names', none: 'No names match your search',
    listen: 'Listen to pronunciation', pause: 'Pause', meaning: 'Meaning', about: 'About this name',
    prev: 'Previous name', next: 'Next name', close: 'Close',
    quran: 'In the Quran', hadith: 'Hadith', reflection: 'Reflection', benefit: 'Benefit',
  },
  es: {
    title: '99 Nombres de Allah', heroLine: 'Los Nombres más Bellos. Toca un nombre para conocer su significado.',
    search: 'Buscar nombre o significado', results: 'nombres', none: 'Ningún nombre coincide con tu búsqueda',
    listen: 'Escuchar pronunciación', pause: 'Pausar', meaning: 'Significado', about: 'Sobre este nombre',
    prev: 'Nombre anterior', next: 'Nombre siguiente', close: 'Cerrar',
    quran: 'En el Corán', hadith: 'Hadiz', reflection: 'Reflexión', benefit: 'Beneficio',
  },
  ar: {
    title: 'أسماء الله الحسنى', heroLine: 'اضغط على اسم لتتعرّف على معناه.',
    search: 'ابحث بالاسم أو المعنى أو الرقم', results: 'اسمًا', none: 'لا توجد نتائج مطابقة',
    listen: 'استمع إلى النطق', pause: 'إيقاف', meaning: 'المعنى', about: 'عن هذا الاسم',
    prev: 'الاسم السابق', next: 'الاسم التالي', close: 'إغلاق',
    quran: 'في القرآن', hadith: 'الحديث', reflection: 'تأمّل', benefit: 'الفائدة',
  },
  fr: {
    title: 'Les 99 Noms d’Allah', heroLine: 'Les plus beaux Noms. Touchez un nom pour découvrir son sens.',
    search: 'Rechercher un nom ou un sens', results: 'noms', none: 'Aucun nom ne correspond',
    listen: 'Écouter la prononciation', pause: 'Pause', meaning: 'Signification', about: 'À propos de ce nom',
    prev: 'Nom précédent', next: 'Nom suivant', close: 'Fermer',
    quran: 'Dans le Coran', hadith: 'Hadith', reflection: 'Méditation', benefit: 'Bienfait',
  },
  de: {
    title: '99 Namen Allahs', heroLine: 'Die schönsten Namen. Tippe auf einen Namen, um seine Bedeutung zu sehen.',
    search: 'Name oder Bedeutung suchen', results: 'Namen', none: 'Keine passenden Namen',
    listen: 'Aussprache anhören', pause: 'Pause', meaning: 'Bedeutung', about: 'Über diesen Namen',
    prev: 'Vorheriger Name', next: 'Nächster Name', close: 'Schließen',
    quran: 'Im Koran', hadith: 'Hadith', reflection: 'Besinnung', benefit: 'Nutzen',
  },
  tr: {
    title: 'Allah’ın 99 İsmi', heroLine: 'Esmâ-ül Hüsnâ. Anlamını öğrenmek için bir isme dokunun.',
    search: 'İsim veya anlam ara', results: 'isim', none: 'Eşleşen isim bulunamadı',
    listen: 'Telaffuzu dinle', pause: 'Duraklat', meaning: 'Anlamı', about: 'Bu isim hakkında',
    prev: 'Önceki isim', next: 'Sonraki isim', close: 'Kapat',
    quran: 'Kur’an’da', hadith: 'Hadis', reflection: 'Tefekkür', benefit: 'Faydası',
  },
  pt: {
    title: '99 Nomes de Allah', heroLine: 'Os Nomes mais Belos. Toque num nome para conhecer o seu significado.',
    search: 'Pesquisar nome ou significado', results: 'nomes', none: 'Nenhum nome corresponde à pesquisa',
    listen: 'Ouvir pronúncia', pause: 'Pausar', meaning: 'Significado', about: 'Sobre este nome',
    prev: 'Nome anterior', next: 'Próximo nome', close: 'Fechar',
    quran: 'No Alcorão', hadith: 'Hadith', reflection: 'Reflexão', benefit: 'Benefício',
  },
};

// Loose transliteration match: drop the article ("Ar-", "Al "), punctuation and
// spaces, unify long vowels and doubled letters, so "rahim", "Al Raheem" and
// "ar-rahiim" all find "Ar-Raheem".
const fold = (s: string) =>
  s
    .toLowerCase()
    .replace(/^(a[lnrstdz]h?)[\s-]+/, '')
    .replace(/[^a-z]/g, '')
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/(.)\1+/g, '$1');
// Strip Arabic diacritics (harakat, tatweel) so plain Arabic input matches vocalised names.
const stripHarakat = (s: string) => s.replace(/[ً-ٰٟـ]/g, '');

// Lowercase and drop Latin accents so "compasivo" finds "Compasivo" and "omnisciente" finds "Omnisciente".
const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// The name's translated/meaning/details in the app language, falling back to English.
function localize(name: NameOfAllah, map: NameMap | null) {
  const t = map?.[name.number];
  return {
    translated: t?.translated ?? name.translated,
    meaning: t?.meaning ?? name.meaning,
    details: t?.details ?? name.details,
  };
}

type Section = { kind: 'text' | 'quran' | 'hadith' | 'reflection' | 'benefit'; body: string };

// Details come as paragraphs, some starting with "**Label:**". Turn them into sections.
function parseDetails(details: string): Section[] {
  return details
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      const m = p.match(/^\*\*(.+?):\*\*\s*([\s\S]*)$/);
      if (!m) return { kind: 'text' as const, body: p.replace(/\*\*/g, '') };
      const label = m[1].toLowerCase();
      // English labels, plus the Spanish ones used in namesOfAllahI18n.
      const kind: Section['kind'] = label.startsWith('quran') || label.startsWith('referencias cor')
        ? 'quran'
        : label.startsWith('hadith') || label.startsWith('hadiz')
        ? 'hadith'
        : label.startsWith('benefit') || label.startsWith('beneficio')
        ? 'benefit'
        : 'reflection';
      return { kind, body: m[2].replace(/\*\*/g, '') };
    });
}

export function NamesOfAllahScreen({ onClose }: NamesOfAllahScreenProps) {
  useScrollLock();
  const { settings } = useSettings();
  const lang = settings.language || 'es';
  const c = COPY[lang] || COPY.en;
  const [i18n, setI18n] = useState<NameMap | null>(null);
  useEffect(() => {
    const load = I18N_LOADERS[lang as NameI18nLang];
    if (!load) { setI18n(null); return; }
    let alive = true;
    load().then(m => { if (alive) setI18n(m.default); });
    return () => { alive = false; };
  }, [lang]);

  const sheetDrag = useDragControls();
  const [searchQuery, setSearchQuery] = useState('');
  const deferredQuery = useDeferredValue(searchQuery);
  const [selectedName, setSelectedName] = useState<NameOfAllah | null>(null);

  // Audio playback state
  const [playingNameNum, setPlayingNameNum] = useState<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const handlePlayAudio = (name: NameOfAllah, e: React.MouseEvent) => {
    e.stopPropagation(); // don't open the card when tapping its play button

    if (playingNameNum === name.number) {
      audioRef.current?.pause();
      setPlayingNameNum(null);
      return;
    }

    audioRef.current?.pause();
    setPlayingNameNum(name.number);
    const audio = new Audio(name.audioUrl);
    audioRef.current = audio;
    audio.onended = () => setPlayingNameNum(null);
    audio.play().catch((err) => {
      console.warn('Failed to play Name of Allah audio:', err);
      setPlayingNameNum(null);
    });
  };

  // Stop audio on unmount
  useEffect(() => () => audioRef.current?.pause(), []);

  // Escape closes the detail sheet first, then the screen.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (selectedName) setSelectedName(null);
      else onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedName, onClose]);

  const filteredNames = useMemo(() => {
    const raw = deferredQuery.trim();
    if (!raw) return namesOfAllah;
    const q = fold(raw);
    const qAr = stripHarakat(raw);
    const qPlain = plain(raw);
    return namesOfAllah.filter((item) => {
      const t = localize(item, i18n);
      return (
        item.number.toString() === raw ||
        (q !== '' && fold(item.transliteration).includes(q)) ||
        plain(item.translated).includes(qPlain) ||
        plain(item.meaning).includes(qPlain) ||
        plain(t.translated).includes(qPlain) ||
        plain(t.meaning).includes(qPlain) ||
        stripHarakat(item.arabic).includes(qAr)
      );
    });
  }, [deferredQuery, i18n]);

  const step = (dir: 1 | -1) => {
    if (!selectedName) return;
    const idx = selectedName.number - 1 + dir;
    if (idx >= 0 && idx < namesOfAllah.length) setSelectedName(namesOfAllah[idx]);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      transition={{ duration: 0.25 }}
      className={`${ui.overlay} overscroll-contain`}
    >
      <ScreenHeader title={c.title} subtitle="Al-Asma ul-Husna" onBack={onClose} />

      <div className="px-4 pb-16 max-w-3xl mx-auto">
        {/* Hero */}
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className={`${ui.hero} px-5 py-6 mt-1 text-center`}
        >
          <p dir="rtl" className="font-arabic text-[34px] leading-[1.5]">أسماء الله الحسنى</p>
          <p className="text-[14px] text-white/80 mt-1 leading-snug max-w-xs mx-auto">{c.heroLine}</p>
        </motion.section>

        {/* Search */}
        <div className="relative mt-4">
          <Search size={18} className="absolute start-4 top-1/2 -translate-y-1/2 text-sage pointer-events-none" />
          <input
            type="search"
            inputMode="search"
            placeholder={c.search}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label={c.search}
            className="w-full h-12 rounded-2xl bg-surface border border-line ps-11 pe-12 text-[15px] text-fg placeholder:text-sage/70 focus:outline-none focus:border-gold focus:ring-4 focus:ring-gold/10 transition [&::-webkit-search-cancel-button]:hidden"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              aria-label={c.close}
              className="absolute end-1 top-1/2 -translate-y-1/2 w-11 h-11 flex items-center justify-center rounded-full text-sage hover:text-fg"
            >
              <X size={18} />
            </button>
          )}
        </div>

        <p className="text-[13px] text-sage mt-3 mb-3 px-1 tabular-nums">
          {filteredNames.length} {c.results}
        </p>

        {/* Grid */}
        {filteredNames.length === 0 ? (
          <div className={`${ui.card} py-12 px-6 text-center`}>
            <div className={`${ui.chip} w-12 h-12 mx-auto flex items-center justify-center`}>
              <Search size={20} />
            </div>
            <p className="text-[15px] text-fg font-medium mt-3">{c.none}</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {filteredNames.map((item, i) => {
              const isPlaying = playingNameNum === item.number;
              return (
                <motion.div
                  key={item.number}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: Math.min(i, 12) * 0.025 }}
                  whileTap={{ scale: 0.96 }}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedName(item)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedName(item);
                    }
                  }}
                  className={`${ui.card} relative p-3.5 pt-3 flex flex-col min-h-[172px] cursor-pointer select-none outline-none focus-visible:ring-2 focus-visible:ring-gold`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`${ui.chip} min-w-[30px] h-[26px] px-2 text-[12px] font-semibold tabular-nums flex items-center justify-center`}>
                      {item.number}
                    </span>
                    <button
                      onClick={(e) => handlePlayAudio(item, e)}
                      aria-label={isPlaying ? c.pause : c.listen}
                      className="-me-2 -mt-1 w-11 h-11 flex items-center justify-center"
                    >
                      <span
                        className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                          isPlaying ? 'bg-accent text-white' : 'bg-gold/10 text-gold'
                        }`}
                      >
                        {isPlaying ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" className="translate-x-[1px]" />}
                      </span>
                    </button>
                  </div>

                  <p dir="rtl" className="font-arabic text-[30px] leading-[1.6] text-fg text-center mt-1 flex-1 flex items-center justify-center">
                    {item.arabic}
                  </p>

                  <div className="text-center mt-1">
                    <h3 className="text-[15px] font-semibold text-fg leading-tight truncate">{item.transliteration}</h3>
                    <p className="text-[12px] text-sage leading-snug mt-0.5 line-clamp-2">{localize(item, i18n).translated}</p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      {/* Detail sheet */}
      <AnimatePresence>
        {selectedName && (
          <motion.div
            key="sheet-root"
            className="fixed inset-0 z-50 flex flex-col justify-end"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <div className="absolute inset-0 bg-fg/40 backdrop-blur-[2px]" onClick={() => setSelectedName(null)} />

            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={selectedName.transliteration}
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 280 }}
              drag="y"
              dragControls={sheetDrag}
              dragListener={false}
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0, bottom: 0.6 }}
              onDragEnd={(_, info) => {
                if (info.offset.y > 120 || info.velocity.y > 600) setSelectedName(null);
              }}
              className="relative bg-surface rounded-t-[28px] max-h-[90vh] flex flex-col shadow-[0_-12px_40px_-12px_rgba(35,21,42,0.25)]"
            >
              {/* Handle + toolbar */}
              <div className="shrink-0 pt-2.5 px-3 touch-none" onPointerDown={(e) => sheetDrag.start(e)}>
                <div className="w-10 h-1.5 rounded-full bg-line mx-auto" />
                <div className="flex items-center justify-between mt-1">
                  <div className="flex items-center">
                    <button
                      onClick={() => step(-1)}
                      disabled={selectedName.number === 1}
                      aria-label={c.prev}
                      className="w-11 h-11 rounded-full flex items-center justify-center text-fg hover:bg-fg/5 disabled:opacity-30"
                    >
                      <ChevronLeft size={22} className="rtl:rotate-180" />
                    </button>
                    <span className="text-[13px] text-sage tabular-nums px-1">
                      {selectedName.number} / {namesOfAllah.length}
                    </span>
                    <button
                      onClick={() => step(1)}
                      disabled={selectedName.number === namesOfAllah.length}
                      aria-label={c.next}
                      className="w-11 h-11 rounded-full flex items-center justify-center text-fg hover:bg-fg/5 disabled:opacity-30"
                    >
                      <ChevronRight size={22} className="rtl:rotate-180" />
                    </button>
                  </div>
                  <button
                    onClick={() => setSelectedName(null)}
                    aria-label={c.close}
                    className="w-11 h-11 rounded-full flex items-center justify-center text-sage hover:text-fg hover:bg-fg/5"
                  >
                    <X size={20} />
                  </button>
                </div>
              </div>

              <div className="overflow-y-auto overscroll-contain px-5 pb-12">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={selectedName.number}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.2 }}
                  >
                    {/* Name */}
                    <div className="text-center pt-2">
                      <p dir="rtl" className="font-arabic text-[52px] leading-[1.8] text-gold">
                        {selectedName.arabic}
                      </p>
                      <h2 className="text-[22px] font-semibold text-fg leading-tight">{selectedName.transliteration}</h2>
                      <p className="text-[15px] text-sage mt-1">{localize(selectedName, i18n).translated}</p>
                    </div>

                    {/* Audio */}
                    <motion.button
                      whileTap={{ scale: 0.96 }}
                      onClick={(e) => handlePlayAudio(selectedName, e)}
                      className="mt-5 w-full h-12 rounded-2xl bg-gradient-to-br from-accent-bright via-accent to-accent-deep text-white text-[15px] font-semibold flex items-center justify-center gap-2 shadow-[0_10px_22px_-12px_rgba(127,37,132,0.6)]"
                    >
                      {playingNameNum === selectedName.number ? (
                        <>
                          <Pause size={18} fill="currentColor" /> {c.pause}
                        </>
                      ) : (
                        <>
                          <Play size={18} fill="currentColor" /> {c.listen}
                        </>
                      )}
                    </motion.button>

                    {/* Meaning */}
                    <div className="mt-4 rounded-2xl bg-gold/[0.06] p-4">
                      <h4 className="text-[13px] font-semibold text-gold">{c.meaning}</h4>
                      <p className="text-[15px] text-fg leading-relaxed mt-1">{localize(selectedName, i18n).meaning}</p>
                    </div>

                    {/* Details */}
                    <h4 className="text-[17px] font-semibold text-fg mt-6 mb-2">{c.about}</h4>
                    <div className="space-y-3">
                      {parseDetails(localize(selectedName, i18n).details).map((sec, idx) =>
                        sec.kind === 'text' ? (
                          <p key={idx} className="text-[15px] text-fg/85 leading-relaxed">
                            {sec.body}
                          </p>
                        ) : (
                          <React.Fragment key={idx}>
                            <DetailBlock section={sec} c={c} />
                          </React.Fragment>
                        ),
                      )}
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function DetailBlock({ section, c }: { section: Section; c: Copy }) {
  const meta = {
    quran: { icon: <BookOpen size={16} />, label: c.quran },
    hadith: { icon: <Quote size={16} />, label: c.hadith },
    reflection: { icon: <Lightbulb size={16} />, label: c.reflection },
    benefit: { icon: <Heart size={16} />, label: c.benefit },
    text: { icon: null, label: '' },
  }[section.kind];
  return (
    <div className="rounded-2xl border border-line p-4">
      <div className="flex items-center gap-2 text-gold">
        <span className={`${ui.chip} w-8 h-8 flex items-center justify-center`}>{meta.icon}</span>
        <h5 className="text-[14px] font-semibold">{meta.label}</h5>
      </div>
      <p className="text-[14px] text-fg/85 leading-relaxed mt-2">{section.body}</p>
    </div>
  );
}
