import React, { useState, useEffect, useRef } from 'react';
import { useSettings } from './useSettings';
import { isAccountable, type ReminderSettings } from './SettingsContext';
import { usePrayerData } from '../prayer/PrayerContext';
import { translations } from '../../shared/translations';
import { SUNNI_METHODS } from '../prayer/prayerTime';
import { playAdhanSound } from '../../shared/audio';
import { ScreenHeader, ui } from '../../shared/ScreenHeader';
import { useScrollLock } from '../../shared/useScrollLock';
import {
  BellOff, BellRing, Clock, MapPin, Play, Pause, RefreshCw, Navigation,
  Map, Search, Globe, RotateCcw, ShieldCheck, ShieldAlert, BookOpen, ChevronRight,
  ChevronsUpDown, Check, Calculator, SlidersHorizontal, Landmark, CalendarDays,
  UtensilsCrossed, Volume2, Sun, Sunrise, SunDim, Sunset, Moon, ListChecks, ListOrdered,
  Eye, CalendarClock, Headphones, Vibrate, Activity, User, Minus, Plus, ExternalLink, Zap,
  Music, Download, Upload, type LucideIcon,
} from 'lucide-react';
import { exportBackup, importBackup } from './backup';
import { LearnPrayerScreen } from '../learn/LearnPrayerScreen';
import { AnimatePresence, motion } from 'motion/react';

// ---------------------------------------------------------------------------
// Localized strings used only on this screen (fallback: English)
// ---------------------------------------------------------------------------

type Strings = {
  general: string; language: string; location: string; prayerTimes: string;
  noAdjust: string; adjusted: (n: number) => string;
  notifications: string; permTitle: string; permDesc: string; enable: string;
  preAlert: string; preAlertDesc: string; off: string; min: string;
  jumuah: string; jumuahDesc: string; islamicDates: string; islamicDatesDesc: string;
  silent: string; silentDesc: string; from: string; until: string;
  sounds: string; preview: string; stop: string;
  adhkar: string; morning: string; evening: string;
  afterFajr: (n: number) => string; afterAsr: (n: number) => string;
  home: string; tracker: string; trackerDesc: string;
  learn: string; learnDesc: string; learnOnHome: string;
  wallpaperDesc: string; autoWp: string; autoWpDesc: string; logoNote: string;
  quran: string; tasbih: string; profile: string; searchResults: string;
  resetQ: string; cancel: string;
};

