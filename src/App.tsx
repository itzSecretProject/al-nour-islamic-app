import React, { useState, useEffect, Suspense, lazy } from 'react';
import { AppLayout } from './app/AppLayout';
import { HomeScreen } from './features/home/HomeScreen';
import { PrayerProvider, usePrayerData } from './features/prayer/PrayerContext';
import { SettingsProvider } from './features/settings/SettingsContext';
import { SalahTrackerProvider } from './features/prayer/SalahTrackerContext';
import { MemorizationProvider } from './features/dhikr/MemorizationContext';
import { UIProvider } from './shared/UIContext';
import { useSettings } from './features/settings/useSettings';
import { useReminders } from './features/notifications/useReminders';
import { usePushNotifications } from './features/notifications/usePushNotifications';
import { useBackgroundDownloader } from './features/quran/useBackgroundDownloader';
import { useTheme } from './app/useTheme';
import { useAdhanBridge } from './features/notifications/useAdhanBridge';
import { usePushHeartbeat } from './features/notifications/usePushHeartbeat';
import { LoadingScreen } from './app/LoadingScreen';
import { IOSInstallPrompt } from './app/IOSInstallPrompt';
import { motion, AnimatePresence, MotionConfig } from 'motion/react';

// Keep the import factories so we can both lazy-load and warm them up after the
// first paint — that way switching tabs never shows the loading screen again.
const importQibla = () => import('./features/qibla/QiblaScreen').then(m => ({ default: m.QiblaScreen }));
const importTasbih = () => import('./features/dhikr/TasbihScreen').then(m => ({ default: m.TasbihScreen }));
const importDuas = () => import('./features/dhikr/DuasScreen').then(m => ({ default: m.DuasScreen }));
const importQuran = () => import('./features/quran/QuranScreen').then(m => ({ default: m.QuranScreen }));
const importTools = () => import('./features/tools/ToolsScreen').then(m => ({ default: m.ToolsScreen }));
const importCalendar = () => import('./features/prayer/HijriCalendarScreen').then(m => ({ default: m.HijriCalendarScreen }));
const importSettings = () => import('./features/settings/SettingsScreen').then(m => ({ default: m.SettingsScreen }));

const QiblaScreen = lazy(importQibla);
const TasbihScreen = lazy(importTasbih);
const DuasScreen = lazy(importDuas);
const QuranScreen = lazy(importQuran);
const SettingsScreen = lazy(importSettings);
const ToolsScreen = lazy(importTools);
const CalendarScreen = lazy(importCalendar);

function preloadScreens() {
  // Fire all dynamic imports so the chunks are cached before the user navigates.
  importQuran(); importQibla(); importTasbih(); importDuas(); importSettings(); importTools(); importCalendar();
}

const RTL_LANGS = new Set(['ar', 'ur', 'fa']);

function MainApp() {
  const [activeTab, setActiveTab] = useState('home');
  const [quranRequest, setQuranRequest] = useState<{ surah: number; at: number } | null>(null);
  // Forget a surah request once the user leaves the Quran tab, so coming back
  // shows the list (or whatever they had open) instead of reopening it.
  useEffect(() => {
    if (activeTab !== 'quran') setQuranRequest(null);
  }, [activeTab]);
  const openSurah = (surah: number) => {
    setQuranRequest({ surah, at: Date.now() });
    setActiveTab('quran');
  };
  const { loading } = usePrayerData();
  const { settings } = useSettings();

  useEffect(() => {
    const isRTL = RTL_LANGS.has(settings.language);
    document.documentElement.dir = isRTL ? 'rtl' : 'ltr';
    document.documentElement.lang = settings.language || 'en';
  }, [settings.language]);

  useTheme();
  // Fallback in-app reminders (when app is open)
  useReminders();
  // Background push notifications via server (when app is closed)
  usePushNotifications();
  // Initialize background Quran audio downloader
  useBackgroundDownloader();
  // Play the chosen adhan when a background push arrives and the app is alive
  useAdhanBridge();
  // Catch up on any missed prayer notifications whenever the user opens the app
  usePushHeartbeat();

  // Warm up all lazy screens right after first paint so tab switches are instant
  // (no loading screen flash). Uses idle time to avoid blocking the first render.
  useEffect(() => {
    const ric = (window as any).requestIdleCallback || ((cb: () => void) => setTimeout(cb, 200));
    ric(() => preloadScreens());
  }, []);

  const renderScreen = () => {
    switch (activeTab) {
      case 'home':
        return <HomeScreen onOpenSettings={() => setActiveTab('settings')} onOpenSurah={openSurah} />;
      case 'quran':
        return <QuranScreen openRequest={quranRequest} />;
      case 'tools':
        return <ToolsScreen onNavigate={setActiveTab} />;
      case 'calendar':
        return <CalendarScreen />;
      case 'qibla':
        return <QiblaScreen onBack={() => setActiveTab('tools')} />;
      case 'tasbih':
        return <TasbihScreen onBack={() => setActiveTab('tools')} />;
      case 'duas':
        return <DuasScreen onBack={() => setActiveTab('tools')} />;
      case 'settings':
        return <SettingsScreen />;
      default:
        return <HomeScreen onOpenSettings={() => setActiveTab('settings')} />;
    }
  };

  return (
    <>
      <AnimatePresence>
        {loading && <LoadingScreen />}
      </AnimatePresence>
      <IOSInstallPrompt lang={settings.language} />
      <AppLayout activeTab={activeTab} setActiveTab={setActiveTab}>
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 12, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.99 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="h-full w-full bg-transparent"
          >
            <Suspense fallback={
              <div className="flex items-center justify-center py-32">
                <div className="w-6 h-6 rounded-full border-[2.5px] border-fg/10 border-t-gold animate-spin" />
              </div>
            }>
              {renderScreen()}
            </Suspense>
          </motion.div>
        </AnimatePresence>
      </AppLayout>
    </>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
    <UIProvider>
        <SettingsProvider>
          <PrayerProvider>
            <SalahTrackerProvider>
              <MemorizationProvider>
                <MainApp />
              </MemorizationProvider>
            </SalahTrackerProvider>
          </PrayerProvider>
        </SettingsProvider>
    </UIProvider>
    </MotionConfig>
  );
}
