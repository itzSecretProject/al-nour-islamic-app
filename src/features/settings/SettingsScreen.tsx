import React, { useState, useEffect, useRef } from 'react';
import { useSettings } from './useSettings';
import { isAccountable } from './SettingsContext';
import { usePrayerData } from '../prayer/PrayerContext';
import { translations } from '../../shared/translations';
import { SUNNI_METHODS } from '../prayer/prayerTime';
import { playAdhanSound } from '../../shared/audio';
import {
  Bell, BellOff, Clock, Palette, MapPin,
  Play, Pause, RefreshCw, Navigation,
  Map, Search, Globe, RotateCcw, ShieldCheck, ShieldAlert, BookOpen, ChevronRight, ChevronLeft
} from 'lucide-react';
import { LearnPrayerScreen } from '../learn/LearnPrayerScreen';
import { AnimatePresence } from 'motion/react';

const LOCATION_T: Record<string, string> = {
  en: 'Location', es: 'Ubicación', ar: 'الموقع', fr: 'Lieu', de: 'Ort', tr: 'Konum', pt: 'Local',
};

const LOCALIZED_PRAYERS: Record<string, Record<string, string>> = {
  en: { Fajr: 'Fajr', Sunrise: 'Sunrise', Dhuhr: 'Dhuhr', Asr: 'Asr', Maghrib: 'Maghrib', Isha: 'Isha' },
  es: { Fajr: 'Fajr', Sunrise: 'Amanecer', Dhuhr: 'Dhuhr', Asr: 'Asr', Maghrib: 'Maghrib', Isha: 'Isha' },
  ar: { Fajr: 'الفجر', Sunrise: 'الشروق', Dhuhr: 'الظهر', Asr: 'العصر', Maghrib: 'المغرب', Isha: 'العشاء' },
  fr: { Fajr: 'Fajr', Sunrise: 'Lever du soleil', Dhuhr: 'Dhuhr', Asr: 'Asr', Maghrib: 'Maghrib', Isha: 'Isha' },
  de: { Fajr: 'Fadschr', Sunrise: 'Sonnenaufgang', Dhuhr: 'Duhr', Asr: 'Asr', Maghrib: 'Maghrib', Isha: 'Ischa' },
  tr: { Fajr: 'İmsak', Sunrise: 'Güneş', Dhuhr: 'Öğle', Asr: 'İkindi', Maghrib: 'Akşam', Isha: 'Yatsı' },
  pt: { Fajr: 'Fajr', Sunrise: 'Nascer do sol', Dhuhr: 'Dhuhr', Asr: 'Asr', Maghrib: 'Maghrib', Isha: 'Isha' },
};

const CLOCK_T: Record<string, { title: string }> = {
  en: { title: 'Time format' },
  es: { title: 'Formato de hora' },
  ar: { title: 'تنسيق الوقت' },
  fr: { title: "Format de l'heure" },
  de: { title: 'Zeitformat' },
  tr: { title: 'Saat biçimi' },
  pt: { title: 'Formato de hora' },
};