const S: Record<string, Strings> = {
  en: {
    general: 'General', language: 'Language', location: 'Location', prayerTimes: 'Prayer times',
    noAdjust: 'None', adjusted: n => `${n} adjusted`,
    notifications: 'Notifications', permTitle: 'Notifications are off',
    permDesc: 'Allow notifications to receive prayer alerts.', enable: 'Enable',
    preAlert: 'Pre-prayer alert', preAlertDesc: 'Extra reminder before prayer time', off: 'Off', min: 'min',
    jumuah: "Jumu'ah reminder", jumuahDesc: '30 min before Friday Dhuhr',
    islamicDates: 'Islamic date alerts', islamicDatesDesc: 'Ramadan, Eid, Laylat al-Qadr, Ashura…',
    silent: 'Silent night mode', silentDesc: 'No notifications at night (Fajr always on)', from: 'From', until: 'Until',
    sounds: 'Adhan sounds', preview: 'Play preview', stop: 'Stop preview',
    adhkar: 'Adhkar reminders', morning: 'Morning adhkar', evening: 'Evening adhkar',
    afterFajr: n => `${n} min after Fajr`, afterAsr: n => `${n} min after Asr`,
    home: 'Home screen', tracker: 'Prayer tracker', trackerDesc: 'The "did you pray?" card and notification buttons',
    learn: 'Learn to pray', learnDesc: 'Salah · Wudu · Ghusl, step by step', learnOnHome: 'Show "Learn to pray" on Home',
    wallpaperDesc: 'Tints the card on the Home screen.', autoWp: 'Auto wallpaper on holy days',
    autoWpDesc: 'Switches itself (Arafah, Ramadan, Eid…)',
    logoNote: 'Changes the in-app logo instantly. The iPhone home-screen icon only updates when you re-add the app (an iOS limitation).',
    quran: 'Quran', tasbih: 'Tasbih', profile: 'Profile', searchResults: 'Results',
    resetQ: 'Reset all settings to their defaults?', cancel: 'Cancel',
  },
  es: {
    general: 'General', language: 'Idioma', location: 'Ubicación', prayerTimes: 'Horarios de oración',
    noAdjust: 'Ninguno', adjusted: n => `${n} ${n === 1 ? 'ajustado' : 'ajustados'}`,
    notifications: 'Notificaciones', permTitle: 'Notificaciones desactivadas',
    permDesc: 'Permite las notificaciones para recibir los avisos de oración.', enable: 'Activar',
    preAlert: 'Alerta previa', preAlertDesc: 'Aviso anticipado antes del rezo', off: 'Desactivado', min: 'min',
    jumuah: "Recordatorio Jumu'ah", jumuahDesc: 'Aviso 30 min antes del Dhuhr del viernes',
    islamicDates: 'Fechas islámicas', islamicDatesDesc: 'Ramadán, Eid, Laylatul Qadr, Ashura…',
    silent: 'Modo silencio nocturno', silentDesc: 'Sin notificaciones de noche (Fajr siempre activo)', from: 'Desde', until: 'Hasta',
    sounds: 'Sonidos del adhan', preview: 'Escuchar', stop: 'Detener',
    adhkar: 'Recordatorios de adhkar', morning: 'Adhkar de la mañana', evening: 'Adhkar de la tarde',
    afterFajr: n => `${n} min después del Fajr`, afterAsr: n => `${n} min después del Asr`,
    home: 'Pantalla de inicio', tracker: 'Registro de rezos', trackerDesc: 'La tarjeta de "¿has rezado?" y los botones de la notificación',
    learn: 'Aprende a rezar', learnDesc: 'Salah · Wudu · Ghusl, paso a paso', learnOnHome: 'Mostrar "Aprende a rezar" en inicio',
    wallpaperDesc: 'Da color a la tarjeta de la pantalla de inicio.', autoWp: 'Fondo automático en días sagrados',
    autoWpDesc: 'Cambia solo (Arafah, Ramadán, Eid…)',
    logoNote: 'Cambia el logo dentro de la app al instante. El icono de la pantalla de inicio del iPhone solo se actualiza al volver a añadir la app (limitación de iOS).',
    quran: 'Corán', tasbih: 'Tasbih', profile: 'Perfil', searchResults: 'Resultados',
    resetQ: '¿Restablecer todos los ajustes a sus valores por defecto?', cancel: 'Cancelar',
  },
  ar: {
    general: 'عام', language: 'اللغة', location: 'الموقع', prayerTimes: 'مواقيت الصلاة',
    noAdjust: 'لا يوجد', adjusted: n => `${n} معدّل`,
    notifications: 'الإشعارات', permTitle: 'الإشعارات متوقفة',
    permDesc: 'اسمح بالإشعارات لتصلك تنبيهات الصلاة.', enable: 'تفعيل',
    preAlert: 'تنبيه مبكر', preAlertDesc: 'إشعار قبل وقت الصلاة', off: 'مُعطَّل', min: 'د',
    jumuah: 'تذكير الجمعة', jumuahDesc: '30 دقيقة قبل الظهر كل جمعة',
    islamicDates: 'التواريخ الإسلامية', islamicDatesDesc: 'رمضان، عيد، ليلة القدر، عاشوراء…',
    silent: 'الوضع الصامت الليلي', silentDesc: 'بدون إشعارات ليلاً (الفجر دائماً نشط)', from: 'من', until: 'إلى',
    sounds: 'أصوات الأذان', preview: 'استماع', stop: 'إيقاف',
    adhkar: 'تذكير الأذكار', morning: 'أذكار الصباح', evening: 'أذكار المساء',
    afterFajr: n => `بعد الفجر بـ ${n} دقيقة`, afterAsr: n => `بعد العصر بـ ${n} دقيقة`,
    home: 'الشاشة الرئيسية', tracker: 'سجل الصلوات', trackerDesc: 'بطاقة "هل صليت؟" وأزرار الإشعار',
    learn: 'تعلّم الصلاة', learnDesc: 'الصلاة · الوضوء · الغسل خطوة بخطوة', learnOnHome: 'إظهار "تعلّم الصلاة" في الرئيسية',
    wallpaperDesc: 'يلوّن بطاقة الشاشة الرئيسية.', autoWp: 'خلفية تلقائية في الأيام المباركة',
    autoWpDesc: 'يتغيّر تلقائياً (عرفة، رمضان، العيد…)',
    logoNote: 'يتغيّر شعار التطبيق فوراً داخل التطبيق. أما أيقونة الشاشة الرئيسية في الآيفون فلا تتحدّث إلا بإعادة إضافة التطبيق (قيد من iOS).',
    quran: 'القرآن', tasbih: 'التسبيح', profile: 'الملف الشخصي', searchResults: 'النتائج',
    resetQ: 'إعادة كل الإعدادات إلى قيمها الافتراضية؟', cancel: 'إلغاء',
  },
  fr: {
    general: 'Général', language: 'Langue', location: 'Lieu', prayerTimes: 'Horaires de prière',
    noAdjust: 'Aucun', adjusted: n => `${n} ajusté${n > 1 ? 's' : ''}`,
    notifications: 'Notifications', permTitle: 'Notifications désactivées',
    permDesc: 'Autorisez les notifications pour recevoir les alertes de prière.', enable: 'Activer',
    preAlert: 'Alerte anticipée', preAlertDesc: 'Rappel supplémentaire avant la prière', off: 'Désactivé', min: 'min',
    jumuah: 'Rappel du Jumu‘ah', jumuahDesc: '30 min avant le Dhuhr du vendredi',
    islamicDates: 'Dates islamiques', islamicDatesDesc: 'Ramadan, Aïd, Laylat al-Qadr, Achoura…',
    silent: 'Mode nuit silencieux', silentDesc: 'Pas de notifications la nuit (Fajr toujours actif)', from: 'De', until: 'À',
    sounds: 'Sons de l’adhan', preview: 'Écouter', stop: 'Arrêter',
    adhkar: 'Rappels d’adhkar', morning: 'Adhkar du matin', evening: 'Adhkar du soir',
    afterFajr: n => `${n} min après Fajr`, afterAsr: n => `${n} min après Asr`,
    home: 'Écran d’accueil', tracker: 'Suivi des prières', trackerDesc: 'La carte « as-tu prié ? » et les boutons de notification',
    learn: 'Apprendre à prier', learnDesc: 'Salah · Wudu · Ghusl, pas à pas', learnOnHome: 'Afficher « Apprendre à prier » sur l’accueil',
    wallpaperDesc: 'Colore la carte de l’écran d’accueil.', autoWp: 'Fond automatique les jours saints',
    autoWpDesc: 'Change tout seul (Arafat, Ramadan, Aïd…)',
    logoNote: 'Change le logo dans l’app instantanément. L’icône de l’écran d’accueil de l’iPhone ne se met à jour qu’en réajoutant l’app (limite d’iOS).',
    quran: 'Coran', tasbih: 'Tasbih', profile: 'Profil', searchResults: 'Résultats',
    resetQ: 'Rétablir tous les réglages par défaut ?', cancel: 'Annuler',
  },
  de: {
    general: 'Allgemein', language: 'Sprache', location: 'Ort', prayerTimes: 'Gebetszeiten',
    noAdjust: 'Keine', adjusted: n => `${n} angepasst`,
    notifications: 'Benachrichtigungen', permTitle: 'Benachrichtigungen aus',
    permDesc: 'Erlaube Benachrichtigungen, um Gebetserinnerungen zu erhalten.', enable: 'Aktivieren',
    preAlert: 'Vorab-Erinnerung', preAlertDesc: 'Zusätzliche Erinnerung vor dem Gebet', off: 'Aus', min: 'Min.',
    jumuah: 'Jumu‘a-Erinnerung', jumuahDesc: '30 Min. vor dem Freitags-Dhuhr',
    islamicDates: 'Islamische Daten', islamicDatesDesc: 'Ramadan, Eid, Laylat al-Qadr, Aschura…',
    silent: 'Stiller Nachtmodus', silentDesc: 'Nachts keine Benachrichtigungen (Fadschr immer an)', from: 'Von', until: 'Bis',
    sounds: 'Adhan-Töne', preview: 'Anhören', stop: 'Stoppen',
    adhkar: 'Adhkar-Erinnerungen', morning: 'Morgen-Adhkar', evening: 'Abend-Adhkar',
    afterFajr: n => `${n} Min. nach Fadschr`, afterAsr: n => `${n} Min. nach Asr`,
    home: 'Startbildschirm', tracker: 'Gebets-Tracker', trackerDesc: 'Die Karte „Hast du gebetet?“ und Benachrichtigungs-Buttons',
    learn: 'Beten lernen', learnDesc: 'Salah · Wudu · Ghusl, Schritt für Schritt', learnOnHome: '„Beten lernen“ auf Start zeigen',
    wallpaperDesc: 'Färbt die Karte auf dem Startbildschirm.', autoWp: 'Automatischer Hintergrund an heiligen Tagen',
    autoWpDesc: 'Wechselt von selbst (Arafat, Ramadan, Eid…)',
    logoNote: 'Ändert das Logo in der App sofort. Das iPhone-Homescreen-Symbol ändert sich erst, wenn du die App neu hinzufügst (iOS-Einschränkung).',
    quran: 'Koran', tasbih: 'Tasbih', profile: 'Profil', searchResults: 'Ergebnisse',
    resetQ: 'Alle Einstellungen auf Standard zurücksetzen?', cancel: 'Abbrechen',
  },
  tr: {
    general: 'Genel', language: 'Dil', location: 'Konum', prayerTimes: 'Namaz vakitleri',
    noAdjust: 'Yok', adjusted: n => `${n} ayarlı`,
    notifications: 'Bildirimler', permTitle: 'Bildirimler kapalı',
    permDesc: 'Namaz uyarıları almak için bildirimlere izin ver.', enable: 'Aç',
    preAlert: 'Ön uyarı', preAlertDesc: 'Vakitten önce ek hatırlatma', off: 'Kapalı', min: 'dk',
    jumuah: 'Cuma hatırlatıcısı', jumuahDesc: 'Cuma öğle namazından 30 dk önce',
    islamicDates: 'İslami günler', islamicDatesDesc: 'Ramazan, Bayram, Kadir Gecesi, Aşure…',
    silent: 'Sessiz gece modu', silentDesc: 'Gece bildirim yok (İmsak her zaman açık)', from: 'Başlangıç', until: 'Bitiş',
    sounds: 'Ezan sesleri', preview: 'Dinle', stop: 'Durdur',
    adhkar: 'Zikir hatırlatıcıları', morning: 'Sabah zikirleri', evening: 'Akşam zikirleri',
    afterFajr: n => `İmsaktan ${n} dk sonra`, afterAsr: n => `İkindiden ${n} dk sonra`,
    home: 'Ana ekran', tracker: 'Namaz takibi', trackerDesc: '"Kıldın mı?" kartı ve bildirim düğmeleri',
    learn: 'Namaz öğren', learnDesc: 'Namaz · Abdest · Gusül, adım adım', learnOnHome: '"Namaz öğren"i ana ekranda göster',
    wallpaperDesc: 'Ana ekrandaki kartı renklendirir.', autoWp: 'Mübarek günlerde otomatik arka plan',
    autoWpDesc: 'Kendiliğinden değişir (Arefe, Ramazan, Bayram…)',
    logoNote: 'Uygulama içi logo hemen değişir. iPhone ana ekran simgesi yalnızca uygulamayı yeniden eklediğinde güncellenir (iOS sınırlaması).',
    quran: 'Kuran', tasbih: 'Tesbih', profile: 'Profil', searchResults: 'Sonuçlar',
    resetQ: 'Tüm ayarlar varsayılana sıfırlansın mı?', cancel: 'Vazgeç',
  },
  pt: {
    general: 'Geral', language: 'Idioma', location: 'Local', prayerTimes: 'Horários de oração',
    noAdjust: 'Nenhum', adjusted: n => `${n} ajustado${n > 1 ? 's' : ''}`,
    notifications: 'Notificações', permTitle: 'Notificações desativadas',
    permDesc: 'Permita as notificações para receber os avisos de oração.', enable: 'Ativar',
    preAlert: 'Alerta prévio', preAlertDesc: 'Lembrete extra antes da oração', off: 'Desativado', min: 'min',
    jumuah: 'Lembrete de Jumu‘ah', jumuahDesc: '30 min antes do Dhuhr de sexta',
    islamicDates: 'Datas islâmicas', islamicDatesDesc: 'Ramadã, Eid, Laylat al-Qadr, Ashura…',
    silent: 'Modo noturno silencioso', silentDesc: 'Sem notificações à noite (Fajr sempre ativo)', from: 'De', until: 'Até',
    sounds: 'Sons do adhan', preview: 'Ouvir', stop: 'Parar',
    adhkar: 'Lembretes de adhkar', morning: 'Adhkar da manhã', evening: 'Adhkar da tarde',
    afterFajr: n => `${n} min depois do Fajr`, afterAsr: n => `${n} min depois do Asr`,
    home: 'Tela inicial', tracker: 'Registro de orações', trackerDesc: 'O cartão "você rezou?" e os botões da notificação',
    learn: 'Aprenda a rezar', learnDesc: 'Salah · Wudu · Ghusl, passo a passo', learnOnHome: 'Mostrar "Aprenda a rezar" no início',
    wallpaperDesc: 'Dá cor ao cartão da tela inicial.', autoWp: 'Fundo automático em dias sagrados',
    autoWpDesc: 'Muda sozinho (Arafat, Ramadã, Eid…)',
    logoNote: 'Muda o logo dentro do app na hora. O ícone da tela inicial do iPhone só atualiza ao adicionar o app de novo (limitação do iOS).',
    quran: 'Alcorão', tasbih: 'Tasbih', profile: 'Perfil', searchResults: 'Resultados',
    resetQ: 'Restaurar todos os ajustes para o padrão?', cancel: 'Cancelar',
  },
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

const AGE_T: Record<string, { label: string; desc: string; notSet: string; child: string; adult: string }> = {
  en: { label: 'Age', desc: 'Used to adapt prayer reminders to your stage.', notSet: 'Not set', child: 'Learning mode: prayers are encouraged gently — no pressure.', adult: 'Accountable mode: full reminders and streak tracking.' },
  es: { label: 'Edad', desc: 'Se usa para adaptar los recordatorios a tu etapa.', notSet: 'Sin definir', child: 'Modo aprendizaje: los rezos se animan con cariño, sin presión.', adult: 'Modo responsable: recordatorios completos y seguimiento de racha.' },
  ar: { label: 'العمر', desc: 'يُستخدم لتكييف التذكيرات حسب مرحلتك.', notSet: 'غير محدد', child: 'وضع التعلّم: تُشجَّع الصلوات بلطف دون ضغط.', adult: 'وضع المكلَّف: تذكيرات كاملة وتتبع للاستمرارية.' },
  fr: { label: 'Âge', desc: 'Adapte les rappels à votre étape.', notSet: 'Non défini', child: 'Mode apprentissage : prières encouragées en douceur.', adult: 'Mode responsable : rappels complets et suivi de série.' },
  de: { label: 'Alter', desc: 'Passt Erinnerungen an deine Phase an.', notSet: 'Nicht gesetzt', child: 'Lernmodus: Gebete werden sanft gefördert.', adult: 'Verantwortlich: volle Erinnerungen und Serien-Tracking.' },
  tr: { label: 'Yaş', desc: 'Hatırlatıcıları aşamana göre uyarlar.', notSet: 'Belirtilmedi', child: 'Öğrenme modu: namazlar nazikçe teşvik edilir.', adult: 'Sorumlu mod: tam hatırlatıcılar ve seri takibi.' },
  pt: { label: 'Idade', desc: 'Usada para adaptar os lembretes à sua fase.', notSet: 'Não definida', child: 'Modo aprendizagem: orações incentivadas com carinho.', adult: 'Modo responsável: lembretes completos e sequência.' },
};

const LANGUAGES: { code: ReminderSettings['language']; label: string }[] = [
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
] as const;

const RECITERS = [
  { id: 'ar.alafasy', name: 'Mishary Alafasy', ar: 'مشاري راشد العفاسي' },
  { id: 'ar.yasseraddussari', name: 'Yasser Al-Dossari', ar: 'ياسر الدوسري' },
  { id: 'ar.saadghamidi', name: 'Saad Al-Ghamdi', ar: 'سعد الغامدي' },
  { id: 'ar.abdurrahmaansudais', name: 'Abdul Rahman Al-Sudais', ar: 'السديس' },
  { id: 'ar.mahermuaiqly', name: 'Maher Al-Muaiqly', ar: 'ماهر المعيقلي' },
  { id: 'ar.husary', name: 'Mahmoud Khalil Al-Husary', ar: 'الحصري' },
  { id: 'ar.ahmedajamy', name: 'Ahmed Al-Ajamy', ar: 'أحمد بن علي العجمي' },
  { id: 'ar.shaatree', name: 'Abu Bakr Al-Shatri', ar: 'أبو بكر الشاطري' },
];

const PRAYER_KEYS = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as const;
type PrayerKey = typeof PRAYER_KEYS[number];

const PRAYER_ICONS: Record<PrayerKey, LucideIcon> = {
  Fajr: Sunrise, Sunrise: Sun, Dhuhr: Sun, Asr: SunDim, Maghrib: Sunset, Isha: Moon,
};

// Swatches mirror the Home card tints (image wallpapers use their own photo).
const WALLPAPER_SWATCH: Record<string, { img?: string; bg?: string }> = {
  plum: { bg: 'bg-gradient-to-br from-accent-bright via-accent to-accent-deep' },
  arafat: { img: '/arafat_wallpaper.png' },
  mosque: { img: '/mosque_night_wp.png' },
  navy_gold: { img: '/navy_gold_wp.png' },
  emerald: { bg: 'bg-gradient-to-br from-emerald-600 to-emerald-900' },
  charcoal: { bg: 'bg-gradient-to-br from-zinc-600 to-zinc-900' },
  midnight: { bg: 'bg-gradient-to-br from-blue-800 to-slate-900' },
  rose: { bg: 'bg-gradient-to-br from-rose-500 to-rose-900' },
  ocean: { bg: 'bg-gradient-to-br from-cyan-600 to-cyan-900' },
};

// ---------------------------------------------------------------------------
// iOS-style building blocks
// ---------------------------------------------------------------------------

// Inset divider: every row after the first in a group draws a hairline above
// its text column (not under the icon), like iOS grouped lists.
const DIVIDER = 'border-line [.srow~.srow_&]:border-t';

const THEME_T: Record<string, { title: string; system: string; light: string; dark: string; footer: string }> = {
  es: { title: 'Apariencia', system: 'Automático', light: 'Claro', dark: 'Oscuro', footer: 'Automático sigue el modo de tu móvil.' },
  en: { title: 'Appearance', system: 'Automatic', light: 'Light', dark: 'Dark', footer: 'Automatic follows your phone’s setting.' },
  ar: { title: 'المظهر', system: 'تلقائي', light: 'فاتح', dark: 'داكن', footer: 'التلقائي يتبع وضع هاتفك.' },
  fr: { title: 'Apparence', system: 'Automatique', light: 'Clair', dark: 'Sombre', footer: 'Automatique suit le réglage de votre téléphone.' },
  de: { title: 'Darstellung', system: 'Automatisch', light: 'Hell', dark: 'Dunkel', footer: 'Automatisch folgt der Einstellung deines Handys.' },
  tr: { title: 'Görünüm', system: 'Otomatik', light: 'Açık', dark: 'Koyu', footer: 'Otomatik, telefonunun ayarını izler.' },
  pt: { title: 'Aparência', system: 'Automático', light: 'Claro', dark: 'Escuro', footer: 'Automático segue o modo do seu celular.' },
};

const BK: Record<string, { title: string; save: string; saveDesc: string; restore: string; restoreDesc: string; footer: string; invalid: string }> = {
  es: { title: 'Tus datos', save: 'Guardar copia de seguridad', saveDesc: 'Rezos, marcadores, tasbih, ajustes…', restore: 'Restaurar una copia', restoreDesc: 'Desde un archivo .json de Al Nour', footer: 'No hay cuentas: todo vive en este dispositivo. Guarda una copia antes de cambiar de móvil o borrar el navegador.', invalid: 'Ese archivo no es una copia de Al Nour.' },
  en: { title: 'Your data', save: 'Save a backup', saveDesc: 'Prayers, bookmarks, tasbih, settings…', restore: 'Restore a backup', restoreDesc: 'From an Al Nour .json file', footer: 'There are no accounts: everything lives on this device. Save a backup before changing phones or clearing the browser.', invalid: 'That file is not an Al Nour backup.' },
  ar: { title: 'بياناتك', save: 'حفظ نسخة احتياطية', saveDesc: 'الصلوات والعلامات والتسبيح والإعدادات…', restore: 'استعادة نسخة', restoreDesc: 'من ملف ‎.json‎ من النور', footer: 'لا توجد حسابات: كل شيء محفوظ على هذا الجهاز. احفظ نسخة قبل تغيير الهاتف أو مسح المتصفح.', invalid: 'هذا الملف ليس نسخة من النور.' },
  fr: { title: 'Vos données', save: 'Enregistrer une sauvegarde', saveDesc: 'Prières, favoris, tasbih, réglages…', restore: 'Restaurer une sauvegarde', restoreDesc: 'Depuis un fichier .json d’Al Nour', footer: 'Pas de compte : tout reste sur cet appareil. Sauvegardez avant de changer de téléphone ou de vider le navigateur.', invalid: 'Ce fichier n’est pas une sauvegarde Al Nour.' },
  de: { title: 'Deine Daten', save: 'Sicherung speichern', saveDesc: 'Gebete, Lesezeichen, Tasbih, Einstellungen…', restore: 'Sicherung wiederherstellen', restoreDesc: 'Aus einer Al-Nour-.json-Datei', footer: 'Es gibt keine Konten: Alles liegt auf diesem Gerät. Sichere deine Daten, bevor du das Handy wechselst oder den Browser leerst.', invalid: 'Diese Datei ist keine Al-Nour-Sicherung.' },
  tr: { title: 'Verilerin', save: 'Yedek kaydet', saveDesc: 'Namazlar, yer imleri, tesbih, ayarlar…', restore: 'Yedeği geri yükle', restoreDesc: 'Al Nour .json dosyasından', footer: 'Hesap yok: her şey bu cihazda. Telefon değiştirmeden veya tarayıcıyı temizlemeden önce yedek al.', invalid: 'Bu dosya bir Al Nour yedeği değil.' },
  pt: { title: 'Seus dados', save: 'Salvar uma cópia', saveDesc: 'Orações, marcadores, tasbih, ajustes…', restore: 'Restaurar uma cópia', restoreDesc: 'De um arquivo .json do Al Nour', footer: 'Não há contas: tudo fica neste aparelho. Salve uma cópia antes de trocar de celular ou limpar o navegador.', invalid: 'Esse arquivo não é uma cópia do Al Nour.' },
};

function BackupSection({ lang }: { lang: string }) {
  const b = BK[lang] || BK.en;
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState(false);
  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      await importBackup(file);
      window.location.reload();
    } catch {
      setError(true);
    }
  };
  return (
    <Section title={b.title} footer={error ? <span className="text-red-600">{b.invalid}</span> : b.footer}>
      <Row icon={Download} label={b.save} sub={b.saveDesc} onClick={() => exportBackup()} />
      <Row icon={Upload} label={b.restore} sub={b.restoreDesc} onClick={() => fileRef.current?.click()} />
      <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={onFile} />
    </Section>
  );
}

