import { localizedPath, type Locale } from '../i18n/ui';

/** URL of a case study. */
export function projectHref(locale: Locale, slug: string): string {
  return localizedPath(locale, `/work/${slug}/`);
}

/** URL of an evidence reference "<project-slug>#<anchor>" (checked in content checks). */
export function evidenceHref(locale: Locale, ref: string): string {
  const [slug = '', anchor = ''] = ref.split('#');
  return `${projectHref(locale, slug)}#${anchor}`;
}

/** A LeAI link target: one for both languages or one per language (schema: leai). */
export type LeaiLinkTarget = string | Record<Locale, string>;
/** The target of a LeAI link in one language. */
export function leaiTargetIn(locale: Locale, target: LeaiLinkTarget): string {
  return typeof target === 'string' ? target : target[locale];
}
/** URL of a LeAI link target (schema: leaiTarget). */
export function leaiHref(locale: Locale, localized: LeaiLinkTarget, email: string): string {
  const target = leaiTargetIn(locale, localized);
  // Public pages of the DB UX Design System (schema allows only those external hosts).
  if (target.startsWith('https://')) return target;
  if (target === 'cv') return localizedPath(locale, '/cv/');
  if (target === 'contact') return `mailto:${email}`;
  if (target.startsWith('home#')) return `${localizedPath(locale, '/')}${target.slice(4)}`;
  if (target.startsWith('work:')) return evidenceHref(locale, target.slice(5));
  throw new Error(`Unknown LeAI target "${target}"`);
}

/**
 * Fallback links of the suggestions without JavaScript (Requirement 13.5). With
 * JavaScript the suggestions start the chat instead (Requirement 13.3).
 */
export function suggestionTargets(locale: Locale, focusSlug: string) {
  return {
    focus: projectHref(locale, focusSlug),
    designLead: evidenceHref(locale, `${focusSlug}#summary`),
    skills: `${localizedPath(locale, '/')}#skills`,
    // "Über mich" names the roles Lea is open to (the job match is not built yet).
    role: `${localizedPath(locale, '/')}#about`,
    ai: projectHref(locale, 'working-with-ai'),
    // Task 8 generates /[lang]/cv.pdf; until then the suggestion leads to the CV page.
    cv: localizedPath(locale, '/cv/'),
  };
}
