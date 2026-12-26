/**
 * Derived CV data for the web CV (CvContent.astro) and the print CV (print-cv.astro). Both
 * read the same content, so periods, titles and texts cannot drift (CV questions, brief
 * critique 4, Lea 23.12.2026). Pure TS, no Astro imports, so the unit tests can use it.
 */
import type { ContentBundle } from './content/checks';
import type { Cv, Metric, Skills } from './content/schema';
import { plain } from './emphasis';
import { projectHref } from './links';
import { t, type Locale } from '../i18n/ui';

type Outcome = { text?: { de: string; en: string } | undefined; metrics: string[] };
type Talk = Cv['talks'][number];
type Entry = Cv['entries'][number];

/** One approved metric as running text: "value label (caption)". */
export function metricText(metric: Metric, locale: Locale): string {
  const value = typeof metric.value === 'string' ? metric.value : metric.value[locale];
  let text = `${value} ${metric.label[locale]}`;
  if (metric.caption) text += ` (${metric.caption[locale]})`;
  if (metric.estimate) text += ` (${t(locale, 'metric.estimate')})`;
  return text;
}

/** Result line: text and metric texts, joined by " · ". Unknown ids are skipped (checked in checks.ts). */
export function outcomeText(
  outcome: Outcome | undefined,
  metrics: Metric[],
  locale: Locale,
): string {
  if (!outcome) return '';
  const byId = new Map(metrics.map((m) => [m.id, m]));
  const parts = [
    ...(outcome.text ? [outcome.text[locale]] : []),
    ...outcome.metrics.flatMap((id) => {
      const metric = byId.get(id);
      return metric ? [metricText(metric, locale)] : [];
    }),
  ];
  return parts.join(' · ');
}

export type ProjectChapter = {
  slug: string;
  title: string;
  href: string;
  responsibility: string;
  context: string;
  activity: string;
  outcome: string;
};
/**
 * One CV project. Chapters of one case study series (`chapterOf`) form one project with a
 * sub-point per chapter (Lea, 24.12.2026: the DB Design System is one project with two
 * sub-points). A project without chapters has exactly one entry in `chapters`; then
 * `grouped` is false and the chapter title is the project title.
 */
export type ProjectRef = {
  slug: string;
  title: string;
  grouped: boolean;
  roleLine: string;
  /** Project period from the project facts, shown right-aligned in the print CV. */
  period: string;
  chapters: ProjectChapter[];
};
/** Project references with title and role from the project file, chapters grouped. */
export function projectRefs(content: ContentBundle, locale: Locale): ProjectRef[] {
  const series = new Map<string, { ref: ProjectRef; chapterTitles: string[] }>();
  for (const ref of content.cv.projects) {
    const project = content.projects.find((p) => p.slug === ref.slug);
    if (!project) continue;
    const { facts } = project;
    const chapter: ProjectChapter = {
      slug: ref.slug,
      title: plain(project.title[locale]),
      href: projectHref(locale, ref.slug),
      responsibility: ref.responsibility[locale],
      context: ref.print.context[locale],
      activity: ref.print.activity[locale],
      outcome: outcomeText(ref.print.outcome, content.metrics, locale),
    };
    const chapterTitle = project.chapterTitle?.[locale] ?? '';
    const key = project.chapterOf ?? project.slug;
    const existing = series.get(key);
    if (existing) {
      existing.ref.chapters.push(chapter);
      existing.chapterTitles.push(chapterTitle);
      continue;
    }
    let roleLine = `${facts.role[locale]} · ${facts.client?.[locale] ?? ''}`.replace(/ · $/, '');
    if (facts.agency) roleLine += ` (${facts.kind[locale]}, ${facts.agency[locale]})`;
    const entry = {
      slug: key,
      title: facts.project[locale],
      grouped: false,
      roleLine,
      period: facts.period[locale],
      chapters: [chapter],
    };
    series.set(key, { ref: entry, chapterTitles: [chapterTitle] });
  }
  // Grouped: "Chapter title: case title" per sub-point. Single: "Project: case title".
  return [...series.values()].map(({ ref, chapterTitles }) => {
    const grouped = ref.chapters.length > 1;
    const chapters = ref.chapters.map((chapter, i) => ({
      ...chapter,
      title: `${grouped ? chapterTitles[i] : ref.title}: ${chapter.title}`,
    }));
    return { ...ref, grouped, chapters };
  });
}
export type SkillField = { id: string; label: string; labels: string[] };
export type SkillGroup = { id: 'core' | 'more'; fields: SkillField[] };
/**
 * Fields that stay whole in the core group (Lea, 24.12.2026, round 4: "Design System und
 * DE&KI nicht auftrennen" means not splitting these fields between the two groups, not
 * merging them). All their skills appear under core skills; the other fields are split by
 * "role: true" as before.
 */