function Section({ title, footer, children }: { title?: string; footer?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="mb-7">
      {title && <h2 className="px-4 mb-2 text-[13px] font-semibold text-sage">{title}</h2>}
      <div className={`${ui.card} overflow-hidden`}>{children}</div>
      {footer && <div className="px-4 mt-2 text-[12px] leading-relaxed text-sage">{footer}</div>}
    </section>
  );
}

function IconBox({ icon: Icon, danger }: { icon: LucideIcon; danger?: boolean }) {
  return (
    <span
      className={`w-8 h-8 rounded-[10px] flex items-center justify-center shrink-0 ${
        danger ? 'bg-red-500/10 text-red-600' : 'bg-gold/10 text-gold'
      }`}
    >
      <Icon size={18} strokeWidth={2} />
    </span>
  );
}

function Switch({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden
      className={`relative inline-flex w-[51px] h-[31px] shrink-0 rounded-full transition-colors duration-200 ${
        on ? 'bg-accent' : 'bg-fg/15'
      }`}
    >
      <span
        className={`absolute top-[2px] start-[2px] w-[27px] h-[27px] rounded-full bg-surface shadow-md transition-transform duration-200 ${
          on ? 'translate-x-5 rtl:-translate-x-5' : 'translate-x-0'
        }`}
      />
    </span>
  );
}

