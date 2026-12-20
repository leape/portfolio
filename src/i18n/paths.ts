import { isLocale, locales, type Locale } from './ui';

/** getStaticPaths for pages under src/pages/[lang]/: one page per language. */
export function localeStaticPaths() {
  return locales.map((lang) => ({ params: { lang } }));
}

/** Reads the language from the route params; throws for unknown values. */
export function localeFromParams(params: Record<string, string | undefined>): Locale {
  const lang = params['lang'];
  if (!isLocale(lang)) throw new Error(`Unknown language: ${String(lang)}`);
  return lang;
}
