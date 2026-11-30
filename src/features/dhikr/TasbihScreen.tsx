import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  RotateCcw, Check, History, Trash2, Plus, X, LayoutList, Undo2,
  Volume2, VolumeX, Vibrate, VibrateOff, ArrowRight,
} from 'lucide-react';
import { motion, AnimatePresence, useDragControls } from 'motion/react';
import { useSettings } from '../settings/useSettings';
import { translations } from '../../shared/translations';
import { playBeadClickSound } from '../../shared/audio';
import { useUI } from '../../shared/UIContext';
import { ScreenHeader, ui } from '../../shared/ScreenHeader';
import { DHIKR_PRESETS, formatSources, presetLang } from './dhikrPresets';

interface Zikr {
  id: string | number;
  label: string;
  arabic: string;
  transliteration: string;
  translation: string;
  target: number;
  source?: string;
  custom?: boolean;
}

// Shape stored in localStorage for user-made dhikr (unchanged from v1).
interface StoredCustomZikr {
  id: number;
  arabic: string;
  transliteration: string;
  translation: string;
  target: number;
  custom: true;
}

interface TasbihRecord {
  date: string;
  zikr: string;
  count: number;
}

const CUSTOM_KEY = 'tasbih_custom_v1';
const HISTORY_KEY = 'tasbih_history';
const STATE_KEY = 'tasbih_state_v1'; // last selected dhikr + its running count

const TT: Record<string, Record<string, string>> = {
  en: { choose: 'Choose dhikr', all: 'All dhikr', suggested: 'From the Sunnah', mine: 'My dhikr', add: 'New dhikr', name: 'Name / transliteration', arabic: 'Arabic (optional)', meaning: 'Meaning (optional)', target: 'Target', save: 'Save', cancel: 'Cancel', delete: 'Delete this dhikr', completed: 'Completed', repeat: 'Repeat', next: 'Next', undo: 'Undo', reset: 'Reset', sound: 'Sound', vibration: 'Vibration', left: '{n} to go', tapHint: 'Tap the circle to count', close: 'Close' },
  es: { choose: 'Elegir dhikr', all: 'Todos los dhikr', suggested: 'De la Sunnah', mine: 'Mis dhikr', add: 'Nuevo dhikr', name: 'Nombre / transliteración', arabic: 'Árabe (opcional)', meaning: 'Significado (opcional)', target: 'Objetivo', save: 'Guardar', cancel: 'Cancelar', delete: 'Eliminar este dhikr', completed: 'Completado', repeat: 'Repetir', next: 'Siguiente', undo: 'Deshacer', reset: 'Reiniciar', sound: 'Sonido', vibration: 'Vibración', left: 'Faltan {n}', tapHint: 'Toca el círculo para contar', close: 'Cerrar' },
  ar: { choose: 'اختر الذكر', all: 'كل الأذكار', suggested: 'من السنة', mine: 'أذكاري', add: 'ذكر جديد', name: 'الاسم / النطق', arabic: 'العربية (اختياري)', meaning: 'المعنى (اختياري)', target: 'الهدف', save: 'حفظ', cancel: 'إلغاء', delete: 'حذف هذا الذكر', completed: 'اكتمل', repeat: 'إعادة', next: 'التالي', undo: 'تراجع', reset: 'تصفير', sound: 'الصوت', vibration: 'الاهتزاز', left: 'بقي {n}', tapHint: 'اضغط على الدائرة للعدّ', close: 'إغلاق' },
  fr: { choose: 'Choisir un dhikr', all: 'Tous les dhikr', suggested: 'Tirés de la Sunna', mine: 'Mes dhikr', add: 'Nouveau dhikr', name: 'Nom / translittération', arabic: 'Arabe (optionnel)', meaning: 'Sens (optionnel)', target: 'Objectif', save: 'Enregistrer', cancel: 'Annuler', delete: 'Supprimer ce dhikr', completed: 'Terminé', repeat: 'Recommencer', next: 'Suivant', undo: 'Retirer', reset: 'Remettre à zéro', sound: 'Son', vibration: 'Vibration', left: 'Encore {n}', tapHint: 'Touchez le cercle pour compter', close: 'Fermer' },
  de: { choose: 'Dhikr wählen', all: 'Alle Dhikr', suggested: 'Aus der Sunna', mine: 'Meine Dhikr', add: 'Neuer Dhikr', name: 'Name / Transliteration', arabic: 'Arabisch (optional)', meaning: 'Bedeutung (optional)', target: 'Ziel', save: 'Speichern', cancel: 'Abbrechen', delete: 'Diesen Dhikr löschen', completed: 'Geschafft', repeat: 'Wiederholen', next: 'Weiter', undo: 'Rückgängig', reset: 'Zurücksetzen', sound: 'Ton', vibration: 'Vibration', left: 'Noch {n}', tapHint: 'Tippe auf den Kreis, um zu zählen', close: 'Schließen' },
  tr: { choose: 'Zikir seç', all: 'Tüm zikirler', suggested: 'Sünnetten', mine: 'Zikirlerim', add: 'Yeni zikir', name: 'Ad / okunuş', arabic: 'Arapça (isteğe bağlı)', meaning: 'Anlamı (isteğe bağlı)', target: 'Hedef', save: 'Kaydet', cancel: 'İptal', delete: 'Bu zikri sil', completed: 'Tamamlandı', repeat: 'Tekrarla', next: 'Sonraki', undo: 'Geri al', reset: 'Sıfırla', sound: 'Ses', vibration: 'Titreşim', left: '{n} kaldı', tapHint: 'Saymak için daireye dokun', close: 'Kapat' },
  pt: { choose: 'Escolher dhikr', all: 'Todos os dhikr', suggested: 'Da Sunnah', mine: 'Meus dhikr', add: 'Novo dhikr', name: 'Nome / transliteração', arabic: 'Árabe (opcional)', meaning: 'Significado (opcional)', target: 'Objetivo', save: 'Salvar', cancel: 'Cancelar', delete: 'Excluir este dhikr', completed: 'Concluído', repeat: 'Repetir', next: 'Próximo', undo: 'Desfazer', reset: 'Zerar', sound: 'Som', vibration: 'Vibração', left: 'Faltam {n}', tapHint: 'Toque no círculo para contar', close: 'Fechar' },
};

