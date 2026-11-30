import type { Dua } from '../../shared/types';
import type { Dhikr } from './adhkar';
import { DUA_I18N, ADHKAR_I18N, type ContentLang } from './contentI18n';

/** A dua with its title/translation in the app language (English when missing). */
export function localizeDua(dua: Dua, lang: string): Dua {
  const tr = DUA_I18N[dua.id]?.[lang as ContentLang];
  if (!tr) return dua;
  return { ...dua, title: tr.title, translation: tr.translation ?? dua.translation };
}

export function localizeDhikr(dhikr: Dhikr, lang: string): Dhikr {
  const tr = ADHKAR_I18N[dhikr.id]?.[lang as ContentLang];
  return tr ? { ...dhikr, translation: tr.translation } : dhikr;
}
