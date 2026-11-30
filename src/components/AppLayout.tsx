import React, { useRef } from 'react';
import { Home, Compass, CircleDot, BookOpen, BookText, Settings } from 'lucide-react';
import { useSettings } from '../hooks/useSettings';
import { usePrayerData } from '../context/PrayerContext';
import { useUI } from '../context/UIContext';
import { translations } from '../utils/translations';
import { getSeasonalWallpaper } from '../utils/islamicDays';

interface AppLayoutProps {
  children: React.ReactNode;
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export function AppLayout({ children, activeTab, setActiveTab }: AppLayoutProps) {
  const { settings, showAuthModal } = useSettings();
  const { prayerData } = usePrayerData();
  const { modalOpen } = useUI();

  const lang = settings.language || 'es';
  const t = translations[lang] || translations.es;

  // Hold-to-slide gesture state for the liquid-glass nav.
  const navRef = useRef<HTMLElement | null>(null);
  const pressing = useRef(false);
  const lastTab = useRef(activeTab);

  const tabs = [
    { id: 'home', label: t.tabHome, icon: <Home size={20} /> },
    { id: 'quran', label: t.tabQuran, icon: <BookText size={20} /> },
    { id: 'qibla', label: t.tabQibla, icon: <Compass size={20} /> },
    { id: 'tasbih', label: t.tabTasbih, icon: <CircleDot size={20} /> },
    { id: 'duas', label: t.tabDuas, icon: <BookOpen size={20} /> },
  ];
  // Phones get five tabs (Settings lives behind the gear on Home);
  // the desktop sidebar has room for all of them.
  const sidebarTabs = [...tabs, { id: 'settings', label: t.tabSettings, icon: <Settings size={20} /> }];

  // Seasonal auto-wallpaper (e.g. Mount Arafat on the Day of Arafah) overrides the
  // user's pick only while a special Islamic day/season is active, if enabled.
  // Uses the same Hijri date the API returns (shown across the app) for consistency.
  const hijriDay = prayerData ? parseInt(prayerData.date.hijri.day) : 0;
  const hijriMonth = prayerData?.date.hijri.month.number ?? 0;
  const seasonalWallpaper = settings.autoWallpaper && hijriDay
    ? getSeasonalWallpaper(hijriDay, hijriMonth)
    : null;
  const effectiveWallpaper = seasonalWallpaper || settings.wallpaper;

  const getBackgroundStyle = () => {
    switch (effectiveWallpaper) {
      case 'arafat':
        return {
          backgroundImage: 'linear-gradient(rgba(2, 44, 34, 0.75), rgba(1, 20, 16, 0.88)), url("/arafat_wallpaper.png")',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        };
      case 'mosque':
        return {
          backgroundImage: 'linear-gradient(rgba(2, 24, 44, 0.75), rgba(1, 10, 20, 0.88)), url("/mosque_night_wp.png")',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        };
      case 'navy_gold':
        return {
          backgroundImage: 'linear-gradient(rgba(10, 25, 47, 0.75), rgba(2, 12, 27, 0.88)), url("/navy_gold_wp.png")',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        };
      case 'charcoal':
        return {
          background: 'linear-gradient(135deg, #121214 0%, #1e1e24 50%, #0a0a0c 100%)',
        };
      case 'midnight':
        return {
          background: 'linear-gradient(135deg, #0F172A 0%, #1E293B 50%, #020617 100%)',
        };
      case 'plum':
        return {
          background: 'linear-gradient(135deg, #2E1065 0%, #4C1D95 50%, #1E1B4B 100%)',
        };
      case 'rose':
        return {
          background: 'linear-gradient(135deg, #4C0519 0%, #881337 50%, #1F0A14 100%)',
        };
      case 'ocean':
        return {
          background: 'linear-gradient(135deg, #042F2E 0%, #0E7490 50%, #022027 100%)',
        };
      case 'emerald':
      default:
        return {
          background: 'radial-gradient(120% 60% at 50% 0%, #0f3a2e 0%, #0a241d 45%, #06140f 100%)',
        };
    }
  };

  const tabIdFromX = (clientX: number): string | null => {
    const el = navRef.current;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const rel = clientX - r.left;
    const idx = Math.max(0, Math.min(tabs.length - 1, Math.floor((rel / r.width) * tabs.length)));
    return tabs[idx].id;
  };

  const selectFromPointer = (clientX: number) => {
    const id = tabIdFromX(clientX);
    if (id && id !== lastTab.current) {
      lastTab.current = id;
      if (navigator.vibrate) navigator.vibrate(7); // subtle tactile tick while sliding
      setActiveTab(id);
    } else if (id) {
      lastTab.current = id;
      setActiveTab(id);
    }
  };

  // Hide the nav on the immersive Qibla map, behind the account sheet, and
  // whenever any full-screen modal/sheet is open (incl. the new-dhikr form).
  const hideNav = activeTab === 'qibla' || (showAuthModal && activeTab === 'settings') || modalOpen;

  return (
    <div
      style={getBackgroundStyle()}
      className="app-container w-full h-[100dvh] text-fg overflow-hidden flex relative transition-all duration-700 select-none"
    >
      {/* Desktop sidebar navigation (lg+) — keeps the phone bottom-bar on mobile */}
      {!hideNav && (
        <aside className="hidden lg:flex flex-col w-64 shrink-0 h-full bg-black/20 backdrop-blur-xl border-r border-white/10 px-4 py-6 z-30">
          <div className="flex items-center gap-2.5 px-2 mb-8">
            <img src="/icon-192.png" alt="Al Nour" className="w-9 h-9 rounded-xl" />
            <span className="font-bold text-white tracking-tight">Al Nour</span>
          </div>
          <nav className="flex flex-col gap-1.5">
            {sidebarTabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-3 px-3.5 py-3 rounded-2xl text-sm font-semibold transition-all ${
                    isActive
                      ? 'bg-white/[0.06] border border-transparent text-gold'
                      : 'text-white/55 hover:text-white hover:bg-white/5 border border-transparent'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
          <div className="mt-auto px-2 text-xs text-white/25 tabular-nums">Al Nour · web</div>
        </aside>
      )}

      <div className="flex-1 flex flex-col min-w-0 relative">
      <main className="app-scroll flex-1 overflow-y-auto bg-transparent pb-28 lg:pb-10 w-full">
        <div className="max-w-5xl mx-auto w-full">
          {children}
        </div>
      </main>

      {/* Bottom tab bar — docked like a native tab bar (mobile/tablet) */}
      {!hideNav && (
        <nav
          ref={navRef}
          onPointerDown={(e) => {
            pressing.current = true;
            lastTab.current = activeTab;
            (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
            selectFromPointer(e.clientX);
          }}
          onPointerMove={(e) => { if (pressing.current) selectFromPointer(e.clientX); }}
          onPointerUp={() => { pressing.current = false; }}
          onPointerCancel={() => { pressing.current = false; }}
          className="lg:hidden absolute bottom-0 inset-x-0 z-30 grid grid-cols-5 bg-canvas/85 backdrop-blur-xl border-t border-white/[0.06] safe-bottom touch-none"
        >
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-1 pt-2 pb-1.5 min-h-[52px] transition-colors ${
                  isActive ? 'text-gold' : 'text-sage/60 hover:text-sage'
                }`}
              >
                {tab.icon}
                <span className="text-[11px] font-medium">{tab.label}</span>
              </button>
            );
          })}
        </nav>
      )}
      </div>
    </div>
  );
}
