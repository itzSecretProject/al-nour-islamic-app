import React, { lazy, Suspense, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BookMarked, BookOpen, Brain, CircleDot, Compass, GraduationCap, HandCoins, Play, ScrollText, Sun, Tent, UtensilsCrossed } from 'lucide-react';
import { useSettings } from '../settings/useSettings';
import { translations } from '../../shared/translations';

const overlayImports = {
  adhkar: () => import('../dhikr/AdhkarScreen').then(m => ({ default: m.AdhkarScreen })),
  names: () => import('../learn/NamesOfAllahScreen').then(m => ({ default: m.NamesOfAllahScreen })),
  memorize: () => import('../dhikr/MemorizeScreen').then(m => ({ default: m.MemorizeScreen })),
  khatmah: () => import('../quran/KhatmahScreen').then(m => ({ default: m.KhatmahScreen })),
  hajj: () => import('../learn/HajjUmrahScreen').then(m => ({ default: m.HajjUmrahScreen })),
  learn: () => import('../learn/LearnPrayerScreen').then(m => ({ default: m.LearnPrayerScreen })),
  zakat: () => import('./ZakatScreen').then(m => ({ default: m.ZakatScreen })),
  fasting: () => import('../fasting/FastingScreen').then(m => ({ default: m.FastingScreen })),
};
const overlays = {
  adhkar: lazy(overlayImports.adhkar),
  names: lazy(overlayImports.names),
  memorize: lazy(overlayImports.memorize),
  khatmah: lazy(overlayImports.khatmah),
  hajj: lazy(overlayImports.hajj),
  learn: lazy(overlayImports.learn),
  zakat: lazy(overlayImports.zakat),
  fasting: lazy(overlayImports.fasting),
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
    zakat: { title: 'Zakat', sub: 'Calculate what you owe' },
    fasting: { title: 'Fasting', sub: 'Suhoor, iftar & your log' },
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
    zakat: { title: 'Zakat', sub: 'Calcula lo que te toca pagar' },
    fasting: { title: 'Ayuno', sub: 'Suhoor, iftar y tu registro' },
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
    zakat: { title: 'الزكاة', sub: 'احسب زكاة مالك' },
    fasting: { title: 'الصيام', sub: 'السحور والإفطار وسجلك' },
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
    zakat: { title: 'Zakat', sub: 'Calculez votre zakat' },
    fasting: { title: 'Jeûne', sub: 'Suhour, iftar et suivi' },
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
    zakat: { title: 'Zakat', sub: 'Deine Zakat berechnen' },
    fasting: { title: 'Fasten', sub: 'Suhur, Iftar & Verlauf' },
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
    zakat: { title: 'Zekât', sub: 'Zekâtını hesapla' },
    fasting: { title: 'Oruç', sub: 'Sahur, iftar ve kayıt' },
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
    zakat: { title: 'Zakat', sub: 'Calcule o seu zakat' },
    fasting: { title: 'Jejum', sub: 'Suhoor, iftar e registro' },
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
    { id: 'qibla', icon: <Compass strokeWidth={1.6} /> },
    { id: 'tasbih', icon: <CircleDot strokeWidth={1.6} /> },
    { id: 'duas', icon: <BookOpen strokeWidth={1.6} /> },
    { id: 'adhkar', icon: <Sun strokeWidth={1.6} /> },
    { id: 'names', icon: <ScrollText strokeWidth={1.6} /> },
    { id: 'memorize', icon: <Brain strokeWidth={1.6} /> },
    {
      id: 'khatmah', icon: <BookMarked strokeWidth={1.6} />,
      badge: settings.khatmahActive ? `${Math.round(((settings.khatmahPagesRead || 0) / 604) * 100)}%` : undefined,
    },
    { id: 'hajj', icon: <Tent strokeWidth={1.6} /> },
    { id: 'fasting', icon: <UtensilsCrossed strokeWidth={1.6} /> },
    { id: 'zakat', icon: <HandCoins strokeWidth={1.6} /> },
    ...(settings.showLearnOnHome ? [{ id: 'learn' as const, icon: <GraduationCap strokeWidth={1.6} /> }] : []),
  ];

  const openTool = (id: Tool['id']) => {
    if (id === 'qibla' || id === 'tasbih' || id === 'duas') onNavigate(id);
    else setOpen(id);
  };

  const Overlay = open ? overlays[open] : null;

  const [featured, ...rest] = tools;
  const titleOf = (id: Tool['id']) =>
    id === 'tasbih' ? t.tabTasbih : id === 'duas' ? t.tabDuas : (copy[id] || T.en[id]).title;

  return (
    <div className="min-h-full px-5 pt-safe pb-28">
      <h1 className="text-center text-xl font-semibold text-fg pt-3 pb-5">{copy.heading}</h1>

      {/* Featured: Qibla */}
      <motion.button
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        whileTap={{ scale: 0.97 }}
        onClick={() => openTool(featured.id)}
        className="relative w-full overflow-hidden text-left rounded-3xl p-5 min-h-[128px] bg-gradient-to-br from-accent-bright via-accent to-accent-deep text-white shadow-[0_12px_28px_-12px_rgba(127,37,132,0.55)]"
      >
        <motion.span
          className="absolute -right-5 top-1/2 -translate-y-1/2 w-32 h-32 rounded-full bg-white/10 flex items-center justify-center [&>svg]:w-16 [&>svg]:h-16 text-white/90"
          animate={{ rotate: [0, 12, -8, 0] }}
          transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
        >
          {featured.icon}
        </motion.span>
        <span className="relative block max-w-[64%]">
          <span className="block text-[21px] leading-tight font-semibold">{titleOf(featured.id)}</span>
          <span className="block text-[13px] text-white/75 mt-1">{(copy[featured.id] || T.en[featured.id]).sub}</span>
          <span className="inline-flex items-center gap-1.5 mt-3 bg-white text-accent text-[13px] font-semibold px-3 py-1.5 rounded-lg">
            {copy.open} <Play size={10} fill="currentColor" />
          </span>
        </span>
      </motion.button>

      {/* Everything else: compact tiles, one screen on a phone */}
      <div className="mt-4 grid grid-cols-3 gap-3">
        {rest.map((tool, i) => (
          <motion.button
            key={tool.id}
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.28, delay: 0.05 + i * 0.04 }}
            whileTap={{ scale: 0.94 }}
            onClick={() => openTool(tool.id)}
            className="relative flex flex-col justify-between text-left aspect-[1/1.08] rounded-3xl p-3 bg-gradient-to-br from-accent-bright via-accent to-accent-deep text-white shadow-[0_10px_22px_-12px_rgba(127,37,132,0.55)] overflow-hidden"
          >
            <span className="w-10 h-10 rounded-2xl bg-white/15 flex items-center justify-center [&>svg]:w-[22px] [&>svg]:h-[22px]">
              {tool.icon}
            </span>
            {tool.badge && (
              <span className="absolute top-3 right-3 text-[11px] font-semibold tabular-nums bg-white text-accent px-1.5 py-0.5 rounded-full">{tool.badge}</span>
            )}
            <span className="text-[13px] leading-tight font-semibold line-clamp-2">{titleOf(tool.id)}</span>
          </motion.button>
        ))}
      </div>

      <Suspense fallback={null}>
        <AnimatePresence>
          {Overlay && <Overlay key={open} onClose={() => setOpen(null)} />}
        </AnimatePresence>
      </Suspense>
    </div>
  );
}
