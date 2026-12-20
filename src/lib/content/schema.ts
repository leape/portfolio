/**
 * Content schemas (design.md, "Content Model"). Pure Zod, no Astro imports, so the
 * Astro collections, the build-time content checks and the unit tests share them.
 *
 * Rules a single entry can check live here. Rules across entries (references,
 * word counts, forbidden links, approvals) live in checks.ts.
 */
import { z } from 'zod';

/** Every text exists in German and English (Requirement 7.5). */
export const i18n = z.strictObject(
  {
    de: z.string().trim().min(1, 'German text is empty'),
    en: z.string().trim().min(1, 'English text is empty'),
  },
  { error: 'Text needs both "de" and "en"' },
);
export type I18n = z.infer<typeof i18n>;

const id = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lower-case kebab-case');

/** Anchors a case study page offers as evidence targets. */
export const caseAnchors = [
  'decision',
  'facts',
  'problem',
  'changes',
  'change-1',
  'change-2',
  'change-3',
  'impact',
  'contribution',
  'learned',
  'skills-used',
  'related',
] as const;

/** Reference to a section of a case study: "<project-slug>#<anchor>". */
export const evidenceRef = z
  .string()
  .regex(/^[a-z0-9-]+#[a-z0-9-]+$/, 'Evidence must look like "<project-slug>#<anchor>"');

const link = z.strictObject({
  label: i18n,
  href: z.url({ protocol: /^https$/, error: 'Links must be https URLs' }),
});

const media = z.strictObject({
  /** Path relative to src/assets/work/<slug>/. */
  src: z.string().min(1),
  alt: i18n,
  caption: i18n,
  /** Non-public material (e.g. internal Figma screenshot); needs approval (Requirement 11.3). */
  internal: z.boolean().default(false),
});

const change = z.strictObject({
  what: i18n,
  decision: i18n,
  constraint: i18n,
  /** Required for projects that use AI (Requirement 2.7, checked in checks.ts). */
  aiUse: i18n.optional(),
  /** What Lea did herself in this change, as opposed to the team (Requirement 4.3). */
  myPart: i18n.optional(),
  /** Entirely Lea's own work (Requirement 2.4). */
  ownWork: z.boolean().default(false),
});

export const project = z
  .object({
    slug: id,
    /** focus: the DB UX Design System (chapter 1); chapter: further chapters of it. */
    tier: z.enum(['focus', 'chapter', 'main', 'earlier']),
    order: z.number().int().positive(),
    /** For tier chapter: slug of the focus project it belongs to. */
    chapterOf: id.optional(),
    /** Chapter name for focus and chapter, e.g. "Das System". */
    chapterTitle: i18n.optional(),
    /** One line for the chapter card when it differs from the project's oneLiner. */
    chapterLine: i18n.optional(),
    /** Benefit-oriented title (Requirement 4.1). */
    title: i18n,
    oneLiner: i18n,
    /** Exactly one guiding decision (Requirement 4.2). */
    decision: z.strictObject({
      chose: i18n,
      because: i18n,
      result: i18n,
      /** Required for projects with AI use, optional otherwise (checked in checks.ts). */
      metric: id.optional(),
    }),
    facts: z.strictObject({
      project: i18n,
      kind: i18n,
      role: i18n,
      period: i18n,
      team: i18n,
      links: z.array(link).default([]),
    }),
    /** How the project supports the focus project (Requirement 2.2). */
    supports: i18n.optional(),
    problem: z.strictObject({ business: i18n, user: i18n }),
    changes: z
      .array(change)
      .min(1, 'A case study needs 1 to 3 changes')
      .max(3, 'A case study needs 1 to 3 changes'),
    impact: z.strictObject({ text: i18n, metric: id.optional() }),
    contribution: z.array(i18n).min(1, 'Name Lea’s role and own contribution'),
    /** One or two sentences: what Lea learned or would do differently (Requirement 4.3). */
    learned: i18n.optional(),
    skills: z.array(id).min(1),
    media: z.array(media).default([]),
    /** Cross-links to other case studies, shown at the end (Input Lea 20.12.2026). */
    related: z.array(id).max(3).default([]),
    /** Only texts Lea has approved may be published. */
    approved: z.boolean().default(false),
  })
  .superRefine((value, ctx) => {
    if ((value.tier === 'focus' || value.tier === 'chapter') && !value.chapterTitle) {
      ctx.addIssue({
        code: 'custom',
        path: ['chapterTitle'],
        message: 'Focus project and chapters need a chapterTitle',
      });
    }
    if (value.tier === 'chapter' && !value.chapterOf) {
      ctx.addIssue({ code: 'custom', path: ['chapterOf'], message: 'A chapter needs chapterOf' });
    }
    if (value.tier === 'main' && !value.supports) {
      ctx.addIssue({
        code: 'custom',
        path: ['supports'],
        message: 'Main projects must say how they support the focus project (Requirement 2.2)',
      });
    }
  });
export type Project = z.infer<typeof project>;

const skill = z.strictObject({
  id,
  label: i18n,
  /** One sentence: where and how Lea used the skill (skill explorer on the home page). */
  context: i18n.optional(),
  synonyms: z.strictObject({ de: z.array(z.string()), en: z.array(z.string()) }),
  /** At least one evidence link (Requirement 5.5). */
  evidence: z.array(evidenceRef).min(1, 'Every skill needs at least one piece of evidence'),
});

export const skills = z.strictObject({
  fields: z.array(z.strictObject({ id, label: i18n, skills: z.array(skill).min(1) })).min(1),
  tools: z
    .array(
      z.strictObject({
        category: z.enum(['design', 'code', 'ai-agents', 'collaboration', 'planning']),
        items: z.array(
          z.strictObject({ id, label: z.string().min(1), evidence: z.array(evidenceRef) }),
        ),
      }),
    )
    .min(1),
  /** Common job-ad terms Lea does not cover, so the job match can name gaps honestly. */
  uncovered: z
    .array(
      z.strictObject({
        id,
        label: i18n,
        synonyms: z.strictObject({ de: z.array(z.string()), en: z.array(z.string()) }),
      }),
    )
    .default([]),
});
export type Skills = z.infer<typeof skills>;

export const metric = z.strictObject({
  id,
  value: z.string().min(1),
  label: i18n,
  source: i18n,
  asOf: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'asOf must be "YYYY-MM"'),
  /** Estimated or extrapolated (Requirement 6.2). */
  estimate: z.boolean().default(false),
  /** Only approved metrics may be published (Requirement 6.3). */
  approved: z.boolean().default(false),
});
export const metrics = z.array(metric);
export type Metric = z.infer<typeof metric>;

