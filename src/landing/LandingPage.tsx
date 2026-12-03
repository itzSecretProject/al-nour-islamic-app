import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft, ArrowRight, ArrowUpRight, Bell, BookOpen, BookText, CalendarDays, ChevronDown,
  CircleDot, Compass, Download, Smartphone, GraduationCap, HandHeart, Languages, MapPin, LampCeiling, Sun,
  Sunrise, Sunset, WifiOff, Clock, SunDim,
} from 'lucide-react';
import { MosqueSilhouette } from '../shared/MosqueSilhouette';
import { Logo } from '../shared/Logo';
import { COPY, landingLang } from './copy';

export const APP_OPENED_KEY = 'al_nour_app_opened';

// The landing uses the blue brand palette; the app keeps its purple theme, so
// the phone mockups (which show the real app) switch back to it.
const BLUE_THEME = {
  '--color-gold': '#1a73e8',
  '--color-accent': '#1668dc',
  '--color-accent-bright': '#46b3ff',
  '--color-accent-deep': '#0b47b0',
  '--color-line': '#e2eaf5',
  '--color-fg': '#0f1b2d',
  '--color-sage': '#5b6b80',
} as React.CSSProperties;

const APP_THEME = {
  '--color-gold': '#8d2a8b',
  '--color-accent': '#7f2584',
  '--color-accent-bright': '#a8399f',
  '--color-accent-deep': '#561560',
  '--color-line': '#ebe3ee',
  '--color-fg': '#23152a',
  '--color-sage': '#7c6f84',
} as React.CSSProperties;

function openApp() {
  try { localStorage.setItem(APP_OPENED_KEY, '1'); } catch {}
  window.location.href = '/app';
}

const reveal = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-60px' },
  transition: { duration: 0.5, ease: [0.16, 1, 0.3, 1] as const },
};

// Organic "wavy" frame like the hero image in the reference design.
function useBlobPath(waves = 9, amp = 0.035) {
  return useMemo(() => {
    const pts: string[] = [];
    const n = 180;
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * Math.PI * 2;
      const r = 0.46 + amp * Math.sin(waves * t);
      pts.push(`${(0.5 + r * Math.cos(t)).toFixed(4)},${(0.5 + r * Math.sin(t)).toFixed(4)}`);
    }
    return `M${pts.join('L')}Z`;
  }, [waves, amp]);
}

/* ── Mini app screens (HTML replicas of the real UI) ─────────────────────── */

function PhoneFrame({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`relative rounded-[2.2rem] bg-[#16101a] p-2 shadow-[0_30px_60px_-20px_rgba(35,21,42,0.55)] ${className}`}>
      <div className="relative overflow-hidden rounded-[1.8rem] bg-canvas h-full" style={APP_THEME}>
        <div className="absolute top-2 left-1/2 -translate-x-1/2 w-16 h-4 rounded-full bg-[#16101a] z-10" />
        {children}
      </div>
    </div>
  );
}