export function SettingsScreen({ onBack }: { onBack?: () => void } = {}) {
  const {
    settings, updateSetting, notificationPermission,
    requestNotificationPermission, resetSettings,
  } = useSettings();
  const { resolvedCityName, refreshPrayerTimes } = usePrayerData();
  
  const lang = settings.language || 'es';
  const t = translations[lang] || translations.es;
  
  const [activeSection, setActiveSection] = useState<'profile' | 'sound' | 'time' | 'appearance'>('profile');
  
  // Learn-to-pray overlay (also openable here, not only from Home)
  const [showLearn, setShowLearn] = useState(false);
  // Audio preview state
  const [playingPreview, setPlayingPreview] = useState<string | null>(null);
  const stopAudioRef = useRef<(() => void) | null>(null);

  const ageT: Record<string, { label: string; desc: string; notSet: string; child: string; adult: string }> = {
    en: { label: 'Age', desc: 'Used to adapt prayer reminders to your stage.', notSet: 'Not set', child: 'Learning mode: prayers are encouraged gently — no pressure.', adult: 'Accountable mode: full reminders and streak tracking.' },
    es: { label: 'Edad', desc: 'Se usa para adaptar los recordatorios a tu etapa.', notSet: 'Sin definir', child: 'Modo aprendizaje: los rezos se animan con cariño, sin presión.', adult: 'Modo responsable: recordatorios completos y seguimiento de racha.' },
    ar: { label: 'العمر', desc: 'يُستخدم لتكييف التذكيرات حسب مرحلتك.', notSet: 'غير محدد', child: 'وضع التعلّم: تُشجَّع الصلوات بلطف دون ضغط.', adult: 'وضع المكلَّف: تذكيرات كاملة وتتبع للاستمرارية.' },
    fr: { label: 'Âge', desc: 'Adapte les rappels à votre étape.', notSet: 'Non défini', child: 'Mode apprentissage : prières encouragées en douceur.', adult: 'Mode responsable : rappels complets et suivi de série.' },
    de: { label: 'Alter', desc: 'Passt Erinnerungen an deine Phase an.', notSet: 'Nicht gesetzt', child: 'Lernmodus: Gebete werden sanft gefördert.', adult: 'Verantwortlich: volle Erinnerungen und Serien-Tracking.' },
    tr: { label: 'Yaş', desc: 'Hatırlatıcıları aşamana göre uyarlar.', notSet: 'Belirtilmedi', child: 'Öğrenme modu: namazlar nazikçe teşvik edilir.', adult: 'Sorumlu mod: tam hatırlatıcılar ve seri takibi.' },
    pt: { label: 'Idade', desc: 'Usada para adaptar os lembretes à sua fase.', notSet: 'Não definida', child: 'Modo aprendizagem: orações incentivadas com carinho.', adult: 'Modo responsável: lembretes completos e sequência.' },
  };
  const activeAgeT = ageT[lang] || ageT.en;

  // Manual city search states
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);

  // Localization strings (moved to the top of SettingsScreen component)

  // Cleanup audio preview
  useEffect(() => {
    return () => {
      if (stopAudioRef.current) stopAudioRef.current();
    };
  }, []);

  const handleToggleSoundPreview = (soundKey: string, soundType: string) => {
    if (playingPreview === soundKey) {
      if (stopAudioRef.current) stopAudioRef.current();
      setPlayingPreview(null);
    } else {
      if (stopAudioRef.current) stopAudioRef.current();
      setPlayingPreview(soundKey);
      
      const stopFn = playAdhanSound(soundType);
      stopAudioRef.current = () => {
        stopFn();
      };
      
      // Auto reset playing state after 15 seconds (for previews)
      setTimeout(() => {
        setPlayingPreview(prev => prev === soundKey ? null : prev);
      }, 15000);
    }
  };

  const handleCitySearch = async () => {
    if (!searchQuery.trim()) return;
    setSearching(true);
    setSearchResults([]);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(searchQuery)}&format=json&limit=5&accept-language=${lang}`
      );
      if (res.ok) {
        const data = await res.json();
        setSearchResults(data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSearching(false);
    }
  };

  const selectCity = (city: any) => {
    updateSetting('locationMode', 'manual');
    updateSetting('manualLatitude', parseFloat(city.lat));
    updateSetting('manualLongitude', parseFloat(city.lon));
    
    const shortName = city.display_name.split(',').slice(0, 2).join(',').trim();
    updateSetting('manualCityName', shortName);
    
    setSearchResults([]);
    setSearchQuery('');
  };

  const handleOpenOnMap = () => {
    const lat = settings.locationMode === 'auto' ? 36.507 : settings.manualLatitude;
    const lng = settings.locationMode === 'auto' ? -4.767 : settings.manualLongitude;
    window.open(`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`, '_blank');
  };

  const handleReset = () => {
    resetSettings();
    if (stopAudioRef.current) stopAudioRef.current();
    setPlayingPreview(null);
  };

  return (
    <div className="flex flex-col min-h-full font-sans bg-transparent items-stretch px-5 pt-12 pb-24 text-fg">
      {/* Title */}
      <div className="mb-6 flex items-center gap-3">
        {onBack && (
          <button
            onClick={onBack}
            aria-label="Back"
            className="lg:hidden w-10 h-10 -ml-1 rounded-full bg-fg/5 border border-fg/10 flex items-center justify-center text-sage hover:text-fg transition-colors"
          >
            <ChevronLeft size={20} className="rtl:rotate-180" />
          </button>
        )}
        <h1 className="text-2xl font-bold text-fg tracking-tight">{t.tabSettings}</h1>
      </div>

      {/* Tabs list (iOS SwiftUI grid pill style) */}
      <div className="grid grid-cols-4 bg-fg/5 border border-fg/10 p-1 rounded-2xl mb-6 shadow-inner">
        {[
          { id: 'profile', icon: <MapPin size={16} />, label: LOCATION_T[lang] || LOCATION_T.en },
          { id: 'sound', icon: <Bell size={16} />, label: t.notificationsSound.split(' ')[0] },
          { id: 'time', icon: <Clock size={16} />, label: t.timeAdjust.split(' ')[0] },
          { id: 'appearance', icon: <Palette size={16} />, label: t.appearance.split(' ')[0] },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveSection(tab.id as any)}
            className={`flex flex-col items-center justify-center py-2.5 rounded-xl transition-all ${
              activeSection === tab.id
                ? 'bg-accent text-white shadow-md'
                : 'text-sage/60 hover:text-fg'
            }`}
          >
            {tab.icon}
            <span className="text-[11px] font-semibold mt-1 max-w-full truncate px-1">{tab.label}</span>
          </button>
        ))}
      </div>

      <div className="flex-1 space-y-6">
        
        {/* Section 1: Profile & Location */}
        {activeSection === 'profile' && (
          <div className="space-y-5">
            <h3 className="text-base font-bold text-fg border-b border-fg/10 pb-2 flex items-center gap-2">
              <MapPin size={18} className="text-gold" />
              {LOCATION_T[lang] || LOCATION_T.en}
            </h3>

            {/* Age & maturity */}
            <div className="bg-fg/5 rounded-2xl p-4 border border-fg/5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-bold text-fg block">{activeAgeT.label}</span>
                  <span className="text-[11px] text-sage/60 block mt-0.5 leading-normal max-w-[200px]">{activeAgeT.desc}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => updateSetting('age', Math.max(4, (settings.age ?? 15) - 1))}
                    className="w-8 h-8 rounded-xl bg-fg/5 border border-fg/10 text-gold text-lg font-bold flex items-center justify-center active:scale-90 transition-transform"
                  >−</button>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={4}
                    max={120}
                    value={settings.age ?? ''}
                    placeholder="—"
                    onChange={e => {
                      const v = e.target.value;
                      updateSetting('age', v === '' ? null : Math.max(4, Math.min(120, parseInt(v) || 0)));
                    }}
                    className="w-14 bg-fg/[0.06] border border-fg/10 rounded-xl py-1.5 text-center text-sm font-bold text-fg focus:outline-none focus:border-gold"
                  />
                  <button
                    onClick={() => updateSetting('age', Math.min(120, (settings.age ?? 14) + 1))}
                    className="w-8 h-8 rounded-xl bg-fg/5 border border-fg/10 text-gold text-lg font-bold flex items-center justify-center active:scale-90 transition-transform"
                  >+</button>
                </div>
              </div>
              {settings.age != null && (
                <p className={`text-xs leading-relaxed rounded-xl px-3 py-2 border ${
                  isAccountable(settings.age)
                    ? 'bg-accent/10 border-accent/20 text-sage'
                    : 'bg-gold/10 border-gold/20 text-gold'
                }`}>
                  {isAccountable(settings.age) ? activeAgeT.adult : activeAgeT.child}
                </p>
              )}
            </div>

            {/* Toggle Location Mode */}
            <div className="flex bg-fg/[0.06] p-1 rounded-xl border border-fg/5">
              <button
                onClick={() => updateSetting('locationMode', 'auto')}
                className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${
                  settings.locationMode === 'auto'
                    ? 'bg-accent text-white shadow'
                    : 'text-sage/60 hover:text-fg'
                }`}
              >
                {t.autoLocation}
              </button>
              <button
                onClick={() => updateSetting('locationMode', 'manual')}
                className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${
                  settings.locationMode === 'manual'
                    ? 'bg-accent text-white shadow'
                    : 'text-sage/60 hover:text-fg'
                }`}
              >
                {t.manualLocation}
              </button>
            </div>

            {/* Current City display */}
            <div className="bg-fg/5 rounded-2xl p-4 border border-fg/5 space-y-2">
              <div className="flex justify-between items-start">
                <div>
                  <span className="text-xs text-sage opacity-60">
                    {t.yourLocation}
                  </span>
                  <p className="font-bold text-fg text-base mt-0.5">{resolvedCityName}</p>
                </div>
                <button
                  onClick={refreshPrayerTimes}
                  className="p-2 bg-fg/5 hover:bg-fg/10 rounded-xl border border-fg/5 text-gold"
                  title={t.locateMeNow}
                >
                  <RefreshCw size={14} />
                </button>
              </div>

              <div className="flex gap-2 pt-2 border-t border-fg/5">
                <button
                  onClick={handleOpenOnMap}
                  className="flex-1 bg-fg/5 hover:bg-fg/10 text-fg rounded-xl py-2 text-xs font-semibold flex items-center justify-center gap-1.5 border border-fg/5"
                >
                  <Map size={12} className="text-gold" />
                  {t.openOnMap}
                </button>
                {settings.locationMode === 'auto' && (
                  <button
                    onClick={() => refreshPrayerTimes()}
                    className="flex-1 bg-fg/5 hover:bg-fg/10 text-fg rounded-xl py-2 text-xs font-semibold flex items-center justify-center gap-1.5 border border-fg/5"
                  >
                    <Navigation size={12} className="text-accent" />
                    {t.locateMeNow}
                  </button>
                )}
              </div>
            </div>

            {/* Smart Updates toggle */}
            <div className="flex items-center justify-between bg-fg/5 p-4 rounded-2xl border border-fg/5">
              <div>
                <span className="font-bold text-fg text-sm block">{t.smartUpdates}</span>
                <span className="text-xs text-sage opacity-60 block mt-0.5">{t.smartUpdatesDesc}</span>
              </div>
              <button
                onClick={() => updateSetting('smartUpdates', !settings.smartUpdates)}
                className={`w-12 h-6 rounded-full p-0.5 transition-colors duration-300 ${
                  settings.smartUpdates ? 'bg-accent' : 'bg-fg/[0.06]'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white transition-transform duration-300 ${
                    settings.smartUpdates ? 'translate-x-6' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Search City (For Manual Mode) */}
            {settings.locationMode === 'manual' && (
              <div className="space-y-2">
                <div className="relative">
                  <input
                    type="text"
                    placeholder={t.searchCityPlaceholder}
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleCitySearch()}
                    className="w-full bg-ink/60 border border-fg/10 rounded-2xl py-3 pl-4 pr-10 text-sm text-fg placeholder-fg/30 focus:outline-none focus:border-gold"
                  />
                  <button
                    onClick={handleCitySearch}
                    className="absolute right-3 top-3.5 text-sage/60 hover:text-fg"
                  >
                    <Search size={16} />
                  </button>
                </div>

                {searching && (
                  <p className="text-xs text-sage/60 italic text-center">{t.searching}</p>
                )}

                {searchResults.length > 0 && (
                  <div className="bg-fg/[0.06] border border-fg/5 rounded-2xl overflow-hidden divide-y divide-fg/5">
                    {searchResults.map(result => (
                      <button
                        key={result.place_id}
                        onClick={() => selectCity(result)}
                        className="w-full text-left p-3 hover:bg-fg/5 text-xs text-fg block truncate"
                      >
                        {result.display_name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            
            {/* Calculation Method (Sunni methods only) */}
            <div className="bg-accent/10 rounded-2xl p-4 border border-accent/20 space-y-2">
              <label htmlFor="calc-method" className="text-xs text-sage font-bold block">{t.calculationMethod}</label>
              <select
                id="calc-method"
                value={settings.calculationMethod}
                onChange={e => updateSetting('calculationMethod', parseInt(e.target.value))}
                className="w-full bg-fg/[0.06] border border-fg/10 text-sm rounded-xl py-2.5 px-3 focus:outline-none focus:border-gold text-fg"
              >
                {SUNNI_METHODS.map(m => (
                  <option key={m.id} value={m.id}>{m.name} — {m.region}</option>
                ))}
              </select>
              <p className="text-xs text-sage opacity-75">{t.determiningTimes}</p>
            </div>
          </div>
        )}

        {/* Section 2: Notifications & Sound */}
        {activeSection === 'sound' && (
          <div className="space-y-5">
            <h3 className="text-base font-bold text-fg border-b border-fg/10 pb-2 flex items-center gap-2">
              <Bell size={18} className="text-gold" />
              {t.notificationsSound}
            </h3>

            {/* Notification Permission Banner */}
            {notificationPermission !== 'granted' ? (
              <div className="bg-red-500/10 border border-red-500/30 rounded-2xl p-4 flex gap-3 items-start">
                <ShieldAlert className="text-red-700 shrink-0 mt-0.5" size={18} />
                <div>
                  <h4 className="text-xs font-bold text-fg">Permission Required</h4>
                  <p className="text-xs text-red-700/80 mt-0.5 mb-2 leading-relaxed">
                    Browser notification permission is disabled. Tap to enable alerts.
                  </p>
                  <button
                    onClick={requestNotificationPermission}
                    className="bg-red-500 text-white px-3 py-1 rounded-lg text-xs font-bold"
                  >
                    Grant
                  </button>
                </div>
              </div>
            ) : (
              <div className="bg-accent/10 border border-accent/30 rounded-2xl p-3 flex gap-2 items-center">
                <ShieldCheck className="text-sage shrink-0" size={16} />
                <span className="text-xs text-sage font-semibold">{t.notifEnabled}</span>
              </div>
            )}

            {/* Sound Selection - Fajr */}
            <div className="bg-fg/5 p-4 rounded-2xl border border-fg/5 space-y-3">
              <label className="text-xs font-bold text-fg block">{t.fajrSound}</label>
              
              <div className="flex gap-2 items-center">
                <select
                  value={settings.soundFajr}
                  onChange={e => updateSetting('soundFajr', e.target.value)}
                  className="flex-1 bg-fg/[0.06] border border-fg/10 text-xs rounded-xl py-2 px-3 focus:outline-none focus:border-gold text-fg"
                >
                  <option value="makkah">{t.soundMakkah}</option>
                  <option value="madinah">{t.soundMadinah}</option>
                  <option value="alafasy">{t.soundAlafasy}</option>
                  <option value="chime">{t.soundChime}</option>
                  <option value="beep">{t.soundBeep}</option>
                  <option value="none">{t.soundNone}</option>
                </select>
                
                <button
                  onClick={() => handleToggleSoundPreview('fajr', settings.soundFajr)}
                  disabled={settings.soundFajr === 'none'}
                  className={`p-2 rounded-xl border border-fg/10 ${
                    playingPreview === 'fajr'
                      ? 'bg-gold text-ink'
                      : 'bg-fg/5 text-sage hover:text-fg disabled:opacity-30'
                  }`}
                >
                  {playingPreview === 'fajr' ? <Pause size={14} /> : <Play size={14} />}
                </button>
              </div>
            </div>

            {/* Sound Selection - General */}
            <div className="bg-fg/5 p-4 rounded-2xl border border-fg/5 space-y-3">
              <label className="text-xs font-bold text-fg block">{t.generalSound}</label>
              
              <div className="flex gap-2 items-center">
                <select
                  value={settings.soundGeneral}
                  onChange={e => updateSetting('soundGeneral', e.target.value)}
                  className="flex-1 bg-fg/[0.06] border border-fg/10 text-xs rounded-xl py-2 px-3 focus:outline-none focus:border-gold text-fg"
                >
                  <option value="chime">{t.soundChime}</option>
                  <option value="beep">{t.soundBeep}</option>
                  <option value="makkah">{t.soundMakkah}</option>
                  <option value="madinah">{t.soundMadinah}</option>
                  <option value="alafasy">{t.soundAlafasy}</option>
                  <option value="none">{t.soundNone}</option>
                </select>
                
                <button
                  onClick={() => handleToggleSoundPreview('general', settings.soundGeneral)}
                  disabled={settings.soundGeneral === 'none'}
                  className={`p-2 rounded-xl border border-fg/10 ${
                    playingPreview === 'general'
                      ? 'bg-gold text-ink'
                      : 'bg-fg/5 text-sage hover:text-fg disabled:opacity-30'
                  }`}
                >
                  {playingPreview === 'general' ? <Pause size={14} /> : <Play size={14} />}
                </button>
              </div>
            </div>

            {/* Toggle individual reminders */}
            <div className="bg-fg/5 p-4 rounded-2xl border border-fg/5 space-y-3">
              <label className="text-xs font-bold text-fg block">{t.remindersToggle}</label>
              <div className="grid grid-cols-2 gap-2">
                {['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'].map(prayer => {
                  const on = settings[prayer as keyof typeof settings];
                  return (
                    <button
                      key={prayer}
                      onClick={() => updateSetting(prayer as any, !on)}
                      className={`py-2 px-3 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all ${
                        on
                          ? 'bg-accent/20 border-accent text-fg'
                          : 'bg-transparent border-fg/10 text-sage/40'
                      }`}
                    >
                      {on ? <Bell size={12} /> : <BellOff size={12} />}
                      {(LOCALIZED_PRAYERS[lang] || LOCALIZED_PRAYERS.en)[prayer] || prayer}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Pre-Alert: notification N min before prayer */}
            <div className="bg-fg/5 p-4 rounded-2xl border border-fg/5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-bold text-fg text-xs block">
                    {lang === 'es' ? 'Alerta previa' : lang === 'ar' ? 'تنبيه مبكر' : 'Pre-Prayer Alert'}
                  </span>
                  <span className="text-[11px] text-sage/60 block mt-0.5 leading-normal max-w-[220px]">
                    {lang === 'es' ? 'Aviso anticipado antes del rezo' : lang === 'ar' ? 'إشعار قبل وقت الصلاة' : 'Extra reminder before prayer time'}
                  </span>
                </div>
                <select
                  value={settings.preAlertMinutes ?? 0}
                  onChange={e => updateSetting('preAlertMinutes', parseInt(e.target.value))}
                  className="bg-fg/[0.06] border border-fg/10 text-xs rounded-lg py-1 px-2 focus:outline-none focus:border-gold text-fg"
                >
                  <option value={0}>{lang === 'es' ? 'Desactivado' : lang === 'ar' ? 'مُعطَّل' : 'Off'}</option>
                  <option value={5}>5 {lang === 'es' ? 'min' : lang === 'ar' ? 'د' : 'min'}</option>
                  <option value={10}>10 {lang === 'es' ? 'min' : lang === 'ar' ? 'د' : 'min'}</option>
                  <option value={15}>15 {lang === 'es' ? 'min' : lang === 'ar' ? 'د' : 'min'}</option>
                  <option value={20}>20 {lang === 'es' ? 'min' : lang === 'ar' ? 'د' : 'min'}</option>
                  <option value={30}>30 {lang === 'es' ? 'min' : lang === 'ar' ? 'د' : 'min'}</option>
                </select>
              </div>
            </div>

            {/* Jumu'ah Reminder */}
            <div className="bg-fg/5 p-4 rounded-2xl border border-fg/5 flex items-center justify-between">
              <div>
                <span className="font-bold text-fg text-xs block">
                  {lang === 'es' ? '🕌 Recordatorio Jumu\'ah' : lang === 'ar' ? '🕌 تذكير الجمعة' : '🕌 Jumu\'ah Reminder'}
                </span>
                <span className="text-[11px] text-sage/60 block mt-0.5 leading-normal max-w-[220px]">
                  {lang === 'es' ? 'Aviso 30 min antes del Dhuhr del viernes' : lang === 'ar' ? '30 دقيقة قبل الظهر كل جمعة' : '30 min before Friday Dhuhr'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => updateSetting('jumuahReminder', !(settings.jumuahReminder ?? true))}
                className={`w-12 h-6 rounded-full p-0.5 transition-colors duration-300 ${
                  (settings.jumuahReminder ?? true) ? 'bg-accent' : 'bg-fg/[0.06]'
                }`}
              >
                <div className={`w-5 h-5 rounded-full bg-white transition-transform duration-300 ${(settings.jumuahReminder ?? true) ? 'translate-x-6' : 'translate-x-0'}`} />
              </button>
            </div>

            {/* Silent Night Mode */}
            <div className="bg-fg/5 p-4 rounded-2xl border border-fg/5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-bold text-fg text-xs block">
                    {lang === 'es' ? '🌙 Modo Silencio Nocturno' : lang === 'ar' ? '🌙 الوضع الصامت الليلي' : '🌙 Silent Night Mode'}
                  </span>
                  <span className="text-[11px] text-sage/60 block mt-0.5 leading-normal max-w-[220px]">
                    {lang === 'es' ? 'Sin notificaciones de noche (Fajr siempre activo)' : lang === 'ar' ? 'بدون إشعارات ليلاً (الفجر دائماً نشط)' : 'No notifications at night (Fajr always on)'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => updateSetting('silentHoursEnabled', !(settings.silentHoursEnabled ?? false))}
                  className={`w-12 h-6 rounded-full p-0.5 transition-colors duration-300 ${
                    (settings.silentHoursEnabled ?? false) ? 'bg-accent' : 'bg-fg/[0.06]'
                  }`}
                >
                  <div className={`w-5 h-5 rounded-full bg-white transition-transform duration-300 ${(settings.silentHoursEnabled ?? false) ? 'translate-x-6' : 'translate-x-0'}`} />
                </button>
              </div>
              {(settings.silentHoursEnabled ?? false) && (
                <div className="flex items-center gap-3 pt-1">
                  <div className="flex-1 space-y-1">
                    <span className="text-[11px] text-sage/60 font-bold">
                      {lang === 'es' ? 'Desde' : lang === 'ar' ? 'من' : 'From'}
                    </span>
                    <select
                      value={settings.silentHoursStart ?? 23}
                      onChange={e => updateSetting('silentHoursStart', parseInt(e.target.value))}
                      className="w-full bg-fg/[0.06] border border-fg/10 text-xs rounded-lg py-1.5 px-2 focus:outline-none focus:border-gold text-fg"
                    >
                      {Array.from({ length: 24 }, (_, i) => (
                        <option key={i} value={i}>{String(i).padStart(2, '0')}:00</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex-1 space-y-1">
                    <span className="text-[11px] text-sage/60 font-bold">
                      {lang === 'es' ? 'Hasta' : lang === 'ar' ? 'إلى' : 'Until'}
                    </span>
                    <select
                      value={settings.silentHoursEnd ?? 5}
                      onChange={e => updateSetting('silentHoursEnd', parseInt(e.target.value))}
                      className="w-full bg-fg/[0.06] border border-fg/10 text-xs rounded-lg py-1.5 px-2 focus:outline-none focus:border-gold text-fg"
                    >
                      {Array.from({ length: 24 }, (_, i) => (
                        <option key={i} value={i}>{String(i).padStart(2, '0')}:00</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>

            {/* Islamic Date Alerts */}
            <div className="bg-fg/5 p-4 rounded-2xl border border-fg/5 flex items-center justify-between">
              <div>
                <span className="font-bold text-fg text-xs block">
                  {lang === 'es' ? '📅 Fechas Islámicas' : lang === 'ar' ? '📅 التواريخ الإسلامية' : '📅 Islamic Date Alerts'}
                </span>
                <span className="text-[11px] text-sage/60 block mt-0.5 leading-normal max-w-[220px]">
                  {lang === 'es' ? 'Ramadán, Eid, Laylatul Qadr, Ashura...' : lang === 'ar' ? 'رمضان، عيد، ليلة القدر، عاشوراء...' : 'Ramadan, Eid, Laylatul Qadr, Ashura...'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => updateSetting('islamicDateAlerts', !(settings.islamicDateAlerts ?? true))}
                className={`w-12 h-6 rounded-full p-0.5 transition-colors duration-300 ${
                  (settings.islamicDateAlerts ?? true) ? 'bg-accent' : 'bg-fg/[0.06]'
                }`}
              >
                <div className={`w-5 h-5 rounded-full bg-white transition-transform duration-300 ${(settings.islamicDateAlerts ?? true) ? 'translate-x-6' : 'translate-x-0'}`} />
              </button>
            </div>

            {/* Morning Adhkar Reminder */}
            <div className="bg-fg/5 p-4 rounded-2xl border border-fg/5 flex items-center justify-between">
              <div>
                <span className="font-bold text-fg text-xs block">
                  {lang === 'es' ? '🌅 Adhkar de la mañana' : lang === 'ar' ? '🌅 أذكار الصباح' : '🌅 Morning Adhkar'}
                </span>
                <span className="text-[11px] text-sage/60 block mt-0.5 leading-normal max-w-[220px]">
                  {lang === 'es' ? `${settings.adhkarMorningOffset ?? 30} min después del Fajr` : lang === 'ar' ? `بعد الفجر بـ ${settings.adhkarMorningOffset ?? 30} دقيقة` : `${settings.adhkarMorningOffset ?? 30} min after Fajr`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => updateSetting('adhkarMorningReminder', !settings.adhkarMorningReminder)}
                className={`w-12 h-6 rounded-full p-0.5 transition-colors duration-300 ${settings.adhkarMorningReminder ? 'bg-accent' : 'bg-fg/[0.06]'}`}
              >
                <div className={`w-5 h-5 rounded-full bg-white transition-transform duration-300 ${settings.adhkarMorningReminder ? 'translate-x-6' : 'translate-x-0'}`} />
              </button>
            </div>

            {/* Evening Adhkar Reminder */}
            <div className="bg-fg/5 p-4 rounded-2xl border border-fg/5 flex items-center justify-between">
              <div>
                <span className="font-bold text-fg text-xs block">
                  {lang === 'es' ? '🌙 Adhkar de la tarde' : lang === 'ar' ? '🌙 أذكار المساء' : '🌙 Evening Adhkar'}
                </span>
                <span className="text-[11px] text-sage/60 block mt-0.5 leading-normal max-w-[220px]">
                  {lang === 'es' ? `${settings.adhkarEveningOffset ?? 30} min después del Asr` : lang === 'ar' ? `بعد العصر بـ ${settings.adhkarEveningOffset ?? 30} دقيقة` : `${settings.adhkarEveningOffset ?? 30} min after Asr`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => updateSetting('adhkarEveningReminder', !settings.adhkarEveningReminder)}
                className={`w-12 h-6 rounded-full p-0.5 transition-colors duration-300 ${settings.adhkarEveningReminder ? 'bg-accent' : 'bg-fg/[0.06]'}`}
              >
                <div className={`w-5 h-5 rounded-full bg-white transition-transform duration-300 ${settings.adhkarEveningReminder ? 'translate-x-6' : 'translate-x-0'}`} />
              </button>
            </div>

            {/* Fasting Reminders Toggle */}
            <div className="bg-fg/5 p-4 rounded-2xl border border-fg/5 flex items-center justify-between">
              <div>
                <span className="font-bold text-fg text-xs block">{t.fastingRemindersOpt}</span>
                <span className="text-[11px] text-sage/60 block mt-0.5 leading-normal max-w-[220px]">{t.fastingRemindersDesc}</span>
              </div>
              <button
                type="button"
                onClick={() => updateSetting('fastingReminders', !settings.fastingReminders)}
                className={`w-12 h-6 rounded-full p-0.5 transition-colors duration-300 ${
                  settings.fastingReminders ? 'bg-accent' : 'bg-fg/[0.06]'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white transition-transform duration-300 ${
                    settings.fastingReminders ? 'translate-x-6' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Tasbih Settings */}
            <div className="bg-fg/5 p-4 rounded-2xl border border-fg/5 space-y-4">
              <label className="text-xs font-bold text-fg block">{lang === 'es' ? 'Ajustes de Tasbih' : 'Tasbih Settings'}</label>
              
              {/* Tasbih Sound Click Toggle */}
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-bold text-fg text-xs block">{t.tasbihSoundsOpt}</span>
                </div>
                <button
                  type="button"
                  onClick={() => updateSetting('tasbihSounds', !settings.tasbihSounds)}
                  className={`w-12 h-6 rounded-full p-0.5 transition-colors duration-300 ${
                    settings.tasbihSounds ? 'bg-accent' : 'bg-fg/[0.06]'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white transition-transform duration-300 ${
                      settings.tasbihSounds ? 'translate-x-6' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Tasbih Haptics Toggle */}
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-bold text-fg text-xs block">{t.tasbihHapticsOpt}</span>
                </div>
                <button
                  type="button"
                  onClick={() => updateSetting('tasbihHaptics', !settings.tasbihHaptics)}
                  className={`w-12 h-6 rounded-full p-0.5 transition-colors duration-300 ${
                    settings.tasbihHaptics ? 'bg-accent' : 'bg-fg/[0.06]'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white transition-transform duration-300 ${
                      settings.tasbihHaptics ? 'translate-x-6' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Haptic Strength Dropdown */}
              {settings.tasbihHaptics && (
                <div className="space-y-1.5 pt-1">
                  <span className="text-xs font-bold text-sage/60 block">
                    {t.tasbihHapticStrengthOpt}
                  </span>
                  <select
                    value={settings.tasbihHapticStrength}
                    onChange={e => updateSetting('tasbihHapticStrength', e.target.value as any)}
                    className="w-full bg-fg/[0.06] border border-fg/10 text-xs rounded-xl py-2 px-3 focus:outline-none focus:border-gold text-fg"
                  >
                    <option value="light">{t.strengthLight}</option>
                    <option value="medium">{t.strengthMedium}</option>
                    <option value="heavy">{t.strengthHeavy}</option>
                  </select>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Section 3: Time Adjust (Offsets) */}
        {activeSection === 'time' && (
          <div className="space-y-4">
            <h3 className="text-base font-bold text-fg border-b border-fg/10 pb-2 flex items-center gap-2">
              <Clock size={18} className="text-gold" />
              {t.timeAdjust}
            </h3>
            
            {/* 12h / 24h clock */}
            <div className="flex items-center justify-between bg-fg/5 p-4 rounded-2xl border border-fg/5">
              <div>
                <span className="font-bold text-fg text-sm block">{CLOCK_T[lang]?.title || CLOCK_T.en.title}</span>
                <span className="text-xs text-sage opacity-60 block mt-0.5">{settings.use24h ? '05:23 · 17:37' : '5:23 AM · 5:37 PM'}</span>
              </div>
              <div className="grid grid-cols-2 bg-fg/[0.06] p-0.5 rounded-xl border border-fg/10" role="radiogroup">
                {[{ v: false, l: '12h' }, { v: true, l: '24h' }].map(o => (
                  <button
                    key={o.l}
                    role="radio"
                    aria-checked={settings.use24h === o.v}
                    onClick={() => updateSetting('use24h', o.v)}
                    className={`px-3 py-1.5 rounded-[10px] text-xs font-bold transition-colors ${settings.use24h === o.v ? 'bg-accent text-white' : 'text-sage/60'}`}
                  >
                    {o.l}
                  </button>
                ))}
              </div>
            </div>

            <p className="text-[11px] text-sage opacity-80 leading-normal mb-2 bg-fg/5 p-3 rounded-xl border border-fg/5">
              {t.adjustDesc}
            </p>

            {/* Offsets adjusters */}
            <div className="space-y-3.5 max-h-[300px] overflow-y-auto pr-1">
              {['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'].map(prayer => {
                const currentOffset = settings.offsets[prayer as keyof typeof settings.offsets] || 0;
                
                const handleOffsetChange = (val: number) => {
                  updateSetting('offsets', {
                    ...settings.offsets,
                    [prayer]: val
                  });
                };

                return (
                  <div key={prayer} className="flex justify-between items-center bg-fg/5 p-3.5 rounded-2xl border border-fg/5">
                    <span className="font-bold text-fg text-sm">{prayer}</span>
                    
                    <div className="flex items-center gap-2">
                      <select
                        value={currentOffset}
                        onChange={e => handleOffsetChange(parseInt(e.target.value))}
                        className="bg-fg/[0.06] border border-fg/10 text-xs rounded-lg py-1 px-2 focus:outline-none focus:border-gold text-fg"
                      >
                        {Array.from({ length: 25 }, (_, i) => (i - 12) * 5).map(val => (
                          <option key={val} value={val}>
                            {val === 0 ? t.exactTime : `${val > 0 ? '+' : ''}${val} ${t.minutes}`}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Section 4: Appearance & Language */}
        {activeSection === 'appearance' && (
          <div className="space-y-5">
            <h3 className="text-base font-bold text-fg border-b border-fg/10 pb-2 flex items-center gap-2">
              <Palette size={18} className="text-gold" />
              {t.appearance}
            </h3>

            {/* Language Selector */}
            <div className="bg-fg/5 p-4 rounded-2xl border border-fg/5 space-y-3">
              <label className="text-xs font-bold text-fg flex items-center gap-1">
                <Globe size={13} className="text-gold" />
                Language / Idioma / اللغة
              </label>
              
              <div className="grid grid-cols-3 gap-2">
                {[
                  { code: 'en', label: 'English' },
                  { code: 'es', label: 'Español' },
                  { code: 'ar', label: 'العربية' },
                  { code: 'fr', label: 'Français' },
                  { code: 'de', label: 'Deutsch' },
                  { code: 'tr', label: 'Türkçe' },
                  { code: 'pt', label: 'Português' },
                  { code: 'ur', label: 'اردو' },
                  { code: 'id', label: 'Indonesia' },
                  { code: 'ms', label: 'Melayu' },
                  { code: 'bn', label: 'বাংলা' },
                  { code: 'fa', label: 'فارسی' },
                  { code: 'ru', label: 'Русский' },
                ].map(langOpt => (
                  <button
                    key={langOpt.code}
                    onClick={() => updateSetting('language', langOpt.code as any)}
                    className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                      settings.language === langOpt.code
                        ? 'bg-accent border-accent text-white shadow-lg shadow-accent/10'
                        : 'bg-fg/[0.06] border-fg/5 text-sage/60 hover:text-fg'
                    }`}
                  >
                    {langOpt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Wallpapers Selector */}
            <div className="bg-fg/5 p-4 rounded-2xl border border-fg/5 space-y-3">
              <label className="text-xs font-bold text-fg block">{t.wallpaper}</label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'arafat', label: t.wpArafat },
                  { id: 'mosque', label: t.wpMosque },
                  { id: 'navy_gold', label: t.wpNavyGold },
                  { id: 'charcoal', label: t.wpCharcoal },
                  { id: 'emerald', label: t.wpEmerald },
                  { id: 'midnight', label: t.wpMidnight },
                  { id: 'plum', label: t.wpPlum },
                  { id: 'rose', label: t.wpRose },
                  { id: 'ocean', label: t.wpOcean },
                ].map(wp => (
                  <button
                    key={wp.id}
                    onClick={() => updateSetting('wallpaper', wp.id as any)}
                    className={`py-3 px-2 rounded-xl text-xs font-bold border text-center transition-all ${
                      settings.wallpaper === wp.id
                        ? 'bg-accent border-accent text-white shadow'
                        : 'bg-fg/[0.06] border-fg/5 text-sage/60 hover:text-fg'
                    }`}
                  >
                    {wp.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Auto seasonal wallpaper toggle */}
            <div className="flex items-center justify-between bg-fg/5 p-4 rounded-2xl border border-fg/5">
              <div className="pr-3">
                <span className="font-bold text-fg text-sm block">
                  {lang === 'es' ? 'Fondo automático en días sagrados' : lang === 'ar' ? 'خلفية تلقائية في الأيام المباركة' : 'Auto wallpaper on holy days'}
                </span>
                <span className="text-xs text-sage opacity-60 block mt-0.5 leading-normal">
                  {lang === 'es' ? 'Cambia solo (Arafah, Ramadán, Eid…)' : lang === 'ar' ? 'يتغيّر تلقائياً (عرفة، رمضان، العيد…)' : 'Switches itself (Arafah, Ramadan, Eid…)'}
                </span>
              </div>
              <button
                onClick={() => updateSetting('autoWallpaper', !settings.autoWallpaper)}
                className={`w-12 h-6 rounded-full p-0.5 transition-colors duration-300 shrink-0 ${
                  settings.autoWallpaper ? 'bg-accent' : 'bg-fg/[0.06]'
                }`}
              >
                <div className={`w-5 h-5 rounded-full bg-white transition-transform duration-300 ${
                  settings.autoWallpaper ? 'translate-x-6' : 'translate-x-0'
                }`} />
              </button>
            </div>

            {/* Prayer tracker ("did you pray?") — show/hide on Home */}
            <div className="flex items-center justify-between bg-fg/5 p-4 rounded-2xl border border-fg/5">
              <div className="pr-3">
                <span className="font-bold text-fg text-sm block">
                  {lang === 'es' ? 'Registro de rezos en inicio' : lang === 'ar' ? 'سجل الصلوات في الرئيسية' : 'Prayer tracker on Home'}
                </span>
                <span className="text-xs text-sage opacity-60 block mt-0.5 leading-normal">
                  {lang === 'es' ? 'La tarjeta de "¿has rezado?" y los botones de la notificación' : lang === 'ar' ? 'بطاقة "هل صليت؟" وأزرار الإشعار' : 'The "did you pray?" card and notification buttons'}
                </span>
              </div>
              <button
                onClick={() => updateSetting('showPrayerTracker', !settings.showPrayerTracker)}
                className={`w-12 h-6 rounded-full p-0.5 transition-colors duration-300 shrink-0 ${settings.showPrayerTracker ? 'bg-accent' : 'bg-fg/[0.06]'}`}
              >
                <div className={`w-5 h-5 rounded-full bg-white transition-transform duration-300 ${settings.showPrayerTracker ? 'translate-x-6' : 'translate-x-0'}`} />
              </button>
            </div>

            {/* Learn to Pray — open anytime + show/hide on Home */}
            <div className="bg-fg/5 p-4 rounded-2xl border border-fg/5 space-y-3">
              <button
                onClick={() => setShowLearn(true)}
                className="w-full flex items-center gap-3 text-left"
              >
                <div className="p-2.5 bg-gold/15 border border-gold/30 rounded-xl text-gold shrink-0">
                  <BookOpen size={18} />
                </div>
                <div className="flex-1 min-w-0">
                  <span className="font-bold text-fg text-sm block">
                    {lang === 'es' ? 'Aprende a rezar' : lang === 'ar' ? 'تعلّم الصلاة' : 'Learn to pray'}
                  </span>
                  <span className="text-xs text-sage opacity-60 block mt-0.5">
                    {lang === 'es' ? 'Salah · Wudu · Ghusl, paso a paso' : lang === 'ar' ? 'الصلاة · الوضوء · الغسل خطوة بخطوة' : 'Salah · Wudu · Ghusl, step by step'}
                  </span>
                </div>
                <ChevronRight size={18} className="text-sage/40 shrink-0" />
              </button>
              <div className="flex items-center justify-between pt-1 border-t border-fg/5">
                <span className="text-[11px] text-sage/70">
                  {lang === 'es' ? 'Mostrar en inicio' : lang === 'ar' ? 'إظهار في الرئيسية' : 'Show on Home'}
                </span>
                <button
                  onClick={() => updateSetting('showLearnOnHome', !settings.showLearnOnHome)}
                  className={`w-12 h-6 rounded-full p-0.5 transition-colors duration-300 shrink-0 ${settings.showLearnOnHome ? 'bg-accent' : 'bg-fg/[0.06]'}`}
                >
                  <div className={`w-5 h-5 rounded-full bg-white transition-transform duration-300 ${settings.showLearnOnHome ? 'translate-x-6' : 'translate-x-0'}`} />
                </button>
              </div>
            </div>

            {/* App Logo Selector */}
            <div className="bg-fg/5 p-4 rounded-2xl border border-fg/5 space-y-3">
              <label className="text-xs font-bold text-fg block">{t.appLogo}</label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'default', label: t.logoDefault, src: '/icon-512.png' },
                  { id: 'golden-crescent', label: t.logoCrescent, src: '/al_nour_logo.png' },
                ].map(logo => (
                  <button
                    key={logo.id}
                    onClick={() => updateSetting('appLogo', logo.id as any)}
                    className={`flex flex-col items-center gap-2 py-3 px-3 rounded-2xl text-[11px] font-bold border text-center transition-all ${
                      settings.appLogo === logo.id
                        ? 'bg-accent/20 border-accent text-fg shadow-lg shadow-accent/10'
                        : 'bg-fg/[0.06] border-fg/5 text-sage/60 hover:text-fg'
                    }`}
                  >
                    <img src={logo.src} alt={logo.label} className="w-12 h-12 rounded-2xl object-cover border border-fg/10" />
                    {logo.label}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-sage/50 leading-normal">
                {lang === 'es'
                  ? 'Cambia el logo dentro de la app al instante. El icono de la pantalla de inicio del iPhone solo se actualiza al volver a añadir la app (limitación de iOS).'
                  : lang === 'ar'
                  ? 'يتغيّر شعار التطبيق فوراً داخل التطبيق. أما أيقونة الشاشة الرئيسية في الآيفون فلا تتحدّث إلا بإعادة إضافة التطبيق (قيد من iOS).'
                  : 'Changes the in-app logo instantly. The iPhone home-screen icon only updates when you re-add the app (an iOS limitation).'}
              </p>
            </div>

            {/* Reciter Selector */}
            <div className="bg-fg/5 p-4 rounded-2xl border border-fg/5 space-y-3">
              <label className="text-xs font-bold text-fg block">{t.reciterTitle}</label>
              <div className="grid grid-cols-1 gap-2">
                {[
                  { id: 'ar.alafasy', label: 'Mishary Alafasy (مشاري راشد العفاسي)' },
                  { id: 'ar.yasseraddussari', label: 'Yasser Al-Dossari (ياسر الدوسري)' },
                  { id: 'ar.saadghamidi', label: 'Saad Al-Ghamdi (سعد الغامدي)' },
                  { id: 'ar.abdurrahmaansudais', label: 'Abdul Rahman Al-Sudais (السديس)' },
                  { id: 'ar.mahermuaiqly', label: 'Maher Al-Muaiqly (ماهر المعيقلي)' },
                  { id: 'ar.husary', label: 'Mahmoud Khalil Al-Husary (الحصري)' },
                  { id: 'ar.ahmedajamy', label: 'Ahmed Al-Ajamy (أحمد بن علي العجمي)' },
                  { id: 'ar.shaatree', label: 'Abu Bakr Al-Shatri (أبو بكر الشاطري)' },
                ].map(reciterOpt => (
                  <button
                    key={reciterOpt.id}
                    onClick={() => updateSetting('reciter', reciterOpt.id)}
                    className={`w-full py-2.5 px-4 rounded-xl text-left text-xs font-bold border transition-all flex items-center justify-between ${
                      settings.reciter === reciterOpt.id
                        ? 'bg-accent border-accent text-white shadow-lg'
                        : 'bg-fg/[0.06] border-fg/5 text-sage/70 hover:text-fg'
                    }`}
                  >
                    <span>{reciterOpt.label}</span>
                    {settings.reciter === reciterOpt.id && (
                      <span className="text-gold text-xs">●</span>
                    )}
                  </button>
                ))}
              </div>
            </div>
              


            {/* Show Rakats toggle */}
            <div className="flex items-center justify-between bg-fg/5 p-4 rounded-2xl border border-fg/5">
              <div>
                <span className="font-bold text-fg text-sm block">{t.showRakatsOpt}</span>
                <span className="text-xs text-sage opacity-60 block mt-0.5">{t.rakatsDesc}</span>
              </div>
              <button
                onClick={() => updateSetting('showRakats', !settings.showRakats)}
                className={`w-12 h-6 rounded-full p-0.5 transition-colors duration-300 ${
                  settings.showRakats ? 'bg-accent' : 'bg-fg/[0.06]'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white transition-transform duration-300 ${
                    settings.showRakats ? 'translate-x-6' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Show Sunrise toggle */}
            <div className="flex items-center justify-between bg-fg/5 p-4 rounded-2xl border border-fg/5">
              <div>
                <span className="font-bold text-fg text-sm block">{t.showSunriseOpt}</span>
                <span className="text-xs text-sage opacity-60 block mt-0.5">{t.sunriseDesc}</span>
              </div>
              <button
                onClick={() => updateSetting('showSunrise', !settings.showSunrise)}
                className={`w-12 h-6 rounded-full p-0.5 transition-colors duration-300 ${
                  settings.showSunrise ? 'bg-accent' : 'bg-fg/[0.06]'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white transition-transform duration-300 ${
                    settings.showSunrise ? 'translate-x-6' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>
        )}

      </div>

      {/* Global Reset Button in Bottom Right */}
      <div className="mt-6 flex justify-end">
        <button
          onClick={handleReset}
          className="flex items-center gap-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-700 border border-red-500/30 px-4 py-2.5 rounded-2xl text-xs font-bold transition-all"
        >
          <RotateCcw size={14} />
          {t.reset}
        </button>
      </div>


      <AnimatePresence>
        {showLearn && <LearnPrayerScreen onClose={() => setShowLearn(false)} />}
      </AnimatePresence>
    </div>
  );
}
