import React, { lazy, Suspense, useEffect, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { BookMarked, BookOpen, Brain, CircleDot, Compass, GraduationCap, Play, Sparkles, Sun, Tent } from 'lucide-react';
import { useSettings } from '../settings/useSettings';
import { translations } from '../../shared/translations';

const overlayImports = {
  adhkar: () => import('../dhikr/AdhkarScreen').then(m => ({ default: m.AdhkarScreen })),
  names: () => import('../learn/NamesOfAllahScreen').then(m => ({ default: m.NamesOfAllahScreen })),
  memorize: () => import('../dhikr/MemorizeScreen').then(m => ({ default: m.MemorizeScreen })),
  khatmah: () => import('../quran/KhatmahScreen').then(m => ({ default: m.KhatmahScreen })),
  hajj: () => import('../learn/HajjUmrahScreen').then(m => ({ default: m.HajjUmrahScreen })),
  learn: () => import('../learn/LearnPrayerScreen').then(m => ({ default: m.LearnPrayerScreen })),
};
const overlays = {
  adhkar: lazy(overlayImports.adhkar),
  names: lazy(overlayImports.names),
  memorize: lazy(overlayImports.memorize),
  khatmah: lazy(overlayImports.khatmah),
  hajj: lazy(overlayImports.hajj),
  learn: lazy(overlayImports.learn),
};
type OverlayId = keyof typeof overlays;
export type ToolRoute = 'qibla' | 'tasbih' | 'duas';

type Copy = { title: string; sub: string };
type ToolCopy = { heading: string; open: string } & Record<ToolRoute | OverlayId, Copy>;
const T: Record<string, ToolCopy> = {
  en: {
    heading: 'Tools', open: 'Open',
    qibla: { title: 'Qibla Compass', sub: 'Find the direction of the Kaaba' },
    tasbih: { title: 'Tasbih', sub: 'Count your dhikr' },
    duas: { title: 'Duas', sub: 'Authentic supplications' },
    adhkar: { title: 'Adhkar', sub: 'Morning & evening remembrance' },
    names: { title: '99 Names of Allah', sub: 'Al-Asma ul-Husna' },
    memorize: { title: 'Memorize Duas', sub: 'Learn & test yourself' },
    khatmah: { title: 'Khatmah Plan', sub: 'Finish the Quran on schedule' },
    hajj: { title: 'Hajj & Umrah', sub: 'Step-by-step guide' },
    learn: { title: 'Learn to Pray', sub: 'Salah · Wudu · Ghusl' },
  },
  es: {
    heading: 'Herramientas', open: 'Abrir',
    qibla: { title: 'Brújula Qibla', sub: 'Encuentra la dirección de la Kaaba' },
    tasbih: { title: 'Tasbih', sub: 'Cuenta tu dhikr' },
    duas: { title: 'Duas', sub: 'Súplicas auténticas' },
    adhkar: { title: 'Adhkar', sub: 'Recuerdo de la mañana y la tarde' },
    names: { title: '99 Nombres de Allah', sub: 'Al-Asma ul-Husna' },
    memorize: { title: 'Memorizar Duas', sub: 'Aprende y ponte a prueba' },
    khatmah: { title: 'Plan de Khatmah', sub: 'Termina el Corán a tu ritmo' },
    hajj: { title: 'Hajj y Umrah', sub: 'Guía paso a paso' },
    learn: { title: 'Aprende a Rezar', sub: 'Salah · Wudu · Ghusl' },
  },
  ar: {
    heading: 'الأدوات', open: 'افتح',
    qibla: { title: 'بوصلة القبلة', sub: 'اتجاه الكعبة المشرفة' },
    tasbih: { title: 'المسبحة', sub: 'عدّ أذكارك' },
    duas: { title: 'الأدعية', sub: 'أدعية مأثورة' },
    adhkar: { title: 'الأذكار', sub: 'أذكار الصباح والمساء' },
    names: { title: 'أسماء الله الحسنى', sub: 'تسعة وتسعون اسمًا' },
    memorize: { title: 'حفظ الأدعية', sub: 'تعلّم واختبر نفسك' },
    khatmah: { title: 'خطة الختمة', sub: 'أكمل القرآن في موعده' },
    hajj: { title: 'الحج والعمرة', sub: 'دليل خطوة بخطوة' },
    learn: { title: 'تعلّم الصلاة', sub: 'الصلاة · الوضوء · الغسل' },
  },
  fr: {
    heading: 'Outils', open: 'Ouvrir',
    qibla: { title: 'Boussole Qibla', sub: 'La direction de la Kaaba' },
    tasbih: { title: 'Tasbih', sub: 'Comptez votre dhikr' },
    duas: { title: 'Duas', sub: 'Invocations authentiques' },
    adhkar: { title: 'Adhkar', sub: 'Rappels du matin et du soir' },
    names: { title: "99 Noms d'Allah", sub: 'Al-Asma ul-Husna' },
    memorize: { title: 'Mémoriser les Duas', sub: 'Apprends et teste-toi' },
    khatmah: { title: 'Plan de Khatmah', sub: 'Terminer le Coran à temps' },
    hajj: { title: 'Hajj et Omra', sub: 'Guide étape par étape' },
    learn: { title: 'Apprendre à Prier', sub: 'Salat · Woudou · Ghusl' },
  },
  de: {
    heading: 'Werkzeuge', open: 'Öffnen',
    qibla: { title: 'Qibla-Kompass', sub: 'Richtung der Kaaba finden' },
    tasbih: { title: 'Tasbih', sub: 'Dhikr zählen' },
    duas: { title: 'Duas', sub: 'Authentische Bittgebete' },
    adhkar: { title: 'Adhkar', sub: 'Morgen- und Abendgedenken' },
    names: { title: '99 Namen Allahs', sub: 'Al-Asma ul-Husna' },
    memorize: { title: 'Duas auswendig', sub: 'Lernen & testen' },
    khatmah: { title: 'Khatmah-Plan', sub: 'Den Koran planmäßig beenden' },
    hajj: { title: 'Hadsch & Umra', sub: 'Schritt für Schritt' },
    learn: { title: 'Beten lernen', sub: 'Salah · Wudu · Ghusl' },
  },
  tr: {
    heading: 'Araçlar', open: 'Aç',
    qibla: { title: 'Kıble Pusulası', sub: "Kâbe'nin yönünü bul" },
    tasbih: { title: 'Tesbih', sub: 'Zikrini say' },
    duas: { title: 'Dualar', sub: 'Sahih dualar' },
    adhkar: { title: 'Zikirler', sub: 'Sabah ve akşam zikirleri' },
    names: { title: "Allah'ın 99 İsmi", sub: 'Esmaül Hüsna' },
    memorize: { title: 'Duaları Ezberle', sub: 'Öğren ve test et' },
    khatmah: { title: 'Hatim Planı', sub: "Kur'an'ı planlı bitir" },
    hajj: { title: 'Hac ve Umre', sub: 'Adım adım rehber' },
    learn: { title: 'Namaz Öğren', sub: 'Namaz · Abdest · Gusül' },
  },
  pt: {
    heading: 'Ferramentas', open: 'Abrir',
    qibla: { title: 'Bússola Qibla', sub: 'A direção da Kaaba' },
    tasbih: { title: 'Tasbih', sub: 'Conte seu dhikr' },
    duas: { title: 'Duas', sub: 'Súplicas autênticas' },
    adhkar: { title: 'Adhkar', sub: 'Lembrança da manhã e da tarde' },
    names: { title: '99 Nomes de Allah', sub: 'Al-Asma ul-Husna' },
    memorize: { title: 'Memorizar Duas', sub: 'Aprenda e teste-se' },
    khatmah: { title: 'Plano de Khatmah', sub: 'Termine o Alcorão no prazo' },
    hajj: { title: 'Hajj e Umrah', sub: 'Guia passo a passo' },
    learn: { title: 'Aprenda a Rezar', sub: 'Salah · Wudu · Ghusl' },
  },
};

interface Tool {
  id: ToolRoute | OverlayId;
  icon: React.ReactNode;
  badge?: string;
}

export function ToolsScreen({ onNavigate }: { onNavigate: (route: ToolRoute) => void }) {
  const { settings } = useSettings();
  const lang = settings.language || 'es';
  const copy = T[lang] || T.en;
  const t = translations[lang] || translations.es;
  const [open, setOpen] = useState<OverlayId | null>(null);

  // Fetch the tool screens in idle time so they open instantly and work offline.
  useEffect(() => {
    const warm = () => Object.values(overlayImports).forEach(load => load());
    if ('requestIdleCallback' in window) window.requestIdleCallback(warm);
    else setTimeout(warm, 1500);
  }, []);

  const tools: Tool[] = [
    { id: 'qibla', icon: <Compass strokeWidth={1.25} /> },
    { id: 'tasbih', icon: <CircleDot strokeWidth={1.25} /> },
    { id: 'duas', icon: <BookOpen strokeWidth={1.25} /> },
    { id: 'adhkar', icon: <Sun strokeWidth={1.25} /> },
    { id: 'names', icon: <Sparkles strokeWidth={1.25} /> },
    { id: 'memorize', icon: <Brain strokeWidth={1.25} /> },
    {
      id: 'khatmah', icon: <BookMarked strokeWidth={1.25} />,
      badge: settings.khatmahActive ? `${Math.round(((settings.khatmahPagesRead || 0) / 604) * 100)}%` : undefined,
    },
    { id: 'hajj', icon: <Tent strokeWidth={1.25} /> },
    ...(settings.showLearnOnHome ? [{ id: 'learn' as const, icon: <GraduationCap strokeWidth={1.25} /> }] : []),
  ];

  const openTool = (id: Tool['id']) => {
    if (id === 'qibla' || id === 'tasbih' || id === 'duas') onNavigate(id);
    else setOpen(id);
  };

  const Overlay = open ? overlays[open] : null;

  return (
    <div className="min-h-full px-5 pt-safe pb-28">
      <h1 className="text-center text-xl font-semibold text-fg pt-3 pb-5">{copy.heading}</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {tools.map(tool => {
          const c = copy[tool.id] || T.en[tool.id];
          const title = tool.id === 'tasbih' ? t.tabTasbih : tool.id === 'duas' ? t.tabDuas : c.title;
          return (
            <button
              key={tool.id}
              onClick={() => openTool(tool.id)}
              className="relative overflow-hidden text-left rounded-3xl p-5 min-h-[150px] bg-gradient-to-br from-accent-bright via-accent to-accent-deep text-white shadow-[0_12px_28px_-12px_rgba(127,37,132,0.55)] active:scale-[0.98] transition"
            >
              <span className="absolute -right-6 top-1/2 -translate-y-1/2 w-36 h-36 rounded-full bg-white/10 flex items-center justify-center [&>svg]:w-20 [&>svg]:h-20 text-white/90">
                {tool.icon}
              </span>
              {tool.badge && (
                <span className="absolute top-4 right-4 text-xs font-semibold tabular-nums bg-white text-accent px-2 py-0.5 rounded-full">{tool.badge}</span>
              )}
              <span className="relative block max-w-[62%]">
                <span className="block text-[22px] leading-tight font-semibold">{title}</span>
                <span className="block text-[13px] text-white/75 mt-1">{c.sub}</span>
                <span className="inline-flex items-center gap-1.5 mt-4 bg-white text-accent text-[14px] font-semibold px-3.5 py-1.5 rounded-lg">
                  {copy.open} <Play size={11} fill="currentColor" />
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <Suspense fallback={null}>
        <AnimatePresence>
          {Overlay && <Overlay key={open} onClose={() => setOpen(null)} />}
        </AnimatePresence>
      </Suspense>
    </div>
  );
}
