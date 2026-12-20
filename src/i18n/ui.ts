export const locales = ['de', 'en'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'en';

export function isLocale(value: string | undefined): value is Locale {
  return value === 'de' || value === 'en';
}

const de = {
  'site.name': 'Lea Perchermeier',
  'site.role': 'Design Engineer · Design Systems',
  'site.description':
    'Lea Perchermeier, Design Engineer für Design Systems: Figma-Libraries, Code und KI-Workflows, die Teams schneller machen.',
  'skip.toContent': 'Zum Inhalt springen',
  'nav.label': 'Hauptnavigation',
  'nav.work': 'Projekte',
  'nav.skills': 'Skills',
  'nav.about': 'Über mich',
  'nav.cv': 'CV',
  'nav.contact': 'Kontakt',
  'lang.switch': 'English',
  'lang.switchLabel': 'Switch to English',
  'theme.label': 'Farbschema',
  'theme.system': 'System',
  'theme.light': 'Hell',
  'theme.dark': 'Dunkel',
  'footer.imprint': 'Impressum',
  'footer.privacy': 'Datenschutz',
  'page.home': 'Startseite',
  'page.ask': 'Frag LeAI',
  'page.cv': 'Lebenslauf',
  'page.imprint': 'Impressum',
  'page.privacy': 'Datenschutz',
  'page.print': 'Portfolio (Druckfassung)',
  'page.printCv': 'Lebenslauf (Druckfassung)',
  'placeholder.note': 'Platzhalter: Inhalte folgen.',
  'notFound.title': 'Seite nicht gefunden',
  'notFound.back': 'Zur Startseite',
} as const;

type Dictionary = Record<keyof typeof de, string>;

const en: Dictionary = {
  'site.name': 'Lea Perchermeier',
  'site.role': 'Design Engineer · Design Systems',
  'site.description':
    'Lea Perchermeier, Design Engineer for design systems: Figma libraries, code and AI workflows that make teams faster.',
  'skip.toContent': 'Skip to content',
  'nav.label': 'Main navigation',
  'nav.work': 'Work',
  'nav.skills': 'Skills',
  'nav.about': 'About',
  'nav.cv': 'CV',
  'nav.contact': 'Contact',
  'lang.switch': 'Deutsch',
  'lang.switchLabel': 'Auf Deutsch wechseln',
  'theme.label': 'Colour scheme',
  'theme.system': 'System',
  'theme.light': 'Light',
  'theme.dark': 'Dark',
  'footer.imprint': 'Imprint',
  'footer.privacy': 'Privacy',
  'page.home': 'Home',
  'page.ask': 'Ask LeAI',
  'page.cv': 'CV',
  'page.imprint': 'Imprint',
  'page.privacy': 'Privacy',
  'page.print': 'Portfolio (print version)',
  'page.printCv': 'CV (print version)',
  'placeholder.note': 'Placeholder: content follows.',
  'notFound.title': 'Page not found',
  'notFound.back': 'Back to home',
};

const dictionaries: Record<Locale, Dictionary> = { de, en };

export type UiKey = keyof Dictionary;

export function t(locale: Locale, key: UiKey): string {
  return dictionaries[locale][key];
}

/** Path of a page in a language. `path` has no language prefix, e.g. "/cv/" or "/". */
export function localizedPath(locale: Locale, path = '/'): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `/${locale}${clean}`;
}

/** The same route in the other language. Slugs are identical in both languages. */
export function otherLocale(locale: Locale): Locale {
  return locale === 'de' ? 'en' : 'de';
}
