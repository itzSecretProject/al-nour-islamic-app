// Shared helpers for prayer-time caching and display.

/** localStorage key for one month of Aladhan timings. */
export function monthCacheKey(lat: number, lng: number, year: number, month: number, method: number): string {
  return `monthly_prayers_${lat.toFixed(3)}_${lng.toFixed(3)}_${year}_${month}_m${method}`;
}

/**
 * Read a cached month. Prefers the exact location; otherwise any cached month
 * for the same year/month computed with the same method (never a different
 * method — that would shift every time).
 */
export function readMonthCache(lat: number | null, lng: number | null, year: number, month: number, method: number): any[] {
  const keys = Object.keys(localStorage);
  const exact = lat != null && lng != null ? monthCacheKey(lat, lng, year, month, method) : null;
  const key =
    (exact && keys.includes(exact) ? exact : null) ||
    keys.find(k => k.startsWith('monthly_prayers_') && k.endsWith(`_${year}_${month}_m${method}`));
  if (!key) return [];
  try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch { return []; }
}

/** Strip Aladhan's " (CET)" suffix. */
export function cleanTime(t: string): string {
  return (t || '').replace(/ \(.*?\)/, '').trim();
}

export function toMinutes(hhmm: string): number {
  const [h, m] = cleanTime(hhmm).split(':').map(Number);
  return h * 60 + m;
}

/** Whether the device locale prefers a 24-hour clock. */
export function deviceUses24h(): boolean {
  try {
    const hc = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hourCycle;
    return hc === 'h23' || hc === 'h24';
  } catch {
    return true;
  }
}

/** Format "HH:MM" for display as 24h ("05:23") or 12h ("5:23" + "AM"). */
export function formatPrayerTime(hhmm: string, use24h: boolean): { time: string; suffix: string } {
  const clean = cleanTime(hhmm);
  if (use24h) return { time: clean, suffix: '' };
  const [h, m] = clean.split(':').map(Number);
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return { time: `${h12}:${String(m).padStart(2, '0')}`, suffix: h < 12 ? 'AM' : 'PM' };
}

/** Sunni calculation methods supported by api.aladhan.com. */
export const SUNNI_METHODS: { id: number; name: string; region: string }[] = [
  { id: 18, name: 'Tunisia', region: 'Ministry of Religious Affairs' },
  { id: 3, name: 'Muslim World League', region: 'Europe · Far East · Americas' },
  { id: 4, name: 'Umm al-Qura, Makkah', region: 'Arabian Peninsula' },
  { id: 5, name: 'Egyptian General Authority', region: 'Africa · Syria · Lebanon' },
  { id: 2, name: 'ISNA', region: 'North America' },
  { id: 15, name: 'Moonsighting Committee', region: 'Worldwide' },
  { id: 1, name: 'Univ. of Islamic Sciences, Karachi', region: 'Pakistan · India · Bangladesh' },
  { id: 13, name: 'Diyanet', region: 'Turkey' },
  { id: 12, name: 'UOIF', region: 'France' },
  { id: 21, name: 'Morocco', region: 'Ministry of Habous' },
  { id: 19, name: 'Algeria', region: 'Ministry of Religious Affairs' },
  { id: 8, name: 'Gulf Region', region: 'Gulf states' },
  { id: 16, name: 'Dubai', region: 'UAE' },
  { id: 9, name: 'Kuwait', region: 'Kuwait' },
  { id: 10, name: 'Qatar', region: 'Qatar' },
  { id: 23, name: 'Jordan', region: 'Ministry of Awqaf' },
  { id: 11, name: 'MUIS', region: 'Singapore' },
  { id: 17, name: 'JAKIM', region: 'Malaysia' },
  { id: 20, name: 'KEMENAG', region: 'Indonesia' },
  { id: 14, name: 'Spiritual Admin. of Muslims', region: 'Russia' },
  { id: 22, name: 'Comunidade Islâmica de Lisboa', region: 'Portugal' },
];

const HIJRI_MONTHS: Record<string, string[]> = {
  en: ['Muharram', 'Safar', "Rabi' al-Awwal", "Rabi' al-Thani", 'Jumada al-Ula', 'Jumada al-Akhirah', 'Rajab', "Sha'ban", 'Ramadan', 'Shawwal', "Dhu al-Qa'dah", 'Dhu al-Hijjah'],
  es: ['Muharram', 'Safar', 'Rabi al-Awwal', 'Rabi al-Zani', 'Yumada al-Ula', 'Yumada al-Ajira', 'Rayab', 'Shaabán', 'Ramadán', 'Shawwal', 'Dhul-Qada', 'Dhul-Hiyya'],
  fr: ['Mouharram', 'Safar', 'Rabi al-Awwal', 'Rabi al-Thani', 'Joumada al-Oula', 'Joumada al-Akhira', 'Rajab', 'Chaabane', 'Ramadan', 'Chawwal', 'Dhou al-Qi’da', 'Dhou al-Hijja'],
  de: ['Muharram', 'Safar', 'Rabi al-Awwal', 'Rabi al-Thani', 'Dschumada al-Ula', 'Dschumada al-Achira', 'Radschab', 'Schaban', 'Ramadan', 'Schawwal', 'Dhu l-Qaʿda', 'Dhu l-Hiddscha'],
  tr: ['Muharrem', 'Safer', 'Rebiülevvel', 'Rebiülahir', 'Cemaziyelevvel', 'Cemaziyelahir', 'Recep', 'Şaban', 'Ramazan', 'Şevval', 'Zilkade', 'Zilhicce'],
  pt: ['Muharram', 'Safar', 'Rabi al-Awwal', 'Rabi al-Thani', 'Jumada al-Ula', 'Jumada al-Akhirah', 'Rajab', 'Shaaban', 'Ramadã', 'Shawwal', 'Dhul-Qada', 'Dhul-Hijja'],
  ar: ['مُحَرَّم', 'صَفَر', 'رَبِيعٌ الأَوَّل', 'رَبِيعٌ الثَّانِي', 'جُمَادَى الأُولَى', 'جُمَادَى الآخِرَة', 'رَجَب', 'شَعْبَان', 'رَمَضَان', 'شَوَّال', 'ذُو القَعْدَة', 'ذُو الحِجَّة'],
};

/** Hijri month name (1–12) in the app language, falling back to English. */
export function hijriMonthName(month: number, lang: string): string {
  return (HIJRI_MONTHS[lang] || HIJRI_MONTHS.en)[month - 1] ?? '';
}
