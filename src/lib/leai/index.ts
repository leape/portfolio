/**
 * Search index over all site content for LeAI (Input Lea 20.12.2026: the chat reacts to
 * everything on the site). Built at build time from the same content as the pages.
 */
import type { ContentBundle } from '../content/checks';
import { orgText, type I18n } from '../content/schema';
import { evidenceHref, projectHref } from '../links';
import { plain } from '../emphasis';
import { localizedPath, type Locale } from '../../i18n/ui';
import type { SearchDoc } from './match';

/** Drafts carry "[TODO …]" markers; they must not show up in answers. */
const clean = (text: string) => text.replace(/\[TODO[^\]]*\]\s*/gi, '').trim();

const SECTION: Record<Locale, { overview: string; changes: string; contribution: string }> = {
  de: {
    overview: 'Überblick',
    changes: 'Umsetzung',
    contribution: 'Impact & Learnings',
  },
  en: { overview: 'Overview', changes: 'Implementation', contribution: 'Impact & learnings' },
};

export function buildSearchIndex(content: ContentBundle, locale: Locale): SearchDoc[] {
  const l = (text: I18n | undefined) => (text ? clean(text[locale]) : '');
  const docs: SearchDoc[] = [];
  const section = SECTION[locale];

  for (const p of content.projects) {
    const name = l(p.facts.project);
    docs.push({
      id: `${p.slug}:overview`,
      title: `${name} · ${section.overview}`,
      text: [
        l(p.title),
        l(p.oneLiner),
        plain(l(p.summary.text)),
        l(p.facts.kind),
        l(p.facts.agency),
        l(p.facts.client),
        l(p.facts.role),
        l(p.facts.period),
        l(p.supports),
        l(p.problem.business),
        l(p.problem.user),
        ...p.takeaways.flatMap((k) => [l(k.thesis), l(k.impact)]),
      ].join(' '),
      href: projectHref(locale, p.slug),
    });
    p.changes.forEach((c, index) => {
      docs.push({
        id: `${p.slug}:change-${index + 1}`,
        title: l(c.what) || `${name} · ${section.changes}`,
        text: [l(c.what), l(c.decision), l(c.constraint), l(c.aiUse)].join(' '),
        href: evidenceHref(locale, `${p.slug}#change-${index + 1}`),
      });
    });
    docs.push({
      id: `${p.slug}:takeaways`,
      title: `${name} · ${section.contribution}`,
      text: p.takeaways.map((k) => `${l(k.thesis)} ${l(k.impact)}`).join(' '),
      href: evidenceHref(locale, `${p.slug}#takeaways`),
    });
  }

  for (const field of content.skills.fields) {
    for (const skill of field.skills) {
      docs.push({
        id: `skill:${skill.id}`,
        title: l(skill.label),
        text: [l(field.label), ...skill.synonyms[locale]].join(' '),
        href: evidenceHref(locale, skill.evidence[0] ?? ''),
      });
    }
  }
  for (const group of content.skills.tools) {
    for (const tool of group.items) {
      docs.push({
        id: `tool:${tool.id}`,
        title: tool.label,
        // Synonyms are search terms only: "After Effects" finds Adobe Creative Cloud.
        text: [group.category, ...(tool.synonyms?.[locale] ?? [])].join(' '),
        href: tool.evidence[0]
          ? evidenceHref(locale, tool.evidence[0])
          : `${localizedPath(locale, '/cv/')}#skills`,
      });
    }
  }

  for (const [index, entry] of content.cv.entries.entries()) {
    docs.push({
      id: `cv:${index}`,
      title: `${l(entry.title)}, ${orgText(entry.organisation, locale)}`,
      text: [
        l(entry.period),
        entry.kind,
        ...(entry.summary ? [l(entry.summary)] : []),
        ...entry.highlights.map(l),
      ].join(' '),
      href: localizedPath(locale, '/cv/'),
    });
  }

  for (const [index, item] of content.cv.training.entries()) {
    docs.push({
      id: `training:${index}`,
      title: `${item.title}, ${item.organiser}`,
      text: l(item.date),
      href: localizedPath(locale, '/cv/'),
    });
  }
  for (const [index, talk] of content.cv.talks.entries()) {
    docs.push({
      id: `talk:${index}`,
      title: l(talk.title),
      text: `${l(talk.event)} ${l(talk.date)} ${talk.with ?? ''}`,
      href: localizedPath(locale, '/cv/'),
    });
  }
  if (content.cv.clients.length > 0) {
    docs.push({
      id: 'clients',
      title: locale === 'de' ? 'Kund*innen' : 'Clients',
      text: content.cv.clients.join(' '),
      href: localizedPath(locale, '/cv/'),
    });
  }

  docs.push({
    id: 'about',
    title: locale === 'de' ? 'Über mich' : 'About me',
    text: [l(content.profile.about), content.profile.openTo ? l(content.profile.openTo) : '']
      .filter(Boolean)
      .join(' '),
    href: `${localizedPath(locale, '/')}#about`,
  });

  return docs.filter((d) => d.title && (d.text || d.title));
}
