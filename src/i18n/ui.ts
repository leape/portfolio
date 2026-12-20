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
  'leai.name': 'LeAI',
  'leai.formLabel': 'Frag LeAI',
  'leai.placeholder': 'Frag mich etwas über meine Arbeit',
  'leai.submit': 'Frage senden',
  'leai.note': 'LeAI ist meine digitale Persona. Die Antworten habe ich vorbereitet.',
  'leai.suggestionsLabel': 'Vorschläge',
  'leai.greeting': 'Hallo! Frag mich etwas über meine Arbeit oder wähle eine der Fragen unten.',
  'leai.close': 'Chat schließen',
  'leai.related': 'Passende Fragen',
  'leai.typingSuggestions': 'Meinst du',
  'leai.choices': 'Meinst du eine dieser Fragen?',
  'leai.typing': 'LeAI schreibt …',
  'leai.found': 'Dazu habe ich keine fertige Antwort, aber in meinem Portfolio steht etwas dazu:',
  'leai.you': 'Du',
  'ask.intro':
    'Bisher beantworte ich nur die vorgeschlagenen Fragen. Freie Fragen kommen bald dazu. Wähle eine Frage oder nutze die Navigation.',
  'ask.jobMatch.title': 'Passt du zu unserer Stelle?',
  'ask.jobMatch.text':
    'Den Abgleich mit einer Stellenanzeige baue ich gerade. Bis dahin findest du meine Skills mit Belegen auf der Startseite, oder du schreibst mir direkt.',
  'home.work': 'Projekte',
  'home.focus': 'Fokusprojekt',
  'home.earlier': 'Frühere Projekte',
  'home.earlierIntro': 'UX/UI-Projekte vor der DB, mit Blick auf ihren Design-System-Anteil.',
  'home.skillsMore': 'Alle Skills und Tools',
  'home.contactText': 'Schreib mir direkt.',
  'project.open': 'Case Study ansehen',
  'metric.unapproved': 'nicht freigegeben',
  'metric.estimate': 'geschätzt',
  'cv.photoAlt': 'Porträt von Lea Perchermeier',
  'cv.experience': 'Berufserfahrung',
  'cv.teaching': 'Lehre',
  'cv.education': 'Ausbildung',
  'cv.training': 'Weiterbildung',
  'cv.talks': 'Vorträge und Community',
  'cv.talk': 'Vortrag',
  'cv.event': 'Community-Event',
  'cv.with': 'mit',
  'cv.internal': 'DB-intern',
  'cv.skills': 'Skills und Tools',
  'cv.tools': 'Tools',
  'cv.toolCategory.design': 'Design',
  'cv.toolCategory.code': 'Code',
  'cv.toolCategory.ai-agents': 'KI und Agenten',
  'cv.toolCategory.collaboration': 'Zusammenarbeit',
  'cv.toolCategory.planning': 'Projektplanung',
  'cv.languages': 'Sprachen',
  'cv.clients': 'Kund*innen (Auswahl)',
  'cv.contact': 'Kontakt',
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
  'leai.name': 'LeAI',
  'leai.formLabel': 'Ask LeAI',
  'leai.placeholder': 'Ask me something about my work',
  'leai.submit': 'Send question',
  'leai.note': 'LeAI is my digital persona. I prepared its answers.',
  'leai.suggestionsLabel': 'Suggestions',
  'leai.greeting': 'Hi! Ask me something about my work or pick one of the questions below.',
  'leai.close': 'Close chat',
  'leai.related': 'Related questions',
  'leai.typingSuggestions': 'Did you mean',
  'leai.choices': 'Did you mean one of these questions?',
  'leai.typing': 'LeAI is typing …',
  'leai.found': 'I have no ready answer for that, but my portfolio covers it here:',
  'leai.you': 'You',
  'ask.intro':
    'So far I only answer the suggested questions. Free questions follow soon. Pick a question or use the navigation.',
  'ask.jobMatch.title': 'Do you fit our role?',
  'ask.jobMatch.text':
    'I am building the match with a job ad right now. Until then, my skills with evidence are on the home page, or write to me directly.',
  'home.work': 'Work',
  'home.focus': 'Focus project',
  'home.earlier': 'Earlier work',
  'home.earlierIntro': 'UX/UI projects before DB, with a view to their design system part.',
  'home.skillsMore': 'All skills and tools',
  'home.contactText': 'Write to me directly.',
  'project.open': 'View case study',
  'metric.unapproved': 'not approved',
  'metric.estimate': 'estimated',
  'cv.photoAlt': 'Portrait of Lea Perchermeier',
  'cv.experience': 'Experience',
  'cv.teaching': 'Teaching',
  'cv.education': 'Education',
  'cv.training': 'Further training',
  'cv.talks': 'Talks and community',
  'cv.talk': 'Talk',
  'cv.event': 'Community event',
  'cv.with': 'with',
  'cv.internal': 'DB internal',
  'cv.skills': 'Skills and tools',
  'cv.tools': 'Tools',
  'cv.toolCategory.design': 'Design',
  'cv.toolCategory.code': 'Code',
  'cv.toolCategory.ai-agents': 'AI and agents',
  'cv.toolCategory.collaboration': 'Collaboration',
  'cv.toolCategory.planning': 'Planning',
  'cv.languages': 'Languages',
  'cv.clients': 'Clients (selection)',
  'cv.contact': 'Contact',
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