// `key` is declared because the project ships without @types/react.
type Keyed = { key?: React.Key };

interface RowProps extends Keyed {
  icon?: LucideIcon;
  inset?: boolean; // keep alignment with icon rows when there is no icon
  danger?: boolean;
  label: React.ReactNode;
  sub?: React.ReactNode;
  value?: React.ReactNode;
  chevron?: boolean;
  trailing?: React.ReactNode;
  onClick?: () => void;
  role?: string;
  checked?: boolean;
}

function Row({ icon, inset, danger, label, sub, value, chevron, trailing, onClick, role, checked }: RowProps) {
  const content = (
    <>
      {icon ? <IconBox icon={icon} danger={danger} /> : inset ? <span className="w-8 shrink-0" /> : null}
      <span className={`flex-1 min-w-0 flex items-center gap-3 self-stretch py-3 pe-4 ${DIVIDER}`}>
        <span className="flex-1 min-w-0 text-start">
          <span className={`block text-[15px] leading-snug ${danger ? 'text-red-600' : 'text-fg'}`}>{label}</span>
          {sub && <span className="block text-[13px] leading-snug text-sage mt-0.5">{sub}</span>}
        </span>
        {value != null && <span className="text-[15px] text-sage truncate max-w-[45%] text-end">{value}</span>}
        {trailing}
        {chevron && <ChevronRight size={18} className="text-sage/60 shrink-0 rtl:rotate-180" />}
      </span>
    </>
  );
  const cls = 'srow w-full flex items-center gap-3 ps-4 min-h-[52px] text-start';
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        role={role}
        aria-checked={role === 'switch' ? checked : undefined}
        className={`${cls} transition-colors active:bg-fg/[0.04] focus-visible:outline-none focus-visible:bg-gold/[0.06]`}
      >
        {content}
      </button>
    );
  }
  return <div className={cls}>{content}</div>;
}