export const profile = z.strictObject({
  name: z.string().min(1),
  role: i18n,
  /** Intro line with Lea's concrete benefit, at most two sentences (Requirement 1.2). */
  hero: i18n,
  /** One sentence under the hero headline. */
  subline: i18n,
  /** Three to four sentences: what for whom, evidence with numbers, open to which role. */
  about: i18n,
  targetRole: i18n,
  contact: z.strictObject({ email: z.email() }),
});
export type Profile = z.infer<typeof profile>;

export const cv = z.strictObject({
  entries: z
    .array(
      z.strictObject({
        period: i18n,
        title: i18n,
        organisation: z.string().min(1),
        kind: z.enum(['work', 'freelance', 'education', 'teaching']),
        /** Two to three points on scope and impact, not single tasks. */
        highlights: z.array(i18n).max(3).default([]),
      }),
    )
    .min(1),
  /** Conferences and courses, newest first. */
  training: z
    .array(z.strictObject({ title: z.string().min(1), organiser: z.string().min(1), date: i18n }))
    .default([]),
  /** Talks and community events, newest first. */
  talks: z
    .array(
      z.strictObject({
        kind: z.enum(['talk', 'event']),
        title: i18n,
        event: i18n,
        date: i18n,
        /** Co-speakers, if any. */
        with: z.string().min(1).optional(),
        /** Talk at a Deutsche Bahn internal event (e.g. DB TechCon). */
        internal: z.boolean().default(false),
        /** Public page of the event, if any (https). */
        href: z.url({ protocol: /^https$/ }).optional(),
      }),
    )
    .default([]),
  languages: z.array(z.strictObject({ language: i18n, level: i18n })).default([]),
  clients: z.array(z.string().min(1)).default([]),
});
export type Cv = z.infer<typeof cv>;

/**
 * Link target inside the site, resolved in src/lib/links.ts:
 * "work:<slug>#<anchor>" (case study section), "home#<anchor>", "cv" or "contact".
 */
export const leaiTarget = z
  .string()
  .regex(
    /^(work:[a-z0-9-]+#[a-z0-9-]+|home#[a-z0-9-]+|cv|contact)$/,
    'Target must be "work:<slug>#<anchor>", "home#<anchor>", "cv" or "contact"',
  );

/** Prepared LeAI answers (Requirement 13, stage 1). Lea speaks in the first person. */
export const leai = z.strictObject({
  /** Answer ids offered as suggestions, in this order (Requirement 1.3). */
  suggestions: z.array(id).min(1).max(4),
  answers: z
    .array(
      z.strictObject({
        id,
        /** Suggestion label and the question shown in the chat. */
        question: i18n,
        /** Other ways to ask; the matcher and the test bank use them (Requirement 13.8, 13.18). */
        variants: z
          .strictObject({ de: z.array(z.string().min(2)), en: z.array(z.string().min(2)) })
          .default({ de: [], en: [] }),
        /** At most three sentences (checked in checks.ts). */
        answer: i18n,
        /** Up to three questions LeAI offers after this answer (Requirement 13.9). */
        followUps: z.array(id).max(3).default([]),
        links: z
          .array(z.strictObject({ label: i18n, target: leaiTarget }))
          .max(3)
          .default([]),
        /** Only approved answers may be published (Requirement 13.7). */
        approved: z.boolean().default(false),
      }),
    )
    .min(1),
});
export type Leai = z.infer<typeof leai>;

export const internalAssets = z.strictObject({
  assets: z
    .array(
      z.strictObject({
        /** Same value as media.src, prefixed with the project slug: "<slug>/<file>". */
        file: z.string().min(1),
        origin: z.string().min(1),
        approvedBy: z.literal('Lea').optional(),
        approvedOn: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional(),
      }),
    )
    .default([]),
});
export type InternalAssets = z.infer<typeof internalAssets>;
