const hijriFormatter = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', {
  day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC',
});

export type HijriDate = { day: number; month: number; year: number };

/** Gregorian → Hijri (Umm al-Qura), using the browser's Islamic calendar. */
export function g2h(gYear: number, gMonth: number, gDay: number): HijriDate {
  const parts = hijriFormatter.formatToParts(new Date(Date.UTC(gYear, gMonth - 1, gDay, 12)));
  const get = (type: string) => parseInt(parts.find(p => p.type === type)?.value || '0', 10);
  return { day: get('day'), month: get('month'), year: get('year') };
}

export const hijriOf = (d: Date) => g2h(d.getFullYear(), d.getMonth() + 1, d.getDate());

export type FastKind = 'ramadan' | 'forbidden' | 'arafah' | 'tasua' | 'ashura' | 'white' | 'monday' | 'thursday' | 'shawwal';

/** What a day is for fasting, from its Hijri date and weekday (0 = Sunday). */
export function fastKind(day: number, month: number, weekday: number): FastKind | null {
  if (month === 9) return 'ramadan';
  // Eid al-Fitr, Eid al-Adha and the days of Tashreeq.
  if ((month === 10 && day === 1) || (month === 12 && day >= 10 && day <= 13)) return 'forbidden';
  if (month === 12 && day === 9) return 'arafah';
  if (month === 1 && day === 9) return 'tasua';
  if (month === 1 && day === 10) return 'ashura';
  if (day >= 13 && day <= 15) return 'white';
  if (weekday === 1) return 'monday';
  if (weekday === 4) return 'thursday';
  if (month === 10) return 'shawwal';
  return null;
}

/** Arafah, Tasu'a, Ashura and the White Days: the fasts tied to a date rather than a weekday. */
export const isDatedSunnah = (k: FastKind | null) => k === 'arafah' || k === 'tasua' || k === 'ashura' || k === 'white';

export const FAST_LABEL: Record<string, Record<FastKind, string>> = {
  es: { ramadan: 'Ramadán', forbidden: 'Día de Eid: no se ayuna', arafah: 'Día de Arafah', tasua: "Tasu'a", ashura: 'Ashura', white: 'Días Blancos', monday: 'Lunes', thursday: 'Jueves', shawwal: 'Seis días de Shawwal' },
  en: { ramadan: 'Ramadan', forbidden: 'Eid: no fasting', arafah: 'Day of Arafah', tasua: "Tasu'a", ashura: 'Ashura', white: 'White Days', monday: 'Monday', thursday: 'Thursday', shawwal: 'Six days of Shawwal' },
  ar: { ramadan: 'رمضان', forbidden: 'يوم عيد: لا صيام', arafah: 'يوم عرفة', tasua: 'تاسوعاء', ashura: 'عاشوراء', white: 'الأيام البيض', monday: 'الاثنين', thursday: 'الخميس', shawwal: 'ست من شوال' },
  fr: { ramadan: 'Ramadan', forbidden: "Jour d'Aïd : pas de jeûne", arafah: "Jour d'Arafat", tasua: "Tasu'a", ashura: 'Achoura', white: 'Jours blancs', monday: 'Lundi', thursday: 'Jeudi', shawwal: 'Six jours de Chawwal' },
  de: { ramadan: 'Ramadan', forbidden: 'Eid: kein Fasten', arafah: 'Tag von Arafat', tasua: "Tasu'a", ashura: 'Aschura', white: 'Weiße Tage', monday: 'Montag', thursday: 'Donnerstag', shawwal: 'Sechs Tage im Schawwal' },
  tr: { ramadan: 'Ramazan', forbidden: 'Bayram: oruç tutulmaz', arafah: 'Arefe günü', tasua: 'Tasua', ashura: 'Aşure', white: 'Eyyam-ı Biyd', monday: 'Pazartesi', thursday: 'Perşembe', shawwal: 'Şevval orucu (6 gün)' },
  pt: { ramadan: 'Ramadã', forbidden: 'Dia de Eid: não se jejua', arafah: 'Dia de Arafah', tasua: "Tasu'a", ashura: 'Ashura', white: 'Dias Brancos', monday: 'Segunda-feira', thursday: 'Quinta-feira', shawwal: 'Seis dias de Shawwal' },
};
