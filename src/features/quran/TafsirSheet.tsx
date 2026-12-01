import React, { useEffect, useState } from 'react';
import { motion, useDragControls } from 'motion/react';
import { Loader2, X } from 'lucide-react';
import { useScrollLock } from '../../shared/useScrollLock';

// Classical Sunni tafsir from the Quran.com API. There is no openly licensed
// Spanish tafsir, so other languages get Ibn Kathir in English plus the
// Arabic Muyassar.
type Source = { id: number; name: string; rtl: boolean };
const IBN_KATHIR_EN: Source = { id: 169, name: 'Ibn Kathir', rtl: false };
const MUYASSAR: Source = { id: 16, name: 'Al-Muyassar', rtl: true };
const SADI: Source = { id: 91, name: 'As-Sa‘di', rtl: true };
const IBN_KATHIR_AR: Source = { id: 14, name: 'ابن كثير', rtl: true };

const sourcesFor = (lang: string): Source[] => (lang === 'ar' ? [MUYASSAR, SADI, IBN_KATHIR_AR] : [IBN_KATHIR_EN, MUYASSAR]);

const T: Record<string, { title: string; inEnglish: string; inArabic: string; error: string; retry: string; covers: string }> = {
  es: { title: 'Tafsir', inEnglish: 'En inglés: todavía no hay un tafsir clásico en español de libre uso.', inArabic: 'En árabe.', error: 'No se pudo cargar el tafsir.', retry: 'Reintentar', covers: 'Explica las aleyas' },
  en: { title: 'Tafsir', inEnglish: 'Abridged edition.', inArabic: 'In Arabic.', error: 'Could not load the tafsir.', retry: 'Try again', covers: 'Explains ayat' },
  ar: { title: 'التفسير', inEnglish: '', inArabic: '', error: 'تعذّر تحميل التفسير.', retry: 'إعادة المحاولة', covers: 'يشمل الآيات' },
  fr: { title: 'Tafsir', inEnglish: 'En anglais : il n’existe pas encore de tafsir classique libre en français.', inArabic: 'En arabe.', error: 'Impossible de charger le tafsir.', retry: 'Réessayer', covers: 'Explique les versets' },
  de: { title: 'Tafsir', inEnglish: 'Auf Englisch: Es gibt noch keinen frei nutzbaren klassischen Tafsir auf Deutsch.', inArabic: 'Auf Arabisch.', error: 'Tafsir konnte nicht geladen werden.', retry: 'Erneut versuchen', covers: 'Erklärt die Verse' },
  tr: { title: 'Tefsir', inEnglish: 'İngilizce: henüz serbestçe kullanılabilen klasik bir Türkçe tefsir yok.', inArabic: 'Arapça.', error: 'Tefsir yüklenemedi.', retry: 'Tekrar dene', covers: 'Kapsadığı ayetler' },
  pt: { title: 'Tafsir', inEnglish: 'Em inglês: ainda não há um tafsir clássico em português de uso livre.', inArabic: 'Em árabe.', error: 'Não foi possível carregar o tafsir.', retry: 'Tentar de novo', covers: 'Explica os versículos' },
};

type Block = { kind: 'h' | 'p' | 'ar'; text: string };
type Result = { blocks: Block[]; verses: string[] };

const cache = new Map<string, Result>();
const ARABIC = /[؀-ۿ]/g;
const isArabic = (s: string) => (s.match(ARABIC)?.length || 0) > s.replace(/\s/g, '').length * 0.5;

// The API returns HTML; read it as text only, keeping headings and paragraphs.
function toBlocks(html: string): Block[] {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const out: Block[] = [];
  const push = (kind: Block['kind'], raw: string) => {
    const text = raw.replace(/\s+/g, ' ').trim();
    if (text) out.push({ kind: kind === 'p' && isArabic(text) ? 'ar' : kind, text });
  };
  const elements = Array.from(doc.body.children);
  if (!elements.length) {
    doc.body.textContent?.split(/\n+/).forEach(line => push('p', line));
    return out;
  }
  for (const el of elements) push(/^H\d$/.test(el.tagName) ? 'h' : 'p', el.textContent || '');
  return out;
}

async function fetchTafsir(source: number, key: string): Promise<Result> {
  const id = `${source}:${key}`;
  const hit = cache.get(id);
  if (hit) return hit;
  const res = await fetch(`https://api.quran.com/api/v4/tafsirs/${source}/by_ayah/${key}`);
  if (!res.ok) throw new Error(String(res.status));
  const json = await res.json();
  const result = { blocks: toBlocks(json.tafsir?.text || ''), verses: Object.keys(json.tafsir?.verses || {}) };
  cache.set(id, result);
  return result;
}