function MiniHome({ es }: { es: boolean }) {
  const rows: [React.ComponentType<{ size?: number; className?: string }>, string, string, boolean?][] = [
    [Sunrise, 'Fajr', '06:42'],
    [Sun, 'Dhuhr', '13:58'],
    [SunDim, 'Asr', '16:41', true],
    [Sunset, 'Maghrib', '19:07'],
    [LampCeiling, 'Isha', '20:32'],
  ];
  return (
    <div className="pt-8 px-3 pb-3 text-left">
      <p className="text-center text-[10px] font-semibold text-fg whitespace-nowrap">20 Jumada al-Akhirah 1448</p>
      <p className="text-center text-[8px] text-sage">{es ? 'Lunes, 30 de noviembre' : 'Monday, November 30'}</p>
      <div className="relative mt-2.5 overflow-hidden rounded-2xl p-3 text-white bg-gradient-to-br from-accent-bright via-accent to-accent-deep">
        <MosqueSilhouette className="absolute -right-1 bottom-0 w-[64%] text-black/30" />
        <p className="relative text-[8px] text-white/85">As-salamu Alaykum</p>
        <p className="relative mt-1.5 text-[22px] leading-none font-bold tabular-nums">14:35</p>
        <p className="relative mt-1 text-[7px] text-white/80">{es ? 'Faltan 2 h 06 min para Asr' : '2 h 06 min left until Asr'}</p>
      </div>
      <div className="mt-2.5 rounded-2xl bg-surface p-2.5 shadow-sm">
        <p className="text-[10px] font-semibold text-fg mb-1">{es ? 'Horarios de hoy' : "Today's schedule"}</p>
        {rows.map(([Icon, name, time, next]) => (
          <div key={name} className={`flex items-center gap-1.5 py-1 border-t border-line first:border-0 text-[9px] ${next ? 'text-gold font-semibold' : 'text-fg'}`}>
            <Icon size={10} />
            <span className="flex-1">{name}</span>
            <span className="tabular-nums">{time}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function MiniQibla({ es }: { es: boolean }) {
  return (
    <div className="h-full pt-9 flex flex-col items-center bg-gradient-to-b from-accent to-accent-deep text-white relative overflow-hidden">
      <p className="text-[11px] font-semibold">{es ? 'Dirección de la Qibla' : 'Qibla direction'}</p>
      <p className="mt-2 text-[9px] bg-white/15 rounded-lg px-2.5 py-1">104° · 4 830 km</p>
      <div className="relative mt-5 w-32 h-32 rounded-full bg-[#3a0d43] shadow-[inset_0_4px_16px_rgba(0,0,0,0.45),0_0_0_6px_rgba(255,255,255,0.07)]">
        <div className="absolute inset-0" style={{ transform: 'rotate(-20deg)' }}>
          <div className="absolute left-1/2 top-[12%] h-[38%] w-[46%] -translate-x-1/2" style={{ clipPath: 'polygon(50% 100%, 0 0, 100% 0)', background: 'linear-gradient(to top, rgba(255,255,255,0.02), rgba(255,255,255,0.25))' }} />
          <span className="absolute left-1/2 top-[6%] -translate-x-1/2 w-5 h-5 rounded-sm bg-[#1b1b1f] border-t-[3px] border-[#d9b25a]" />
          <span className="absolute left-1/2 bottom-[8%] -translate-x-1/2 text-xs italic text-white/40">N</span>
        </div>
        <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/20" />
      </div>
      <MosqueSilhouette className="absolute bottom-0 inset-x-0 w-full text-[#3a0d43]" />
    </div>
  );
}

function MiniTasbih({ es }: { es: boolean }) {
  return (
    <div className="h-full pt-9 px-3 flex flex-col items-center">
      <p className="text-[11px] font-semibold text-fg">Tasbih</p>
      <div className="mt-3 w-full rounded-2xl bg-surface p-3 text-center shadow-sm">
        <p className="font-arabic text-lg text-fg" dir="rtl">سُبْحَانَ اللَّهِ</p>
        <p className="text-[9px] font-semibold text-gold">SubhanAllah</p>
        <p className="text-[8px] text-sage">{es ? 'Glorificado sea Allah' : 'Glory be to Allah'}</p>
      </div>
      <div className="relative mt-6 w-28 h-28">
        <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90">
          <circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" strokeWidth="5" className="text-gold/15" />
          <circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" className="text-gold" strokeDasharray="289" strokeDashoffset="113" />
        </svg>
        <div className="absolute inset-[10px] rounded-full bg-gradient-to-br from-accent-bright to-accent-deep text-white flex flex-col items-center justify-center">
          <span className="text-2xl font-bold tabular-nums">20</span>
          <span className="text-[8px] text-white/75">/ 33</span>
        </div>
      </div>
    </div>
  );
}

/* ── Page ─────────────────────────────────────────────────────────────────── */

export default function LandingPage() {
  const lang = landingLang();
  const es = lang === 'es';
  const c = COPY[lang];
  const blob = useBlobPath();
  const [slide, setSlide] = useState(0);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const screens = [<MiniHome es={es} />, <MiniQibla es={es} />, <MiniTasbih es={es} />];
  const stripIcons = [Clock, BookText, Compass, CircleDot, GraduationCap];
  const stepIcons = [Smartphone, MapPin, Bell];
  const audienceIcons = [GraduationCap, Bell, BookOpen, HandHeart];
  const featureIcons = [Clock, Bell, Compass, MapPin, BookText, Languages, CircleDot, CalendarDays, WifiOff];

  return (
    <div className="min-h-screen bg-white text-fg font-sans overflow-x-hidden" style={BLUE_THEME}>
      {/* Nav */}
      <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-md border-b border-line/60">
        <div className="max-w-6xl mx-auto px-5 h-16 flex items-center gap-6">
          <a href="/bienvenida" className="flex items-center gap-2 font-semibold text-[17px]">
            <Logo tone="blue" className="w-8 h-8" />
            Al Nour
          </a>
          <nav className="hidden md:flex items-center gap-7 mx-auto text-[14px] text-fg/80">
            <a href="#funciones" className="hover:text-gold">{c.nav.features}</a>
            <a href="#para-quien" className="hover:text-gold">{c.nav.audience}</a>
            <a href="#preguntas" className="hover:text-gold">{c.nav.faq}</a>
          </nav>
          <button onClick={openApp} className="ml-auto md:ml-0 h-10 px-4 rounded-xl border border-line text-[14px] font-semibold text-gold hover:bg-gold/5">
            {c.nav.open}
          </button>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="max-w-6xl mx-auto px-5 pt-12 md:pt-20 pb-10 grid md:grid-cols-[1.1fr_1fr] gap-10 items-center">
          <motion.div {...reveal}>
            <h1 className="text-[40px] md:text-[60px] leading-[1.05] font-semibold tracking-tight">
              {c.hero.line1}
              <br />
              <span className="italic font-bold text-gold">{c.hero.line2}</span>
            </h1>
            <p className="mt-5 text-[16px] md:text-[17px] leading-relaxed text-fg/70 max-w-xl">{c.hero.sub}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <motion.button whileTap={{ scale: 0.96 }} onClick={openApp} className="h-12 px-6 rounded-xl bg-accent text-white font-semibold shadow-[0_12px_24px_-10px_rgba(26,115,232,0.6)] hover:bg-accent-deep">
                {c.hero.primary}
              </motion.button>
              <a href="#preguntas" onClick={() => setOpenFaq(4)} className="h-12 px-5 rounded-xl border border-line font-semibold text-gold flex items-center gap-1.5 hover:bg-gold/5">
                {c.hero.secondary} <ArrowUpRight size={16} />
              </a>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
            className="relative mx-auto w-full max-w-[460px] aspect-square"
          >
            <svg width="0" height="0" className="absolute">
              <defs>
                <clipPath id="landing-blob" clipPathUnits="objectBoundingBox"><path d={blob} /></clipPath>
              </defs>
            </svg>
            <div className="absolute inset-0 bg-gradient-to-br from-accent-bright via-accent to-accent-deep" style={{ clipPath: 'url(#landing-blob)' }}>
              <MosqueSilhouette className="absolute bottom-[8%] left-1/2 -translate-x-1/2 w-[80%] text-black/25" />
            </div>
            {/* decorative dots and crosses around the frame */}
            {[[4, 22], [92, 14], [86, 70], [8, 78], [60, 2], [96, 44]].map(([x, y], i) => (
              <motion.span
                key={i}
                className="absolute text-gold text-lg leading-none select-none"
                style={{ left: `${x}%`, top: `${y}%` }}
                animate={{ opacity: [0.35, 1, 0.35] }}
                transition={{ duration: 3, delay: i * 0.4, repeat: Infinity }}
              >
                {i % 2 ? '·' : '+'}
              </motion.span>
            ))}
            <motion.div
              className="absolute left-1/2 top-[8%] -translate-x-1/2 w-[46%]"
              animate={{ y: [0, -8, 0] }}
              transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
            >
              <PhoneFrame className="aspect-[9/18.5]"><MiniHome es={es} /></PhoneFrame>
            </motion.div>
          </motion.div>
        </section>

        {/* Feature strip (in place of the partner logos) */}
        <section className="max-w-6xl mx-auto px-5 py-8">
          <div className="flex flex-wrap justify-center md:justify-between gap-x-8 gap-y-4 text-fg/55">
            {c.strip.map((label, i) => {
              const Icon = stripIcons[i];
              return (
                <motion.span key={label} {...reveal} transition={{ ...reveal.transition, delay: i * 0.06 }} className="flex items-center gap-2 text-[17px] md:text-[20px] font-semibold tracking-tight">
                  <Icon size={22} /> {label}
                </motion.span>
              );
            })}
          </div>
        </section>

        {/* Three steps to get started */}
        <section className="max-w-6xl mx-auto px-5 pt-14 pb-4">
          <motion.h2 {...reveal} className="text-[28px] md:text-[36px] font-semibold tracking-tight">{c.steps.title}</motion.h2>
          <ol className="mt-8 grid md:grid-cols-3 gap-8 md:gap-10">
            {c.steps.items.map(([title, text], i) => {
              const Icon = stepIcons[i];
              return (
                <motion.li key={title} {...reveal} transition={{ ...reveal.transition, delay: i * 0.1 }} className="relative pl-14">
                  <span className="absolute left-0 top-0 w-10 h-10 rounded-full border-2 border-gold/30 text-gold flex items-center justify-center text-[15px] font-semibold tabular-nums">
                    {i + 1}
                  </span>
                  <Icon className="w-6 h-6 text-gold mb-3" strokeWidth={1.6} />
                  <p className="text-[18px] font-semibold">{title}</p>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-fg/65">{text}</p>
                </motion.li>
              );
            })}
          </ol>
        </section>

        {/* Purpose + app screens carousel */}
        <section className="max-w-6xl mx-auto px-5 py-16 md:py-24 grid md:grid-cols-2 gap-12 items-center">
          <motion.div {...reveal}>
            <h2 className="text-[36px] md:text-[44px] font-semibold tracking-tight">{c.purpose.title}</h2>
            <p className="mt-5 text-[15px] leading-relaxed text-fg/70">{c.purpose.p1}</p>
            <p className="mt-4 text-[15px] leading-relaxed text-fg/70">{c.purpose.p2}</p>
            <a href="#preguntas" className="mt-6 inline-flex items-center gap-1.5 h-11 px-4 rounded-xl border border-line text-[14px] font-semibold text-gold hover:bg-gold/5">
              {c.purpose.more} <ArrowUpRight size={15} />
            </a>
          </motion.div>
          <motion.div {...reveal} className="relative mx-auto w-full max-w-[420px]">
            <div className="absolute inset-0 translate-x-3 translate-y-3 rotate-2 rounded-[2rem] bg-gold/15" />
            <div className="relative rounded-[2rem] bg-gradient-to-br from-gold/10 to-gold/5 p-8 pt-14 overflow-hidden">
              <span className="absolute top-4 left-4 text-[12px] font-medium px-3 py-1 rounded-full bg-white text-gold shadow-sm">{c.purpose.chip}</span>
              <div className="relative mx-auto w-[62%] aspect-[9/18.5]">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={slide}
                    initial={{ opacity: 0, x: 40 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -40 }}
                    transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute inset-0"
                  >
                    <PhoneFrame className="h-full">{screens[slide]}</PhoneFrame>
                  </motion.div>
                </AnimatePresence>
              </div>
              <div className="absolute bottom-5 right-5 flex gap-2">
                {[[-1, ArrowLeft], [1, ArrowRight]].map(([d, Icon]) => {
                  const I = Icon as typeof ArrowLeft;
                  return (
                    <button
                      key={d as number}
                      aria-label={d === -1 ? 'Previous' : 'Next'}
                      onClick={() => setSlide(s => (s + (d as number) + screens.length) % screens.length)}
                      className="w-10 h-10 rounded-full bg-white text-gold shadow flex items-center justify-center hover:scale-105 transition"
                    >
                      <I size={18} />
                    </button>
                  );
                })}
              </div>
            </div>
          </motion.div>
        </section>

        {/* Audience (in place of the category cards) */}
        <section id="para-quien" className="max-w-6xl mx-auto px-5 py-10 scroll-mt-20">
          <motion.h2 {...reveal} className="text-center text-[32px] md:text-[40px] font-semibold tracking-tight">{c.audience.title}</motion.h2>
          <div className="mt-10 grid grid-cols-2 md:grid-cols-4 gap-4">
            {c.audience.items.map(([title, text], i) => {
              const Icon = audienceIcons[i];
              return (
                <motion.button
                  key={title}
                  {...reveal}
                  transition={{ ...reveal.transition, delay: i * 0.08 }}
                  whileHover={{ y: -4 }}
                  onClick={openApp}
                  className="text-left group"
                >
                  <span className="relative block aspect-[4/3] rounded-2xl overflow-hidden bg-gradient-to-br from-accent-bright via-accent to-accent-deep">
                    <Icon className="absolute right-4 bottom-4 w-12 h-12 text-white/85" strokeWidth={1.4} />
                    <MosqueSilhouette className="absolute -left-4 bottom-0 w-2/3 text-black/15" />
                  </span>
                  <span className="mt-3 flex items-center justify-between gap-2">
                    <span className="text-[15px] font-semibold">{title}</span>
                    <ArrowUpRight size={16} className="text-gold shrink-0 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition" />
                  </span>
                  <span className="block mt-1 text-[13px] text-fg/60 leading-snug">{text}</span>
                </motion.button>
              );
            })}
          </div>
        </section>

        {/* Features masonry (in place of the photo gallery) */}
        <section id="funciones" className="max-w-6xl mx-auto px-5 py-16 md:py-24 scroll-mt-20">
          <motion.h2 {...reveal} className="text-center text-[32px] md:text-[40px] font-semibold tracking-tight">{c.features.title}</motion.h2>
          <div className="mt-10 rounded-[2rem] bg-gold/[0.06] p-3 md:p-4 columns-1 sm:columns-2 md:columns-3 gap-3 md:gap-4">
            {c.features.items.map(([title, text], i) => {
              const Icon = featureIcons[i];
              const filled = i % 3 === 0;
              const tall = i % 4 === 1;
              return (
                <motion.div
                  key={title}
                  {...reveal}
                  transition={{ ...reveal.transition, delay: (i % 3) * 0.08 }}
                  className={`break-inside-avoid mb-3 md:mb-4 rounded-2xl p-6 flex flex-col justify-end ${tall ? 'min-h-[230px]' : 'min-h-[170px]'} ${
                    filled ? 'bg-gradient-to-br from-accent-bright via-accent to-accent-deep text-white' : 'bg-white text-fg shadow-[0_10px_30px_-20px_rgba(35,21,42,0.4)]'
                  }`}
                >
                  <Icon className={`w-8 h-8 mb-auto ${filled ? 'text-white/90' : 'text-gold'}`} strokeWidth={1.6} />
                  <p className="mt-8 text-[18px] font-semibold">{title}</p>
                  <p className={`mt-1 text-[14px] leading-snug ${filled ? 'text-white/75' : 'text-fg/60'}`}>{text}</p>
                </motion.div>
              );
            })}
          </div>
        </section>

        {/* FAQ (in place of testimonials) */}
        <section id="preguntas" className="max-w-3xl mx-auto px-5 pb-20 scroll-mt-20">
          <motion.h2 {...reveal} className="text-center text-[32px] md:text-[40px] font-semibold tracking-tight">{c.faq.title}</motion.h2>
          <div className="mt-10 space-y-3">
            {c.faq.items.map(([q, a], i) => (
              <motion.div key={q} {...reveal} className="rounded-2xl border border-line bg-white">
                <button
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  aria-expanded={openFaq === i}
                  className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left text-[16px] font-semibold"
                >
                  {q}
                  <ChevronDown size={18} className={`text-gold shrink-0 transition-transform ${openFaq === i ? 'rotate-180' : ''}`} />
                </button>
                <AnimatePresence initial={false}>
                  {openFaq === i && (
                    <motion.p
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25 }}
                      className="overflow-hidden px-5 text-[15px] leading-relaxed text-fg/70"
                    >
                      <span className="block pb-4">{a}</span>
                    </motion.p>
                  )}
                </AnimatePresence>
              </motion.div>
            ))}
          </div>
        </section>

        {/* Final CTA */}
        <section className="max-w-6xl mx-auto px-5 pb-16">
          <motion.div {...reveal} className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-accent-bright via-accent to-accent-deep text-white px-7 py-12 md:px-14 md:py-16">
            <MosqueSilhouette className="absolute right-0 bottom-0 w-[55%] md:w-[38%] text-black/25" />
            <h2 className="relative text-[30px] md:text-[42px] font-semibold tracking-tight max-w-lg">{c.cta.title}</h2>
            <p className="relative mt-3 text-[15px] text-white/80 max-w-md">{c.cta.sub}</p>
            <motion.button whileTap={{ scale: 0.96 }} onClick={openApp} className="relative mt-7 h-12 px-6 rounded-xl bg-white text-accent font-semibold inline-flex items-center gap-2">
              <Download size={18} /> {c.cta.button}
            </motion.button>
          </motion.div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="max-w-6xl mx-auto px-5 py-8 flex flex-col md:flex-row items-center justify-between gap-3 text-[13px] text-fg/55">
          <span className="flex items-center gap-2 font-semibold text-fg"><Logo tone="blue" className="w-6 h-6" /> Al Nour</span>
          <span>{c.footer}</span>
        </div>
      </footer>
    </div>
  );
}