const QUICK_TARGETS = [33, 99, 100, 1000];

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw) as T;
  } catch {}
  return fallback;
}

function writeJSON(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
}

function buzz(pattern: number | number[]) {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(pattern);
}

// Long phrases get a smaller Arabic size so the card stays compact.
function arabicSize(text: string) {
  if (text.length > 70) return 'text-[22px]';
  if (text.length > 30) return 'text-[25px]';
  return 'text-[30px]';
}

const hasArabic = (s: string) => /[؀-ۿ]/.test(s);

export function TasbihScreen({ onBack }: { onBack?: () => void } = {}) {
  const { settings, updateSetting } = useSettings();
  const lang = settings.language || 'es';
  const t = translations[lang] || translations.es;
  const tt = TT[lang] || TT.en;
  const pl = presetLang(lang);

  const [customZikrs, setCustomZikrs] = useState<StoredCustomZikr[]>(() => readJSON(CUSTOM_KEY, []));
  const presets: Zikr[] = DHIKR_PRESETS.map(p => ({
    id: p.id,
    label: p.label,
    arabic: p.arabic,
    transliteration: p.transliteration,
    translation: p.meaning[pl],
    target: p.target,
    source: formatSources(p, lang),
  }));
  const customs: Zikr[] = customZikrs.map(z => ({ ...z, label: z.transliteration }));
  const allZikrs = [...presets, ...customs];

  const [initialState] = useState(() => readJSON<{ id: string; count: number } | null>(STATE_KEY, null));
  const [selectedId, setSelectedId] = useState<string>(initialState?.id ?? DHIKR_PRESETS[0].id);
  const activeIndex = Math.max(0, allZikrs.findIndex(z => String(z.id) === selectedId));
  const activeZikr = allZikrs[activeIndex];
  const [count, setCount] = useState(() =>
    initialState && initialState.id === String(activeZikr.id) ? Math.min(initialState.count, activeZikr.target) : 0,
  );
  const [sessionTotal, setSessionTotal] = useState(0);
  const [history, setHistory] = useState<TasbihRecord[]>(() => readJSON(HISTORY_KEY, []));

  const [sheet, setSheet] = useState<null | 'picker' | 'add' | 'history'>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [formName, setFormName] = useState('');
  const [formArabic, setFormArabic] = useState('');
  const [formMeaning, setFormMeaning] = useState('');
  const [formTarget, setFormTarget] = useState('33');

  const isComplete = count >= activeZikr.target;
  const progress = Math.min(count / activeZikr.target, 1);
  const nextZikr = allZikrs[(activeIndex + 1) % allZikrs.length];

  // Hide the bottom nav while any sheet is open.
  const { pushModal, popModal } = useUI();
  useEffect(() => {
    if (!sheet) return;
    pushModal();
    return () => popModal();
  }, [sheet, pushModal, popModal]);

  // Remember where the user left off.
  useEffect(() => {
    writeJSON(STATE_KEY, { id: String(activeZikr.id), count });
  }, [activeZikr.id, count]);

  // Keep the active chip in view.
  const chipRefs = useRef(new Map<string, HTMLButtonElement>());
  useEffect(() => {
    chipRefs.current.get(String(activeZikr.id))?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [activeZikr.id]);

  const saveCurrentProgressToHistory = (amount: number) => {
    if (amount <= 0) return;
    const dateStr = new Date().toLocaleDateString(lang === 'ar' ? 'ar-SA' : 'en-US');
    const name = activeZikr.label;
    const updated = [...history];
    const idx = updated.findIndex(h => h.date === dateStr && h.zikr === name);
    if (idx !== -1) updated[idx] = { ...updated[idx], count: updated[idx].count + amount };
    else updated.push({ date: dateStr, zikr: name, count: amount });
    if (updated.length > 15) updated.shift();
    setHistory(updated);
    writeJSON(HISTORY_KEY, updated);
  };

  const handlePress = () => {
    if (isComplete) return;
    if (settings.tasbihSounds) playBeadClickSound();

    const next = count + 1;
    setCount(next);
    setSessionTotal(s => s + 1);

    if (settings.tasbihHaptics) {
      if (next === activeZikr.target) {
        // Distinct completion buzz so you feel the cycle end without looking.
        buzz([60, 70, 60, 70, 140]);
      } else if (next % 33 === 0) {
        // Milestone tick every 33 (subhanallah / alhamdulillah / allahu-akbar boundaries).
        buzz([40, 50, 40]);
      } else {
        const strength = settings.tasbihHapticStrength;
        buzz(strength === 'light' ? 15 : strength === 'heavy' ? 65 : 35);
      }
    }

    if (next === activeZikr.target) saveCurrentProgressToHistory(activeZikr.target);
  };

  const handleUndo = () => {
    if (count <= 0 || isComplete) return;
    setCount(c => c - 1);
    setSessionTotal(s => Math.max(0, s - 1));
  };

  const handleReset = () => {
    if (count > 0 && !isComplete) saveCurrentProgressToHistory(count);
    setCount(0);
  };

  const selectZikr = (id: string | number) => {
    if (String(id) === String(activeZikr.id)) return;
    if (count > 0 && !isComplete) saveCurrentProgressToHistory(count);
    setSelectedId(String(id));
    setCount(0);
    setConfirmDelete(false);
  };

  const persistCustom = (list: StoredCustomZikr[]) => {
    setCustomZikrs(list);
    writeJSON(CUSTOM_KEY, list);
  };

  const saveCustomZikr = () => {
    const name = formName.trim();
    if (!name) return;
    const target = Math.max(1, Math.min(10000, parseInt(formTarget) || 33));
    const newZikr: StoredCustomZikr = {
      id: Date.now(),
      arabic: formArabic.trim() || name,
      transliteration: name,
      translation: formMeaning.trim(),
      target,
      custom: true,
    };
    if (count > 0 && !isComplete) saveCurrentProgressToHistory(count);
    persistCustom([...customZikrs, newZikr]);
    setSelectedId(String(newZikr.id));
    setCount(0);
    setFormName('');
    setFormArabic('');
    setFormMeaning('');
    setFormTarget('33');
    setSheet(null);
  };

  const deleteActiveCustom = () => {
    if (!activeZikr.custom) return;
    persistCustom(customZikrs.filter(z => z.id !== activeZikr.id));
    setSelectedId(DHIKR_PRESETS[0].id);
    setCount(0);
    setConfirmDelete(false);
  };

  const clearHistory = () => {
    try { localStorage.removeItem(HISTORY_KEY); } catch {}
    setHistory([]);
    setConfirmClear(false);
  };

  const arabicIsReal = hasArabic(activeZikr.arabic);

  return (
    <div className="min-h-full bg-canvas text-fg pb-28">
      <ScreenHeader
        title={t.tabTasbih}
        subtitle={sessionTotal > 0 ? `${t.tasbihSessionTotal}: ${sessionTotal}` : undefined}
        onBack={onBack}
        right={
          <button
            onClick={() => setSheet('history')}
            aria-label={t.tasbihHistory}
            className="w-11 h-11 rounded-full flex items-center justify-center text-fg hover:bg-fg/5 active:scale-95 transition"
          >
            <History size={21} />
          </button>
        }
      />

      <div className="max-w-md mx-auto">
        {/* Dhikr chips */}
        <div className="flex gap-2 overflow-x-auto scrollbar-hide px-4 py-2">
          <motion.button
            whileTap={{ scale: 0.96 }}
            onClick={() => setSheet('picker')}
            aria-label={tt.choose}
            className="shrink-0 w-11 h-11 rounded-full bg-surface text-gold border border-line flex items-center justify-center"
          >
            <LayoutList size={19} />
          </motion.button>
          {allZikrs.map(z => {
            const active = String(z.id) === String(activeZikr.id);
            return (
              <motion.button
                key={z.id}
                ref={el => { if (el) chipRefs.current.set(String(z.id), el); else chipRefs.current.delete(String(z.id)); }}
                whileTap={{ scale: 0.96 }}
                onClick={() => selectZikr(z.id)}
                aria-pressed={active}
                className={`shrink-0 h-11 px-4 rounded-full flex items-center gap-2 text-[14px] font-medium whitespace-nowrap transition-colors ${
                  active ? 'bg-accent text-white shadow-[0_8px_18px_-10px_rgba(127,37,132,0.8)]' : 'bg-surface text-fg border border-line'
                }`}
              >
                {z.label}
                <span className={`text-[12px] tabular-nums ${active ? 'text-white/75' : 'text-sage'}`}>{z.target}</span>
              </motion.button>
            );
          })}
          <motion.button
            whileTap={{ scale: 0.96 }}
            onClick={() => setSheet('add')}
            className={`shrink-0 h-11 px-4 flex items-center gap-1.5 text-[14px] font-medium whitespace-nowrap ${ui.chip}`}
          >
            <Plus size={16} />
            {tt.add}
          </motion.button>
        </div>

        <div className="px-4">
          {/* Active dhikr card */}
          <AnimatePresence mode="wait" initial={false}>
            <motion.section
              key={activeZikr.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
              className={`${ui.card} relative mt-2 px-5 pt-5 pb-4 text-center`}
            >
              {activeZikr.custom && (
                <button
                  onClick={() => setConfirmDelete(v => !v)}
                  aria-label={tt.delete}
                  className="absolute top-1.5 end-1.5 w-11 h-11 rounded-full flex items-center justify-center text-sage hover:text-fg hover:bg-fg/5 transition"
                >
                  <Trash2 size={17} />
                </button>
              )}
              {arabicIsReal ? (
                <p dir="rtl" className={`font-arabic text-fg leading-[1.8] ${arabicSize(activeZikr.arabic)} ${activeZikr.custom ? 'px-8' : ''}`}>
                  {activeZikr.arabic}
                </p>
              ) : null}
              {(!arabicIsReal || activeZikr.transliteration !== activeZikr.arabic) && (
                <p dir="auto" className={`text-gold font-semibold leading-snug ${arabicIsReal ? 'mt-2 text-[15px]' : 'text-[20px] px-8'}`}>
                  {activeZikr.transliteration}
                </p>
              )}
              {activeZikr.translation && (
                <p dir="auto" className="mt-1.5 text-[14px] text-sage leading-relaxed">{activeZikr.translation}</p>
              )}
              {activeZikr.source && <p className="mt-3 text-[12px] text-sage/80">{activeZikr.source}</p>}

              <AnimatePresence initial={false}>
                {confirmDelete && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="flex gap-2 pt-4">
                      <button
                        onClick={() => setConfirmDelete(false)}
                        className="flex-1 h-11 rounded-2xl bg-canvas text-fg text-[14px] font-medium active:scale-[0.98] transition"
                      >
                        {tt.cancel}
                      </button>
                      <button
                        onClick={deleteActiveCustom}
                        className="flex-1 h-11 rounded-2xl bg-red-50 text-red-700 text-[14px] font-semibold active:scale-[0.98] transition"
                      >
                        {tt.delete}
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.section>
          </AnimatePresence>

          {/* Counter */}
          <div className="flex justify-center pt-5 pb-2">
            <Counter
              count={count}
              target={activeZikr.target}
              progress={progress}
              complete={isComplete}
              completedLabel={tt.completed}
              onPress={handlePress}
            />
          </div>

          {/* Status / completion actions */}
          <div className="min-h-[48px] flex items-center justify-center">
            <AnimatePresence mode="wait" initial={false}>
              {isComplete ? (
                <motion.div
                  key="done"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  transition={{ duration: 0.25 }}
                  className="flex w-full gap-2"
                >
                  <motion.button
                    whileTap={{ scale: 0.96 }}
                    onClick={() => setCount(0)}
                    className="h-12 px-5 rounded-2xl bg-surface text-gold border border-line font-semibold text-[15px] flex items-center justify-center gap-2"
                  >
                    <RotateCcw size={17} />
                    {tt.repeat}
                  </motion.button>
                  {allZikrs.length > 1 && (
                    <motion.button
                      whileTap={{ scale: 0.96 }}
                      onClick={() => selectZikr(nextZikr.id)}
                      className="flex-1 min-w-0 h-12 px-4 rounded-2xl bg-accent text-white font-semibold text-[15px] flex items-center justify-center gap-2 shadow-[0_10px_22px_-12px_rgba(127,37,132,0.8)]"
                    >
                      <span className="truncate">{tt.next}: {nextZikr.label}</span>
                      <ArrowRight size={17} className="shrink-0 rtl:rotate-180" />
                    </motion.button>
                  )}
                </motion.div>
              ) : (
                <motion.p
                  key="hint"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="text-[14px] text-sage tabular-nums"
                >
                  {count === 0 ? tt.tapHint : tt.left.replace('{n}', String(activeZikr.target - count))}
                </motion.p>
              )}
            </AnimatePresence>
          </div>

          {/* Controls */}
          <div className={`${ui.card} mt-3 grid grid-cols-4 py-2`}>
            <ControlButton label={tt.undo} onClick={handleUndo} disabled={count === 0 || isComplete}>
              <Undo2 size={20} />
            </ControlButton>
            <ControlButton label={tt.reset} onClick={handleReset} disabled={count === 0}>
              <RotateCcw size={20} />
            </ControlButton>
            <ControlButton
              label={tt.sound}
              title={t.tasbihSoundsOpt}
              active={settings.tasbihSounds}
              onClick={() => updateSetting('tasbihSounds', !settings.tasbihSounds)}
            >
              {settings.tasbihSounds ? <Volume2 size={20} /> : <VolumeX size={20} />}
            </ControlButton>
            <ControlButton
              label={tt.vibration}
              title={t.tasbihHapticsOpt}
              active={settings.tasbihHaptics}
              onClick={() => updateSetting('tasbihHaptics', !settings.tasbihHaptics)}
            >
              {settings.tasbihHaptics ? <Vibrate size={20} /> : <VibrateOff size={20} />}
            </ControlButton>
          </div>
        </div>
      </div>

      {/* Dhikr picker */}
      <Sheet open={sheet === 'picker'} onClose={() => setSheet(null)} title={tt.all} closeLabel={tt.close}>
        <PickerSection title={tt.suggested}>
          {presets.map(z => (
            <PickerRow key={z.id} zikr={z} active={String(z.id) === String(activeZikr.id)} onSelect={() => { selectZikr(z.id); setSheet(null); }} />
          ))}
        </PickerSection>
        {customs.length > 0 && (
          <PickerSection title={tt.mine}>
            {customs.map(z => (
              <PickerRow key={z.id} zikr={z} active={String(z.id) === String(activeZikr.id)} onSelect={() => { selectZikr(z.id); setSheet(null); }} />
            ))}
          </PickerSection>
        )}
        <motion.button
          whileTap={{ scale: 0.96 }}
          onClick={() => setSheet('add')}
          className={`mt-4 w-full h-12 flex items-center justify-center gap-2 text-[15px] font-semibold rounded-2xl bg-gold/10 text-gold`}
        >
          <Plus size={18} />
          {tt.add}
        </motion.button>
      </Sheet>

      {/* New custom dhikr */}
      <Sheet open={sheet === 'add'} onClose={() => setSheet(null)} title={tt.add} closeLabel={tt.close}>
        <div className="space-y-3">
          <input
            type="text"
            value={formName}
            onChange={e => setFormName(e.target.value)}
            placeholder={tt.name}
            className="w-full h-12 bg-canvas border border-line rounded-2xl px-4 text-base text-fg placeholder:text-sage focus:outline-none focus:border-gold"
          />
          <input
            type="text"
            value={formArabic}
            onChange={e => setFormArabic(e.target.value)}
            placeholder={tt.arabic}
            dir="rtl"
            className="w-full h-12 bg-canvas border border-line rounded-2xl px-4 text-lg font-arabic text-fg placeholder:text-sage focus:outline-none focus:border-gold"
          />
          <input
            type="text"
            value={formMeaning}
            onChange={e => setFormMeaning(e.target.value)}
            placeholder={tt.meaning}
            className="w-full h-12 bg-canvas border border-line rounded-2xl px-4 text-base text-fg placeholder:text-sage focus:outline-none focus:border-gold"
          />
          <div>
            <label htmlFor="tasbih-target" className="block text-[13px] font-medium text-sage mb-1.5">{tt.target}</label>
            <div className="flex gap-2">
              <input
                id="tasbih-target"
                type="number"
                inputMode="numeric"
                min={1}
                max={10000}
                value={formTarget}
                onChange={e => setFormTarget(e.target.value)}
                className="w-24 h-12 bg-canvas border border-line rounded-2xl px-4 text-base text-fg tabular-nums focus:outline-none focus:border-gold"
              />
              <div className="flex-1 flex gap-1.5 overflow-x-auto scrollbar-hide">
                {QUICK_TARGETS.map(n => (
                  <button
                    key={n}
                    onClick={() => setFormTarget(String(n))}
                    className={`shrink-0 h-12 min-w-12 px-3 rounded-2xl text-[14px] font-medium tabular-nums transition-colors ${
                      formTarget === String(n) ? 'bg-accent text-white' : 'bg-gold/10 text-gold'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <motion.button
            whileTap={{ scale: 0.96 }}
            onClick={saveCustomZikr}
            disabled={!formName.trim()}
            className="w-full h-12 mt-2 rounded-2xl bg-accent text-white font-semibold text-[15px] disabled:opacity-40 transition-opacity"
          >
            {tt.save}
          </motion.button>
        </div>
      </Sheet>

      {/* History */}
      <Sheet open={sheet === 'history'} onClose={() => { setSheet(null); setConfirmClear(false); }} title={t.tasbihHistory} closeLabel={tt.close}>
        <p className="text-[13px] text-sage mb-2">{t.tasbihRecentSessions}</p>
        {history.length === 0 ? (
          <div className="py-10 flex flex-col items-center gap-3 text-sage">
            <div className="w-12 h-12 rounded-full bg-gold/10 text-gold flex items-center justify-center">
              <History size={22} />
            </div>
            <p className="text-[14px]">{t.tasbihNoRecords}</p>
          </div>
        ) : (
          <>
            <ul className="divide-y divide-line">
              {[...history].reverse().map((rec, idx) => (
                <motion.li
                  key={`${rec.date}-${rec.zikr}-${idx}`}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: Math.min(idx, 10) * 0.03 }}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <p dir="auto" className="text-[15px] font-medium text-fg truncate">{rec.zikr}</p>
                    <p className="text-[12px] text-sage mt-0.5">{rec.date}</p>
                  </div>
                  <span className="shrink-0 text-[15px] font-semibold text-gold tabular-nums">+{rec.count}</span>
                </motion.li>
              ))}
            </ul>
            <div className="mt-4">
              <AnimatePresence mode="wait" initial={false}>
                {confirmClear ? (
                  <motion.div key="confirm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex gap-2">
                    <button
                      onClick={() => setConfirmClear(false)}
                      className="flex-1 h-12 rounded-2xl bg-canvas text-fg text-[15px] font-medium active:scale-[0.98] transition"
                    >
                      {t.tasbihCancelClear}
                    </button>
                    <button
                      onClick={clearHistory}
                      className="flex-1 h-12 rounded-2xl bg-red-50 text-red-700 text-[15px] font-semibold active:scale-[0.98] transition"
                    >
                      {t.tasbihConfirmClear}
                    </button>
                  </motion.div>
                ) : (
                  <motion.button
                    key="clear"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={() => setConfirmClear(true)}
                    className="w-full h-12 rounded-2xl bg-canvas text-red-700 text-[15px] font-medium flex items-center justify-center gap-2 active:scale-[0.98] transition"
                  >
                    <Trash2 size={16} />
                    {t.tasbihClear}
                  </motion.button>
                )}
              </AnimatePresence>
            </div>
          </>
        )}
      </Sheet>
    </div>
  );
}

/* ------------------------------------------------------------------ */

const RING_R = 46;

function Counter({
  count, target, progress, complete, completedLabel, onPress,
}: {
  count: number;
  target: number;
  progress: number;
  complete: boolean;
  completedLabel: string;
  onPress: () => void;
}) {
  return (
    <div className="relative w-[244px] h-[244px] flex items-center justify-center select-none">
      {/* Progress ring */}
      <svg className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none" viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r={RING_R} fill="none" strokeWidth="2.5" className="stroke-line" />
        <motion.circle
          cx="50" cy="50" r={RING_R}
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          className="stroke-gold"
          initial={false}
          animate={{ pathLength: progress, opacity: progress > 0 ? 1 : 0 }}
          transition={{ type: 'spring', stiffness: 140, damping: 22 }}
        />
      </svg>

      {/* Tap ripple, re-mounted on every count */}
      {count > 0 && !complete && (
        <motion.span
          key={count}
          aria-hidden="true"
          className="absolute w-[196px] h-[196px] rounded-full bg-gold/15 pointer-events-none"
          initial={{ scale: 1, opacity: 0.9 }}
          animate={{ scale: 1.16, opacity: 0 }}
          transition={{ duration: 0.55, ease: 'easeOut' }}
        />
      )}

      {/* Completion halo: two soft waves, once */}
      <AnimatePresence>
        {complete && [0, 0.35].map(delay => (
          <motion.span
            key={delay}
            aria-hidden="true"
            className="absolute w-[196px] h-[196px] rounded-full border-2 border-gold/40 pointer-events-none"
            initial={{ scale: 1, opacity: 0.8 }}
            animate={{ scale: 1.3, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.3, delay, ease: 'easeOut' }}
          />
        ))}
      </AnimatePresence>

      <motion.button
        onClick={onPress}
        whileTap={complete ? undefined : { scale: 0.96 }}
        animate={complete ? { scale: [1, 1.04, 1] } : { scale: 1 }}
        transition={{ duration: 0.45 }}
        aria-label={complete ? completedLabel : `${count} / ${target}`}
        aria-live="polite"
        className={`relative w-[196px] h-[196px] rounded-full overflow-hidden flex flex-col items-center justify-center touch-manipulation focus:outline-none focus-visible:ring-4 focus-visible:ring-gold/30 bg-gradient-to-br from-accent-bright via-accent to-accent-deep text-white shadow-[0_22px_40px_-18px_rgba(127,37,132,0.75)] ${
          complete ? 'cursor-default' : 'cursor-pointer'
        }`}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          {complete ? (
            <motion.span
              key="done"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ type: 'spring', stiffness: 260, damping: 20 }}
              className="flex flex-col items-center"
            >
              <svg width="64" height="64" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <motion.path
                  d="M5 12.5l4.5 4.5L19 7.5"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.45, delay: 0.1, ease: 'easeOut' }}
                />
              </svg>
              <span className="mt-1 text-[15px] font-semibold">{completedLabel}</span>
              <span className="text-[13px] text-white/75 tabular-nums">{target} / {target}</span>
            </motion.span>
          ) : (
            <motion.span
              key="count"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="flex flex-col items-center"
            >
              <span className="relative h-[70px] w-[160px] overflow-hidden flex items-center justify-center">
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span
                    key={count}
                    initial={{ y: 28, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: -28, opacity: 0 }}
                    transition={{ type: 'spring', stiffness: 520, damping: 34 }}
                    className="text-[60px] leading-none font-semibold tabular-nums tracking-tight"
                  >
                    {count}
                  </motion.span>
                </AnimatePresence>
              </span>
              <span className="text-[15px] text-white/75 tabular-nums">/ {target}</span>
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>
    </div>
  );
}

function ControlButton({
  label, title, onClick, disabled, active, children,
}: {
  label: string;
  title?: string;
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
  children: React.ReactNode;
}) {
  return (
    <motion.button
      whileTap={disabled ? undefined : { scale: 0.96 }}
      onClick={onClick}
      disabled={disabled}
      aria-label={title ?? label}
      aria-pressed={active}
      className="flex flex-col items-center justify-center gap-1 min-h-[60px] rounded-2xl disabled:opacity-35 transition-opacity"
    >
      <span
        className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
          active === undefined ? 'text-fg' : active ? 'bg-gold/10 text-gold' : 'text-sage'
        }`}
      >
        {children}
      </span>
      <span className="text-[12px] text-sage leading-none">{label}</span>
    </motion.button>
  );
}

function PickerSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-3">
      <p className="text-[13px] font-medium text-sage mb-1">{title}</p>
      <div className="divide-y divide-line">{children}</div>
    </div>
  );
}

function PickerRow({ zikr, active, onSelect }: { key?: React.Key; zikr: Zikr; active: boolean; onSelect: () => void }) {
  return (
    <button
      onClick={onSelect}
      aria-pressed={active}
      className="w-full flex items-center gap-3 py-3 text-start active:bg-fg/[0.03] transition-colors"
    >
      <div className="flex-1 min-w-0">
        <p dir="auto" className={`text-[15px] font-semibold truncate ${active ? 'text-gold' : 'text-fg'}`}>{zikr.label}</p>
        {hasArabic(zikr.arabic) && (
          <p dir="rtl" className="font-arabic text-[17px] text-fg/80 truncate text-start leading-[1.7]">{zikr.arabic}</p>
        )}
        {zikr.translation && <p dir="auto" className="text-[13px] text-sage truncate">{zikr.translation}</p>}
      </div>
      <span className={`shrink-0 h-8 min-w-10 px-2.5 flex items-center justify-center text-[13px] font-semibold tabular-nums ${ui.chip}`}>
        {zikr.target}
      </span>
      <span className="shrink-0 w-6 flex justify-center text-gold">{active && <Check size={18} strokeWidth={2.6} />}</span>
    </button>
  );
}

function Sheet({
  open, onClose, title, closeLabel, children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  closeLabel: string;
  children: React.ReactNode;
}) {
  const drag = useDragControls();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="sheet"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-end justify-center"
        >
          <div className="absolute inset-0 bg-fg/40" onClick={onClose} aria-hidden="true" />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 32, stiffness: 320 }}
            drag="y"
            dragControls={drag}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.7 }}
            onDragEnd={(_, info) => { if (info.offset.y > 90 || info.velocity.y > 600) onClose(); }}
            className="relative w-full max-w-md max-h-[85vh] flex flex-col bg-surface text-fg rounded-t-3xl shadow-[0_-12px_40px_-16px_rgba(35,21,42,0.35)]"
          >
            <div onPointerDown={e => drag.start(e)} className="pt-2.5 pb-1 cursor-grab touch-none">
              <div className="w-10 h-1.5 rounded-full bg-line mx-auto" />
            </div>
            <div className="flex items-center justify-between gap-3 ps-5 pe-2 h-12 shrink-0">
              <h2 className="text-[18px] font-semibold text-fg truncate">{title}</h2>
              <button
                onClick={onClose}
                aria-label={closeLabel}
                className="w-11 h-11 rounded-full flex items-center justify-center text-sage hover:text-fg hover:bg-fg/5 transition"
              >
                <X size={20} />
              </button>
            </div>
            <div
              className="overflow-y-auto overscroll-contain px-5 pt-1"
              style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}
            >
              {children}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