interface Props {
  surah: number;
  ayah: number;
  surahName: string;
  lang: string;
  onClose: () => void;
}

export function TafsirSheet({ surah, ayah, surahName, lang, onClose }: Props) {
  useScrollLock();
  const t = T[lang] || T.en;
  const sources = sourcesFor(lang);
  const [source, setSource] = useState(sources[0]);
  const [state, setState] = useState<{ status: 'loading' | 'error' } | { status: 'ok'; data: Result }>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const drag = useDragControls();
  const key = `${surah}:${ayah}`;

  useEffect(() => {
    let alive = true;
    setState({ status: 'loading' });
    fetchTafsir(source.id, key)
      .then(data => alive && setState({ status: 'ok', data }))
      .catch(() => alive && setState({ status: 'error' }));
    return () => { alive = false; };
  }, [source.id, key, attempt]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const note = lang === 'ar' ? '' : source.rtl ? t.inArabic : t.inEnglish;
  const verses = state.status === 'ok' ? state.data.verses : [];

  return (
    <motion.div className="fixed inset-0 z-50 flex items-end justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <button aria-label="Close" onClick={onClose} className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={`${t.title} ${key}`}
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', stiffness: 320, damping: 34 }}
        drag="y"
        dragControls={drag}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.6 }}
        onDragEnd={(_, info) => { if (info.offset.y > 120 || info.velocity.y > 600) onClose(); }}
        className="relative w-full max-w-lg max-h-[86vh] bg-canvas rounded-t-[28px] shadow-2xl flex flex-col"
      >
        <div onPointerDown={e => drag.start(e)} className="touch-none shrink-0">
        <div className="pt-2.5 pb-1 flex justify-center" aria-hidden>
          <span className="w-10 h-1.5 rounded-full bg-fg/15" />
        </div>
        <div className="flex items-start gap-3 px-5 pb-3">
          <div className="flex-1 min-w-0">
            <h2 className="text-[17px] font-semibold text-fg">{t.title} · {surahName} {key}</h2>
            {verses.length > 1 && (
              <p className="text-[12px] text-sage mt-0.5">{t.covers} {verses[0]}–{verses[verses.length - 1].split(':')[1]}</p>
            )}
          </div>
          <button onClick={onClose} aria-label="Close" className="w-9 h-9 -mr-1 rounded-full bg-fg/5 flex items-center justify-center text-sage">
            <X size={17} />
          </button>
        </div>
        </div>

        <div className="shrink-0 flex gap-2 px-5 pb-3 overflow-x-auto scrollbar-hide" role="tablist">
          {sources.map(s => (
            <button
              key={s.id}
              role="tab"
              aria-selected={s.id === source.id}
              onClick={() => setSource(s)}
              className={`shrink-0 px-3.5 py-1.5 rounded-full text-[13px] font-semibold transition-colors ${s.id === source.id ? 'bg-accent text-white' : 'bg-fg/[0.06] text-sage'}`}
            >
              {s.name}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain px-5 pb-[calc(env(safe-area-inset-bottom)+24px)]" dir={source.rtl ? 'rtl' : 'ltr'}>
          {note && <p className="text-[12px] text-sage mb-3" dir="ltr">{note}</p>}
          {state.status === 'loading' && (
            <div className="flex justify-center py-16"><Loader2 className="animate-spin text-gold" size={26} /></div>
          )}
          {state.status === 'error' && (
            <div className="text-center py-12" dir="ltr">
              <p className="text-[14px] text-sage">{t.error}</p>
              <button onClick={() => setAttempt(a => a + 1)} className="mt-3 text-[14px] font-semibold text-gold">{t.retry}</button>
            </div>
          )}
          {state.status === 'ok' && (
            <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} className="space-y-3">
              {state.data.blocks.map((b, i) =>
                b.kind === 'h' ? (
                  <h3 key={i} className="text-[15px] font-semibold text-gold pt-2">{b.text}</h3>
                ) : b.kind === 'ar' ? (
                  <p key={i} dir="rtl" className="font-arabic text-[19px] leading-loose text-fg text-right">{b.text}</p>
                ) : (
                  <p key={i} className={`text-fg/85 leading-relaxed ${source.rtl ? 'font-arabic text-[17px] leading-loose' : 'text-[15px]'}`}>{b.text}</p>
                ),
              )}
            </motion.div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
