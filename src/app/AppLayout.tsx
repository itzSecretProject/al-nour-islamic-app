import React from 'react';
import { Home, BookText, LayoutGrid, CalendarDays, Settings } from 'lucide-react';
import { useSettings } from '../features/settings/useSettings';
import { useUI } from '../shared/UIContext';
import { translations } from '../shared/translations';
import { Logo } from '../shared/Logo';

interface AppLayoutProps {
  children: React.ReactNode;
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export function AppLayout({ children, activeTab, setActiveTab }: AppLayoutProps) {
  const { settings } = useSettings();
  const { modalOpen } = useUI();

  const lang = settings.language || 'es';
  const t = translations[lang] || translations.es;

  const tabs = [
    { id: 'home', label: t.tabHome, icon: <Home size={22} /> },
    { id: 'quran', label: t.tabQuran, icon: <BookText size={22} /> },
    { id: 'tools', label: TOOLS_LABEL[lang] || TOOLS_LABEL.en, icon: <LayoutGrid size={22} /> },
    { id: 'calendar', label: t.calendarTitle, icon: <CalendarDays size={22} /> },
    { id: 'settings', label: t.tabSettings, icon: <Settings size={22} /> },
  ];
  // Qibla, Tasbih and Duas open from the Tools tab.
  const currentTab = ['qibla', 'tasbih', 'duas'].includes(activeTab) ? 'tools' : activeTab;

  // The immersive Qibla screen and full-screen sheets hide the navigation.
  const hideNav = activeTab === 'qibla' || modalOpen;

  return (
    <div className="app-container w-full h-[100dvh] bg-canvas text-fg overflow-hidden flex relative select-none">
      {/* Desktop sidebar (lg+) */}
      {!hideNav && (
        <aside className="hidden lg:flex flex-col w-64 shrink-0 h-full bg-surface border-r border-line px-4 py-6 z-30">
          <div className="flex items-center gap-2.5 px-2 mb-8">
            <Logo tone="purple" className="w-9 h-9" />
            <span className="font-bold text-fg tracking-tight">Al Nour</span>
          </div>
          <nav className="flex flex-col gap-1">
            {tabs.map((tab) => {
              const isActive = currentTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex items-center gap-3 px-3.5 py-3 rounded-2xl text-sm font-semibold transition-colors ${
                    isActive ? 'bg-gold/10 text-gold' : 'text-sage hover:text-fg hover:bg-fg/5'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>
      )}

      <div className="flex-1 flex flex-col min-w-0 relative">
        <main className="app-scroll flex-1 overflow-y-auto bg-transparent pb-28 lg:pb-10 w-full">
          <div className="max-w-5xl mx-auto w-full">{children}</div>
        </main>

        {/* Bottom tab bar (mobile/tablet): white sheet, icons only, a drop under the active one */}
        {!hideNav && (
          <nav className="lg:hidden absolute bottom-0 inset-x-0 z-30 grid grid-cols-5 bg-surface rounded-t-[28px] shadow-[0_-8px_30px_-12px_rgba(35,21,42,0.18)] safe-bottom">
            {tabs.map((tab) => {
              const isActive = currentTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  aria-label={tab.label}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative flex items-center justify-center h-16 transition-colors ${isActive ? 'text-gold' : 'text-sage/55 hover:text-sage'}`}
                >
                  {tab.icon}
                  {isActive && <span className="absolute bottom-1.5 w-3 h-2 rounded-t-full bg-gold" />}
                </button>
              );
            })}
          </nav>
        )}
      </div>
    </div>
  );
}

const TOOLS_LABEL: Record<string, string> = {
  en: 'Tools', es: 'Herramientas', ar: 'الأدوات', fr: 'Outils', de: 'Werkzeuge', tr: 'Araçlar', pt: 'Ferramentas',
};