function SwitchRow({ on, onToggle, ...rest }: Omit<RowProps, 'onClick' | 'trailing' | 'role' | 'checked' | 'value' | 'chevron'> & { on: boolean; onToggle: () => void }) {
  return <Row {...rest} onClick={onToggle} role="switch" checked={on} trailing={<Switch on={on} />} />;
}

interface SelectRowProps extends Keyed {
  icon?: LucideIcon;
  inset?: boolean;
  label: string;
  sub?: React.ReactNode;
  value: string | number;
  options: { value: string | number; label: string }[];
  onChange: (raw: string) => void;
  trailing?: React.ReactNode;
}

// A row whose value opens the native picker (wheel on iOS) via an invisible <select>.
function SelectRow({ icon, inset, label, sub, value, options, onChange, trailing }: SelectRowProps) {
  const current = options.find(o => String(o.value) === String(value))?.label ?? '';
  return (
    <div className="srow flex items-center gap-3 ps-4 min-h-[52px]">
      {icon ? <IconBox icon={icon} /> : inset ? <span className="w-8 shrink-0" /> : null}
      <span className={`flex-1 min-w-0 flex items-center gap-2 self-stretch ${trailing ? 'pe-2' : 'pe-4'} ${DIVIDER}`}>
        <label className="relative flex-1 min-w-0 flex items-center gap-2 self-stretch py-3 cursor-pointer rounded-lg has-[select:focus-visible]:bg-gold/[0.06]">
          <span className="flex-1 min-w-0 text-start">
            <span className="block text-[15px] leading-snug text-fg">{label}</span>
            {sub && <span className="block text-[13px] leading-snug text-sage mt-0.5">{sub}</span>}
          </span>
          <span className="text-[15px] text-sage truncate max-w-[50%] text-end">{current}</span>
          <ChevronsUpDown size={16} className="text-sage/60 shrink-0" />
          <select
            aria-label={label}
            value={String(value)}
            onChange={e => onChange(e.target.value)}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer text-base appearance-none"
          >
            {options.map(o => (
              <option key={String(o.value)} value={String(o.value)}>{o.label}</option>
            ))}
          </select>
        </label>
        {trailing}
      </span>
    </div>
  );
}