export const coreFields = ['design-systems', 'design-engineering'] as const;
const isCoreField = (id: string) => (coreFields as readonly string[]).includes(id);
/**
 * Two groups (Q40): skills and tools for the target role ("role: true", and the whole core
 * fields), then the others, including tools used formerly or sporadically. Soft Skills stay
 * last. Order = YAML order.
 */
export function cvSkillGroups(skills: Skills, locale: Locale): SkillGroup[] {
  const tools = skills.tools.flatMap((group) => group.items);
  const toolsLabel = t(locale, 'cv.tools');
  const fieldsFor = (core: boolean): SkillField[] =>
    skills.fields
      .filter((field) => field.id !== 'soft-skills')
      .map((field) => ({
        id: field.id,
        label: field.label[locale],
        labels: field.skills
          .filter((skill) => (isCoreField(field.id) || Boolean(skill.role)) === core)
          .map((skill) => skill.label[locale]),
      }))
      .filter((field) => field.labels.length > 0);
  const toolField = (role: boolean): SkillField[] => {
    const labels = tools.filter((tool) => Boolean(tool.role) === role).map((tool) => tool.label);
    return labels.length > 0 ? [{ id: 'tools', label: toolsLabel, labels }] : [];
  };
  const soft = skills.fields
    .filter((field) => field.id === 'soft-skills')
    .map((field) => ({
      id: field.id,
      label: field.label[locale],
      labels: field.skills.map((skill) => skill.label[locale]),
    }));
  return [
    { id: 'core', fields: [...fieldsFor(true), ...toolField(true)] },
    { id: 'more', fields: [...fieldsFor(false), ...toolField(false), ...soft] },
  ];
}
export type PrintSkillLine = { label: string; items: string };
/**
 * Print CV skills (Q45 A, Q47): no Soft Skills, no skills whose context is still a [TODO]
 * draft. Two groups as in Lea's print layout (Figma, 24.12.2026): the core fields and the
 * role tools on page 1, the other fields and further tools on page 2.
 */
export function printSkillGroups(
  skills: Skills,
  locale: Locale,
): { core: PrintSkillLine[]; more: PrintSkillLine[] } {
  const line = (field: Skills['fields'][number]): PrintSkillLine[] => {
    const labels = field.skills
      .filter((skill) => !skill.context || !skill.context[locale].includes('[TODO'))
      .map((skill) => skill.label[locale]);
    return labels.length > 0 ? [{ label: field.label[locale], items: labels.join(', ') }] : [];
  };
  const fields = skills.fields.filter((field) => field.id !== 'soft-skills');
  const tools = skills.tools.flatMap((group) => group.items);
  const toolLine = (role: boolean, label: string): PrintSkillLine[] => {
    const labels = tools.filter((tool) => Boolean(tool.role) === role).map((tool) => tool.label);
    return labels.length > 0 ? [{ label, items: labels.join(', ') }] : [];
  };
  return {
    core: [
      ...fields.filter((field) => isCoreField(field.id)).flatMap(line),
      ...toolLine(true, t(locale, 'cv.tools')),
    ],
    more: [
      ...fields.filter((field) => !isCoreField(field.id)).flatMap(line),
      ...toolLine(false, t(locale, 'cv.moreTools')),
    ],
  };
}
/** Print CV skills as "label: items" text lines, core group first. */
export function printSkillLines(skills: Skills, locale: Locale): string[] {
  const { core, more } = printSkillGroups(skills, locale);
  return [...core, ...more].map((line) => `${line.label}: ${line.items}`);
}
/** Web CV: public talks and events first, then the DB internal ones. */
export function webTalks(cv: Cv): { public: Talk[]; internal: Talk[] } {
  return {
    public: cv.talks.filter((talk) => !talk.internal),
    internal: cv.talks.filter((talk) => talk.internal),
  };
}

/** Print CV: public talks only (Q35 B), dated by year to keep one date format. */
export function printTalks(cv: Cv, locale: Locale): (Talk & { year: string })[] {
  return cv.talks
    .filter((talk) => talk.kind === 'talk' && !talk.internal)
    .map((talk) => ({ ...talk, year: talk.date[locale].match(/\d{4}/)?.[0] ?? '' }));
}

/** Print CV lines of an entry: highlights, else the web summary, else none (one-line entry). */
export function printEntryDetails(entry: Entry, locale: Locale): string[] {
  if (entry.highlights.length > 0) return entry.highlights.map((h) => h[locale]);
  return entry.summary ? [entry.summary[locale]] : [];
}
