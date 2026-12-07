import { am, type I18nDict } from './am';
import { en } from './en';

export type AppLang = 'am' | 'en';
export type I18nKey = keyof I18nDict;

const DICTS: Record<AppLang, I18nDict> = { am, en };

export function getT(lang: AppLang) {
  const d = DICTS[lang] ?? am;
  return (key: I18nKey): string => d[key];
}