function Segmented<T extends string | boolean>({
  options, value, onChange, id, className = '',
}: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; id: string; className?: string }) {
  return (
    <div role="radiogroup" className={`grid grid-flow-col auto-cols-fr p-[3px] rounded-xl bg-fg/[0.06] ${className}`}>
      {options.map(o => {
        const active = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={`relative h-10 px-3 rounded-[9px] text-[13px] font-semibold transition-colors ${active ? 'text-fg' : 'text-sage'}`}
          >
            {active && (
              <motion.span
                layoutId={`seg-${id}`}
                className="absolute inset-0 rounded-[9px] bg-raised shadow-sm"
                transition={{ type: 'spring', stiffness: 500, damping: 38 }}
              />
            )}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function CheckRow({ label, sub, selected, onClick, dir }: Keyed & { label: string; sub?: string; selected: boolean; onClick: () => void; dir?: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className="srow w-full flex items-center ps-4 min-h-[52px] text-start transition-colors active:bg-fg/[0.04]"
    >
      <span className={`flex-1 min-w-0 flex items-center gap-3 self-stretch py-3 pe-4 ${DIVIDER}`}>
        <span className="flex-1 min-w-0">
          <span dir={dir} className={`block text-[15px] leading-snug ${selected ? 'text-gold font-semibold' : 'text-fg'}`}>{label}</span>
          {sub && <span className="block text-[13px] leading-snug text-sage mt-0.5">{sub}</span>}
        </span>
        {selected && <Check size={20} className="text-gold shrink-0" />}
      </span>
    </button>
  );
}

// Full-screen drill-in page (hides the tab bar while open).
function SubPage({ title, onBack, children }: Keyed & { title: string; onBack: () => void; children: React.ReactNode }) {
  useScrollLock();
  return (
    <motion.div
      className={`${ui.overlay} app-scroll`}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
    >
      <ScreenHeader title={title} onBack={onBack} />
      <div className="max-w-xl mx-auto px-4 pt-2 pb-28">{children}</div>
    </motion.div>
  );
}

// ---------------------------------------------------------------------------
// Screen
// ---------------------------------------------------------------------------

type Page = 'language' | 'method' | 'reciter' | 'offsets';

const LOGO_COLOR_T: Record<string, [string, string]> = {
  en: ['Blue', 'Purple'], es: ['Azul', 'Morado'], ar: ['أزرق', 'بنفسجي'], fr: ['Bleu', 'Violet'], de: ['Blau', 'Lila'], tr: ['Mavi', 'Mor'], pt: ['Azul', 'Roxo'],
};

const LOGO_MOSQUE_T: Record<string, string> = {
  en: 'Mosque', es: 'Mezquita', ar: 'مسجد', fr: 'Mosquée', de: 'Moschee', tr: 'Cami', pt: 'Mesquita',
};

export function SettingsScreen({ onBack }: { onBack?: () => void } = {}) {
  const {
    settings, updateSetting, notificationPermission,
    requestNotificationPermission, resetSettings,
  } = useSettings();
  const { resolvedCityName, refreshPrayerTimes, prayerData } = usePrayerData();

  const lang = settings.language || 'es';
  const t = translations[lang] || translations.es;
  const s = S[lang] || S.en;
  const th = THEME_T[lang] || THEME_T.en;
  const ageT = AGE_T[lang] || AGE_T.en;
  const prayerName = (p: string) => (LOCALIZED_PRAYERS[lang] || LOCALIZED_PRAYERS.en)[p] || p;

  const [page, setPage] = useState<Page | null>(null);
  // Learn-to-pray overlay (also openable here, not only from Home)
  const [showLearn, setShowLearn] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  // Audio preview state
  const [playingPreview, setPlayingPreview] = useState<string | null>(null);
  const stopAudioRef = useRef<(() => void) | null>(null);

  // Manual city search states
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);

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
    const lat = prayerData?.meta?.latitude ?? settings.manualLatitude;
    const lng = prayerData?.meta?.longitude ?? settings.manualLongitude;
    window.open(`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`, '_blank');
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshPrayerTimes();
    } finally {
      setRefreshing(false);
    }
  };

  const handleReset = () => {
    resetSettings();
    if (stopAudioRef.current) stopAudioRef.current();
    setPlayingPreview(null);
    setConfirmReset(false);
  };

  // ---- derived display values ----
  const method = SUNNI_METHODS.find(m => m.id === settings.calculationMethod);
  const languageLabel = LANGUAGES.find(l => l.code === settings.language)?.label ?? settings.language;
  const reciter = RECITERS.find(r => r.id === settings.reciter);
  const adjustedCount = PRAYER_KEYS.filter(p => (settings.offsets[p] || 0) !== 0).length;

  const hourLabel = (h: number) =>
    settings.use24h ? `${String(h).padStart(2, '0')}:00` : `${h % 12 === 0 ? 12 : h % 12}:00 ${h < 12 ? 'AM' : 'PM'}`;
  const hourOptions = Array.from({ length: 24 }, (_, i) => ({ value: i, label: hourLabel(i) }));

  const fajrSoundOptions = [
    { value: 'makkah', label: t.soundMakkah },
    { value: 'madinah', label: t.soundMadinah },
    { value: 'alafasy', label: t.soundAlafasy },
    { value: 'chime', label: t.soundChime },
    { value: 'beep', label: t.soundBeep },
    { value: 'none', label: t.soundNone },
  ];
  const generalSoundOptions = [
    { value: 'chime', label: t.soundChime },
    { value: 'beep', label: t.soundBeep },
    { value: 'makkah', label: t.soundMakkah },
    { value: 'madinah', label: t.soundMadinah },
    { value: 'alafasy', label: t.soundAlafasy },
    { value: 'none', label: t.soundNone },
  ];

  const previewButton = (key: string, sound: string) => {
    const playing = playingPreview === key;
    return (
      <motion.button
        type="button"
        whileTap={{ scale: 0.96 }}
        onClick={() => handleToggleSoundPreview(key, sound)}
        disabled={sound === 'none'}
        aria-label={playing ? s.stop : s.preview}
        className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 transition-colors disabled:opacity-40 ${
          playing ? 'bg-accent text-white' : 'bg-gold/10 text-gold'
        }`}
      >
        {playing ? <Pause size={18} /> : <Play size={18} className="ms-0.5" />}
      </motion.button>
    );
  };

  const wallpapers: { id: ReminderSettings['wallpaper']; label: string }[] = [
    { id: 'plum', label: t.wpPlum },
    { id: 'arafat', label: t.wpArafat },
    { id: 'mosque', label: t.wpMosque },
    { id: 'navy_gold', label: t.wpNavyGold },
    { id: 'emerald', label: t.wpEmerald },
    { id: 'charcoal', label: t.wpCharcoal },
    { id: 'midnight', label: t.wpMidnight },
    { id: 'rose', label: t.wpRose },
    { id: 'ocean', label: t.wpOcean },
  ];

  const logos: { id: ReminderSettings['appLogo']; label: string; src: string }[] = [
    { id: 'default', label: LOGO_COLOR_T[lang]?.[0] || LOGO_COLOR_T.en[0], src: '/logo.svg' },
    { id: 'purple', label: LOGO_COLOR_T[lang]?.[1] || LOGO_COLOR_T.en[1], src: '/logo-purple.svg' },
    { id: 'mosque', label: LOGO_MOSQUE_T[lang] || LOGO_MOSQUE_T.en, src: '/logo-mosque.svg' },
  ];

  return (
    <div className="min-h-full text-fg pb-28">
      <ScreenHeader title={t.tabSettings} onBack={onBack} />

      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className="max-w-xl mx-auto px-4 pt-2"
      >
        {/* General */}
        <Section
          title={s.general}
          footer={
            <>
              {ageT.desc}
              {settings.age != null && (
                <span className="block mt-1 text-gold">
                  {isAccountable(settings.age) ? ageT.adult : ageT.child}
                </span>
              )}
            </>
          }
        >
          <Row icon={Globe} label={s.language} value={languageLabel} chevron onClick={() => setPage('language')} />
          <Row
            icon={User}
            label={ageT.label}
            sub={settings.age == null ? ageT.notSet : undefined}
            trailing={
              <span className="flex items-center gap-1.5 shrink-0">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  aria-label="−"
                  onClick={() => updateSetting('age', Math.max(4, (settings.age ?? 15) - 1))}
                  className="w-11 h-11 rounded-full bg-fg/[0.06] text-gold flex items-center justify-center"
                >
                  <Minus size={18} />
                </motion.button>
                <input
                  type="number"
                  inputMode="numeric"
                  min={4}
                  max={120}
                  value={settings.age ?? ''}
                  placeholder="—"
                  aria-label={ageT.label}
                  onChange={e => {
                    const v = e.target.value;
                    updateSetting('age', v === '' ? null : Math.max(4, Math.min(120, parseInt(v) || 0)));
                  }}
                  className="w-12 h-11 rounded-xl bg-transparent text-center text-base font-semibold tabular-nums text-fg placeholder:text-sage focus:outline-none focus:bg-gold/[0.06] [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                />
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  aria-label="+"
                  onClick={() => updateSetting('age', Math.min(120, (settings.age ?? 14) + 1))}
                  className="w-11 h-11 rounded-full bg-fg/[0.06] text-gold flex items-center justify-center"
                >
                  <Plus size={18} />
                </motion.button>
              </span>
            }
          />
        </Section>

        <Section title={th.title} footer={th.footer}>
          <div className="srow p-3">
            <Segmented
              id="theme"
              value={settings.theme || 'system'}
              onChange={v => updateSetting('theme', v)}
              options={(['system', 'light', 'dark'] as const).map(v => ({ value: v, label: th[v] }))}
            />
          </div>
        </Section>

        {/* Location */}
        <Section title={s.location}>
          <div className="srow p-3">
            <Segmented
              id="location"
              value={settings.locationMode}
              onChange={v => updateSetting('locationMode', v)}
              options={[
                { value: 'auto', label: t.autoLocation },
                { value: 'manual', label: t.manualLocation },
              ]}
            />
          </div>
          <Row
            icon={MapPin}
            label={<span className="font-semibold">{resolvedCityName}</span>}
            sub={t.yourLocation}
            trailing={
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={handleRefresh}
                aria-label={t.locateMeNow}
                title={t.locateMeNow}
                className="w-11 h-11 -me-2 rounded-full flex items-center justify-center text-gold hover:bg-gold/10 shrink-0"
              >
                <RefreshCw size={18} className={refreshing ? 'animate-spin' : ''} />
              </motion.button>
            }
          />
          {settings.locationMode === 'manual' && (
            <div className="srow ps-4 pe-4 py-3">
              <div className="ps-11">
                <form
                  role="search"
                  onSubmit={e => { e.preventDefault(); handleCitySearch(); }}
                  className="flex items-center gap-2 h-11 ps-3 pe-1 rounded-xl bg-fg/[0.06] focus-within:ring-2 focus-within:ring-gold/30"
                >
                  <input
                    type="search"
                    enterKeyHint="search"
                    placeholder={t.searchCityPlaceholder}
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    className="flex-1 min-w-0 bg-transparent text-base text-fg placeholder:text-sage focus:outline-none"
                  />
                  <button
                    type="submit"
                    aria-label={t.searchCityPlaceholder}
                    className="w-9 h-9 -me-1.5 rounded-full flex items-center justify-center text-gold shrink-0"
                  >
                    {searching ? <RefreshCw size={18} className="animate-spin" /> : <Search size={18} />}
                  </button>
                </form>
                {searching && <p className="sr-only" role="status">{t.searching}</p>}
              </div>
            </div>
          )}
          {settings.locationMode === 'manual' && searchResults.length > 0 && (
            <div role="list" aria-label={s.searchResults}>
              {searchResults.map(result => (
                <Row
                  key={result.place_id}
                  inset
                  label={<span className="block truncate">{result.display_name.split(',').slice(0, 2).join(',')}</span>}
                  sub={<span className="block truncate">{result.display_name.split(',').slice(2).join(',').trim()}</span>}
                  onClick={() => selectCity(result)}
                />
              ))}
            </div>
          )}
          <Row
            icon={Map}
            label={t.openOnMap}
            onClick={handleOpenOnMap}
            trailing={<ExternalLink size={16} className="text-sage/60 shrink-0" />}
          />
          {settings.locationMode === 'auto' && (
            <Row icon={Navigation} label={t.locateMeNow} onClick={() => refreshPrayerTimes()} />
          )}
          <SwitchRow
            icon={Zap}
            label={t.smartUpdates}
            sub={t.smartUpdatesDesc}
            on={settings.smartUpdates}
            onToggle={() => updateSetting('smartUpdates', !settings.smartUpdates)}
          />
        </Section>

        {/* Prayer times */}
        <Section title={s.prayerTimes}>
          <Row
            icon={Calculator}
            label={t.calculationMethod}
            value={method?.name}
            chevron
            onClick={() => setPage('method')}
          />
          <Row
            icon={Clock}
            label={CLOCK_T[lang]?.title || CLOCK_T.en.title}
            sub={settings.use24h ? '05:23 · 17:37' : '5:23 AM · 5:37 PM'}
            trailing={
              <Segmented
                id="clock"
                className="w-[116px] shrink-0"
                value={settings.use24h}
                onChange={v => updateSetting('use24h', v)}
                options={[
                  { value: false, label: '12h' },
                  { value: true, label: '24h' },
                ]}
              />
            }
          />
          <Row
            icon={SlidersHorizontal}
            label={t.timeAdjust}
            value={adjustedCount === 0 ? s.noAdjust : s.adjusted(adjustedCount)}
            chevron
            onClick={() => setPage('offsets')}
          />
        </Section>

        {/* Notifications */}
        <Section title={s.notifications}>
          {notificationPermission !== 'granted' ? (
            <Row
              icon={ShieldAlert}
              danger
              label={s.permTitle}
              sub={s.permDesc}
              onClick={requestNotificationPermission}
              trailing={
                <span className="px-3.5 h-8 rounded-full bg-accent text-white text-[13px] font-semibold flex items-center shrink-0">
                  {s.enable}
                </span>
              }
            />
          ) : (
            <Row icon={ShieldCheck} label={t.notifEnabled} />
          )}
          <SelectRow
            icon={BellRing}
            label={s.preAlert}
            sub={s.preAlertDesc}
            value={settings.preAlertMinutes ?? 0}
            onChange={v => updateSetting('preAlertMinutes', parseInt(v))}
            options={[
              { value: 0, label: s.off },
              ...[5, 10, 15, 20, 30].map(m => ({ value: m, label: `${m} ${s.min}` })),
            ]}
          />
          <SwitchRow
            icon={Landmark}
            label={s.jumuah}
            sub={s.jumuahDesc}
            on={settings.jumuahReminder ?? true}
            onToggle={() => updateSetting('jumuahReminder', !(settings.jumuahReminder ?? true))}
          />
          <SwitchRow
            icon={CalendarDays}
            label={s.islamicDates}
            sub={s.islamicDatesDesc}
            on={settings.islamicDateAlerts ?? true}
            onToggle={() => updateSetting('islamicDateAlerts', !(settings.islamicDateAlerts ?? true))}
          />
          <SwitchRow
            icon={UtensilsCrossed}
            label={t.fastingRemindersOpt}
            sub={t.fastingRemindersDesc}
            on={settings.fastingReminders}
            onToggle={() => updateSetting('fastingReminders', !settings.fastingReminders)}
          />
          <SwitchRow
            icon={BellOff}
            label={s.silent}
            sub={s.silentDesc}
            on={settings.silentHoursEnabled ?? false}
            onToggle={() => updateSetting('silentHoursEnabled', !(settings.silentHoursEnabled ?? false))}
          />
          {(settings.silentHoursEnabled ?? false) && (
            <>
              <SelectRow
                inset
                label={s.from}
                value={settings.silentHoursStart ?? 23}
                onChange={v => updateSetting('silentHoursStart', parseInt(v))}
                options={hourOptions}
              />
              <SelectRow
                inset
                label={s.until}
                value={settings.silentHoursEnd ?? 5}
                onChange={v => updateSetting('silentHoursEnd', parseInt(v))}
                options={hourOptions}
              />
            </>
          )}
        </Section>

        {/* Per-prayer reminders */}
        <Section title={t.remindersToggle}>
          {PRAYER_KEYS.map(prayer => {
            const on = !!settings[prayer];
            return (
              <SwitchRow
                key={prayer}
                icon={PRAYER_ICONS[prayer]}
                label={prayerName(prayer)}
                on={on}
                onToggle={() => updateSetting(prayer, !on)}
              />
            );
          })}
        </Section>

        {/* Adhan sounds */}
        <Section title={s.sounds}>
          <SelectRow
            icon={Volume2}
            label={t.fajrSound}
            value={settings.soundFajr}
            onChange={v => updateSetting('soundFajr', v)}
            options={fajrSoundOptions}
            trailing={previewButton('fajr', settings.soundFajr)}
          />
          <SelectRow
            icon={Music}
            label={t.generalSound}
            value={settings.soundGeneral}
            onChange={v => updateSetting('soundGeneral', v)}
            options={generalSoundOptions}
            trailing={previewButton('general', settings.soundGeneral)}
          />
        </Section>

        {/* Adhkar reminders */}
        <Section title={s.adhkar}>
          <SwitchRow
            icon={Sunrise}
            label={s.morning}
            sub={s.afterFajr(settings.adhkarMorningOffset ?? 30)}
            on={settings.adhkarMorningReminder}
            onToggle={() => updateSetting('adhkarMorningReminder', !settings.adhkarMorningReminder)}
          />
          <SwitchRow
            icon={Sunset}
            label={s.evening}
            sub={s.afterAsr(settings.adhkarEveningOffset ?? 30)}
            on={settings.adhkarEveningReminder}
            onToggle={() => updateSetting('adhkarEveningReminder', !settings.adhkarEveningReminder)}
          />
        </Section>

        {/* Home screen */}
        <Section title={s.home}>
          <SwitchRow
            icon={ListChecks}
            label={s.tracker}
            sub={s.trackerDesc}
            on={settings.showPrayerTracker}
            onToggle={() => updateSetting('showPrayerTracker', !settings.showPrayerTracker)}
          />
          <SwitchRow
            icon={ListOrdered}
            label={t.showRakatsOpt}
            sub={t.rakatsDesc}
            on={settings.showRakats}
            onToggle={() => updateSetting('showRakats', !settings.showRakats)}
          />
          <SwitchRow
            icon={Sun}
            label={t.showSunriseOpt}
            sub={t.sunriseDesc}
            on={settings.showSunrise}
            onToggle={() => updateSetting('showSunrise', !settings.showSunrise)}
          />
          <Row icon={BookOpen} label={s.learn} sub={s.learnDesc} chevron onClick={() => setShowLearn(true)} />
          <SwitchRow
            icon={Eye}
            label={s.learnOnHome}
            on={settings.showLearnOnHome}
            onToggle={() => updateSetting('showLearnOnHome', !settings.showLearnOnHome)}
          />
        </Section>

        {/* Appearance */}
        <Section title={t.appearance}>
          <div className="srow p-4">
            <p className="text-[15px] text-fg">{t.wallpaper}</p>
            <p className="text-[13px] text-sage mt-0.5 mb-3">{s.wallpaperDesc}</p>
            <div role="radiogroup" aria-label={t.wallpaper} className="grid grid-cols-3 gap-3">
              {wallpapers.map(wp => {
                const selected = settings.wallpaper === wp.id;
                const sw = WALLPAPER_SWATCH[wp.id];
                return (
                  <motion.button
                    key={wp.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => updateSetting('wallpaper', wp.id)}
                    className="flex flex-col items-stretch gap-1.5 text-center min-w-0"
                  >
                    <span
                      className={`relative block aspect-[4/3] rounded-2xl overflow-hidden ring-offset-2 ring-offset-surface transition-shadow ${
                        selected ? 'ring-2 ring-gold' : 'ring-1 ring-line'
                      } ${sw?.bg ?? ''}`}
                    >
                      {sw?.img && <img src={sw.img} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover" />}
                      {selected && (
                        <span className="absolute top-1.5 end-1.5 w-6 h-6 rounded-full bg-accent text-white flex items-center justify-center shadow-md">
                          <Check size={14} strokeWidth={3} />
                        </span>
                      )}
                    </span>
                    <span className={`text-[12px] leading-tight truncate ${selected ? 'text-gold font-semibold' : 'text-sage'}`}>
                      {wp.label}
                    </span>
                  </motion.button>
                );
              })}
            </div>
          </div>
          <SwitchRow
            icon={CalendarClock}
            label={s.autoWp}
            sub={s.autoWpDesc}
            on={settings.autoWallpaper}
            onToggle={() => updateSetting('autoWallpaper', !settings.autoWallpaper)}
          />
          <div className="srow ps-4">
            <div className={`py-4 pe-4 ${DIVIDER}`}>
              <p className="text-[15px] text-fg mb-3">{t.appLogo}</p>
              <div role="radiogroup" aria-label={t.appLogo} className="grid grid-cols-2 gap-3">
                {logos.map(logo => {
                  const selected = settings.appLogo === logo.id;
                  return (
                    <motion.button
                      key={logo.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      whileTap={{ scale: 0.96 }}
                      onClick={() => updateSetting('appLogo', logo.id)}
                      className={`flex items-center gap-3 p-2.5 rounded-2xl text-start transition-colors ${
                        selected ? 'bg-gold/10 ring-2 ring-gold' : 'bg-fg/[0.04] ring-1 ring-line'
                      }`}
                    >
                      <img src={logo.src} alt="" className="w-11 h-11 rounded-xl object-cover shrink-0" />
                      <span className={`text-[13px] leading-tight min-w-0 ${selected ? 'text-gold font-semibold' : 'text-fg'}`}>
                        {logo.label}
                      </span>
                    </motion.button>
                  );
                })}
              </div>
              <p className="text-[12px] text-sage leading-relaxed mt-3">{s.logoNote}</p>
            </div>
          </div>
        </Section>

        {/* Quran */}
        <Section title={s.quran}>
          <Row icon={Headphones} label={t.reciterTitle} value={reciter?.name} chevron onClick={() => setPage('reciter')} />
        </Section>

        {/* Tasbih */}
        <Section title={s.tasbih}>
          <SwitchRow
            icon={Volume2}
            label={t.tasbihSoundsOpt}
            on={settings.tasbihSounds}
            onToggle={() => updateSetting('tasbihSounds', !settings.tasbihSounds)}
          />
          <SwitchRow
            icon={Vibrate}
            label={t.tasbihHapticsOpt}
            on={settings.tasbihHaptics}
            onToggle={() => updateSetting('tasbihHaptics', !settings.tasbihHaptics)}
          />
          {settings.tasbihHaptics && (
            <SelectRow
              icon={Activity}
              label={t.tasbihHapticStrengthOpt}
              value={settings.tasbihHapticStrength}
              onChange={v => updateSetting('tasbihHapticStrength', v as ReminderSettings['tasbihHapticStrength'])}
              options={[
                { value: 'light', label: t.strengthLight },
                { value: 'medium', label: t.strengthMedium },
                { value: 'heavy', label: t.strengthHeavy },
              ]}
            />
          )}
        </Section>

        <BackupSection lang={lang} />

        {/* Reset */}
        <Section>
          {!confirmReset ? (
            <Row icon={RotateCcw} danger label={t.reset} onClick={() => setConfirmReset(true)} />
          ) : (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className="p-4"
              role="alertdialog"
              aria-label={s.resetQ}
            >
              <p className="text-[15px] text-fg mb-3">{s.resetQ}</p>
              <div className="grid grid-cols-2 gap-2">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => setConfirmReset(false)}
                  className="h-11 rounded-xl bg-fg/[0.06] text-fg text-[15px] font-semibold"
                >
                  {s.cancel}
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={handleReset}
                  className="h-11 rounded-xl bg-red-500/10 text-red-600 text-[15px] font-semibold"
                >
                  {t.reset}
                </motion.button>
              </div>
            </motion.div>
          )}
        </Section>
      </motion.div>

      {/* Drill-in pages */}
      <AnimatePresence>
        {page === 'language' && (
          <SubPage key="language" title={s.language} onBack={() => setPage(null)}>
            <Section>
              <div role="radiogroup" aria-label={s.language}>
                {LANGUAGES.map(l => (
                  <CheckRow
                    key={l.code}
                    label={l.label}
                    selected={settings.language === l.code}
                    onClick={() => updateSetting('language', l.code)}
                  />
                ))}
              </div>
            </Section>
          </SubPage>
        )}

        {page === 'method' && (
          <SubPage key="method" title={t.calculationMethod} onBack={() => setPage(null)}>
            <Section footer={t.determiningTimes}>
              <div role="radiogroup" aria-label={t.calculationMethod}>
                {SUNNI_METHODS.map(m => (
                  <CheckRow
                    key={m.id}
                    label={m.name}
                    sub={m.region}
                    selected={settings.calculationMethod === m.id}
                    onClick={() => updateSetting('calculationMethod', m.id)}
                  />
                ))}
              </div>
            </Section>
          </SubPage>
        )}

        {page === 'reciter' && (
          <SubPage key="reciter" title={t.reciterTitle} onBack={() => setPage(null)}>
            <Section>
              <div role="radiogroup" aria-label={t.reciterTitle}>
                {RECITERS.map(r => (
                  <CheckRow
                    key={r.id}
                    label={r.name}
                    sub={r.ar}
                    selected={settings.reciter === r.id}
                    onClick={() => updateSetting('reciter', r.id)}
                  />
                ))}
              </div>
            </Section>
          </SubPage>
        )}

        {page === 'offsets' && (
          <SubPage key="offsets" title={t.timeAdjust} onBack={() => setPage(null)}>
            <p className="px-4 mb-3 text-[13px] leading-relaxed text-sage">{t.adjustDesc}</p>
            <Section>
              {PRAYER_KEYS.map(prayer => {
                const currentOffset = settings.offsets[prayer] || 0;
                return (
                  <SelectRow
                    key={prayer}
                    icon={PRAYER_ICONS[prayer]}
                    label={prayerName(prayer)}
                    value={currentOffset}
                    onChange={v => updateSetting('offsets', { ...settings.offsets, [prayer]: parseInt(v) })}
                    options={Array.from({ length: 25 }, (_, i) => (i - 12) * 5).map(val => ({
                      value: val,
                      label: val === 0 ? t.exactTime : `${val > 0 ? '+' : ''}${val} ${t.minutes}`,
                    }))}
                  />
                );
              })}
            </Section>
          </SubPage>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showLearn && <LearnPrayerScreen onClose={() => setShowLearn(false)} />}
      </AnimatePresence>
    </div>
  );
}
