import { LANGUAGE_TRANSLATION_EDITIONS, type Language } from '../../shared/translations';
export interface SurahMeta {
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  numberOfAyahs: number;
  revelationType: string;
}

export interface Ayah {
  number: number;
  audio?: string;
  audioSecondary?: string[];
  text: string;
  numberInSurah: number;
  juz: number;
  manzil: number;
  page: number;
  ruku: number;
  hizbQuarter: number;
  sajda: boolean | object;
}

export interface SurahData {
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  revelationType: string;
  numberOfAyahs: number;
  ayahs: Ayah[];
  edition: {
    identifier: string;
    language: string;
    name: string;
    englishName: string;
    format: string;
    type: string;
  };
}

export const fetchAllSurahs = async (): Promise<SurahMeta[]> => {
  try {
    const res = await fetch('https://api.alquran.cloud/v1/surah');
    const json = await res.json();
    return json.data;
  } catch (error) {
    console.error('Error fetching surahs:', error);
    throw error;
  }
};

// Spanish translations write the divine name as "Dios" or "Alá"; Spanish-speaking
// Muslims write "Allah". Only the capitalised proper noun is replaced, so
// "dioses" or "un dios" are left alone.
export function withAllah(text: string, edition: string): string {
  return edition.startsWith('es.') ? text.replace(/(?<!\p{L})(?:Dios|Alá)(?!\p{L})/gu, 'Allah') : text;
}

export interface TextMatch { surah: number; ayah: number; text: string }

const MAX_TEXT_MATCHES = 50;

// Searches the reader's translation (Arabic readers search the Arabic text).
// The Spanish edition says "Dios", so a search for "Allah" is sent as "Dios"
// and the results are shown with "Allah" like the reader.
export async function searchQuranText(query: string, lang: string): Promise<{ count: number; matches: TextMatch[] }> {
  const edition = lang === 'ar' ? 'quran-simple-clean' : LANGUAGE_TRANSLATION_EDITIONS[lang as Language] || 'en.sahih';
  const term = edition.startsWith('es.') ? query.replace(/(?<!\p{L})all[aá]h(?!\p{L})/giu, 'Dios') : query;
  const res = await fetch(`https://api.alquran.cloud/v1/search/${encodeURIComponent(term)}/all/${edition}`);
  if (!res.ok) return { count: 0, matches: [] };
  const json = await res.json();
  const matches: { surah: { number: number }; numberInSurah: number; text: string }[] = json.data?.matches || [];
  return {
    count: json.data?.count || 0,
    matches: matches.slice(0, MAX_TEXT_MATCHES).map(m => ({ surah: m.surah.number, ayah: m.numberInSurah, text: withAllah(m.text, edition) })),
  };
}

// Per-ayah recitations from everyayah.com, which serves CORS headers so the
// files can be fetched into the offline cache (cdn.islamic.network does not).
const EVERYAYAH_FOLDERS: Record<string, string> = {
  'ar.alafasy': 'Alafasy_128kbps',
  'ar.husary': 'Husary_128kbps',
  'ar.abdurrahmaansudais': 'Abdurrahmaan_As-Sudais_192kbps',
  'ar.mahermuaiqly': 'MaherAlMuaiqly128kbps',
  'ar.ahmedajamy': 'Ahmed_ibn_Ali_al-Ajamy_128kbps_ketaballah.net',
  'ar.shaatree': 'Abu_Bakr_Ash-Shaatree_128kbps',
  'ar.saadghamidi': 'Ghamadi_40kbps',
  'ar.yasseraddussari': 'Yasser_Ad-Dussary_128kbps',
};

export function ayahAudioUrl(reciter: string, surah: number, ayah: number): string {
  const folder = EVERYAYAH_FOLDERS[reciter] || EVERYAYAH_FOLDERS['ar.alafasy'];
  return `https://everyayah.com/data/${folder}/${String(surah).padStart(3, '0')}${String(ayah).padStart(3, '0')}.mp3`;
}

// Adds an audio edition built from the Arabic text, one file per ayah.
function withAudio(data: SurahData[], reciter: string): SurahData[] {
  const arabic = data.find(d => d.edition.identifier === 'quran-uthmani');
  if (!arabic) return data;
  const audio: SurahData = {
    ...arabic,
    edition: { ...arabic.edition, identifier: reciter, format: 'audio', type: 'versebyverse', language: 'ar' },
    ayahs: arabic.ayahs.map(a => ({ ...a, audio: ayahAudioUrl(reciter, arabic.number, a.numberInSurah) })),
  };
  return [...data, audio];
}

async function fetchEditions(surahNumber: number, translationEdition: string): Promise<SurahData[]> {
  const res = await fetch(`https://api.alquran.cloud/v1/surah/${surahNumber}/editions/quran-uthmani,${translationEdition},en.transliteration`);
  if (!res.ok) throw new Error(`API response status ${res.status}`);
  const json = await res.json();
  if (!json.data || json.data.length < 3) throw new Error('Incomplete API data received');
  return (json.data as SurahData[]).map(ed =>
    ed.edition.identifier === translationEdition
      ? { ...ed, ayahs: ed.ayahs.map(a => ({ ...a, text: withAllah(a.text, translationEdition) })) }
      : ed,
  );
}

// Arabic, translation, transliteration and the reciter's audio for one surah.
// Falls back to the English translation if the chosen one fails to load.
export const fetchSurahEditions = async (
  surahNumber: number,
  translationEdition: string = 'en.sahih',
  reciter: string = 'ar.alafasy'
): Promise<SurahData[]> => {
  try {
    return withAudio(await fetchEditions(surahNumber, translationEdition), reciter);
  } catch (error) {
    if (translationEdition === 'en.sahih') throw error;
    console.warn('Translation edition failed to load, falling back to English:', error);
    return withAudio(await fetchEditions(surahNumber, 'en.sahih'), reciter);
  }
};
