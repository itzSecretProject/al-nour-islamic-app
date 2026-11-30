export type NameI18nLang = 'es' | 'fr' | 'de' | 'tr' | 'pt';

export interface NameI18n {
  translated: string;
  meaning: string;
  details?: string; // Spanish only
}
