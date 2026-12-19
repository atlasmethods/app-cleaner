// Translation catalogs by language code.
import en from './en.json';

export const CATALOGS: Record<string, Record<string, string>> = { en };

export const LANGUAGES: { code: string; label: string }[] = [{ code: 'en', label: 'English' }];

export type MessageKey = keyof typeof en;

let current = 'en';

export function setLanguage(code: string): void {
  current = code in CATALOGS ? code : 'en';
}

export function getLanguage(): string {
  return current;
}

export function t(key: MessageKey | (string & {})): string {
  return CATALOGS[current]?.[key] ?? CATALOGS.en?.[key] ?? key;
}
