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

/** URL of a LeAI link target (schema: leaiTarget). */
export function leaiHref(locale: Locale, target: string, email: string): string {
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
    skills: `${localizedPath(locale, '/')}#skills`,
    jobMatch: `${localizedPath(locale, '/ask/')}#job-match`,
    // Task 8 generates /[lang]/cv.pdf; until then the suggestion leads to the CV page.
    cv: localizedPath(locale, '/cv/'),
  };
}
