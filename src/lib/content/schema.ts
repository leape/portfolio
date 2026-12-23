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
  'summary',
  'facts',
  'problem',
  'changes',
  'change-1',
  'change-2',
  'change-3',
  'takeaways',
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

/** One file for both languages, or one per language (e.g. a German and an English screenshot). */
const mediaSrc = z.union([z.string().min(1), i18n]);

const media = z.strictObject({
  /** Path relative to src/assets/work/<slug>/: one file, or one per language. */
  src: mediaSrc,
  /** Same image in dark mode, shown instead of `src` there (Input Lea 21.12.2026). */
  srcDark: mediaSrc.optional(),
  alt: i18n,
  caption: i18n,
  /** Public page the image shows, linked from the caption (Input Lea 20.12.2026). */
  href: z.union([z.url(), i18n]).optional(),
  /** Non-public material (e.g. internal Figma screenshot); needs approval (Requirement 11.3). */
  internal: z.boolean().default(false),
});

/** Interactive playgrounds a change can show (src/components/case/ChangeVisual.astro). */
export const playgroundIds = ['adaptive-foundation', 'button-props', 'knowledge-base'] as const;

/**
 * Slides the site renders itself (Input Lea 22.12.2026): the animated design review
 * (src/components/case/DesignReviewRun.astro) and the animated release notes
 * (src/components/case/ReleaseNotesVisual.astro).
 */
export const animationIds = ['design-review', 'release-notes'] as const;
export type AnimationId = (typeof animationIds)[number];

/**
 * A slide inside a slideshow rendered by the site, not a file, animated or static (Input Lea
 * 22.12.2026). `alt` is the text screen readers get instead of the visual.
 */
const animationSlide = z.strictObject({
  kind: z.literal('animation'),
  id: z.enum(animationIds),
  alt: i18n,
  caption: i18n,
  href: z.union([z.url(), i18n]).optional(),
});

/**
 * Visual next to a change: an interactive playground, an image, or several images shown
 * as a slideshow, each with its own alt text and caption (Input Lea 20./21.12.2026). A
 * slideshow may also hold animated slides (Input Lea 22.12.2026).
 */
const changeVisual = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('playground'), id: z.enum(playgroundIds), caption: i18n }),
  media.extend({ kind: z.literal('image') }),
  z.strictObject({
    kind: z.literal('images'),
    images: z
      .array(z.union([media, animationSlide]))
      .min(2)
      .max(6),
    /** Caption for the whole set, below the slideshow. */
    caption: i18n.optional(),
  }),
]);
export type ChangeVisual = z.infer<typeof changeVisual>;
type Media = z.infer<typeof media>;
/** All media items of a visual, e.g. for asset and approval checks; animated slides have no file. */
export const visualMedia = (visual: ChangeVisual | undefined): Media[] =>
  visual?.kind === 'image'
    ? [visual]
    : visual?.kind === 'images'
      ? visual.images.filter((item): item is Media => !('kind' in item))
      : [];

/** All files of a media item: light and dark, per language, without duplicates. */
export const mediaFiles = (m: {
  src: string | { de: string; en: string };
  srcDark?: string | { de: string; en: string } | undefined;
}) => [
  ...new Set(
    [m.src, m.srcDark].flatMap((src) =>
      src === undefined ? [] : typeof src === 'string' ? [src] : [src.de, src.en],
    ),
  ),
];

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
  /** Optional playground or image shown with the change (Input Lea 20.12.2026). */
  visual: changeVisual.optional(),
});

export const project = z
  .object({
    slug: id,
    /** focus: the DB Design System (chapter 1); chapter: further chapters of it. */
    tier: z.enum(['focus', 'chapter', 'main', 'earlier']),
    order: z.number().int().positive(),
    /** For tier chapter: slug of the focus project it belongs to. */
    chapterOf: id.optional(),
    /** Chapter name for focus and chapter, e.g. "Das System". */
    chapterTitle: i18n.optional(),
    /** Benefit-oriented title (Requirement 4.1). */
    title: i18n,
    oneLiner: i18n,
    /** Highlighted box under the title: what the project is, Lea’s role and task, and up to
     *  three key figures (Requirement 4.2, Input Lea 20.12.2026). Decisions sit in the changes. */
    summary: z.strictObject({
      text: i18n,
      /** Required for projects with AI use, optional otherwise (checked in checks.ts). */
      metrics: z.array(id).max(3).default([]),
    }),
    facts: z.strictObject({
      project: i18n,
      /** Brand logo that replaces the matching word of the project name, in headlines only
       *  (Input Lea 20.12.2026); running text keeps the plain name. */
      logo: z.strictObject({ id: z.enum(['db']), replaces: z.string().min(1) }).optional(),
      kind: i18n,
      /** Company the work was for, shown apart from the kind of project (Input Lea 20.12.2026). */
      client: i18n.optional(),
      /** Agency projects: the agency, shown apart from the client (Input Lea 20.12.2026). */
      agency: i18n.optional(),
      role: i18n,
      period: i18n,
      team: i18n.optional(),
      links: z.array(link).default([]),
    }),
    /** How the project supports the focus project (Requirement 2.2). */
    supports: i18n.optional(),
    problem: z.strictObject({ business: i18n, user: i18n }),
    /** Own heading for the changes section; default "Umsetzung" (Input Lea 20.12.2026). */
    changesTitle: i18n.optional(),
    changes: z
      .array(change)
      .min(1, 'A case study needs 1 to 3 changes')
      .max(3, 'A case study needs 1 to 3 changes'),
    /** "Impact & Learnings" (Requirement 4.3, Input Lea 20.12.2026): three to four points, each a
     *  meta-level learning (bold thesis) with the impact that backs it and optional figures.
     *  Replaces the former separate result, role and "what I learned" sections. */
    takeaways: z
      .array(
        z.strictObject({
          thesis: i18n,
          impact: i18n,
          metrics: z.array(id).max(2).default([]),
        }),
      )
      .min(1)
      .max(4),
    skills: z.array(id).min(1),
    media: z.array(media).default([]),
    /** Decorative image on the home card, light and optional dark (Input Lea 21.12.2026),
     *  with an optional portrait version for narrow cards (Input Lea 22.12.2026). */
    cardImage: z
      .strictObject({
        src: mediaSrc,
        srcDark: mediaSrc.optional(),
        mobile: z.strictObject({ src: mediaSrc, srcDark: mediaSrc.optional() }).optional(),
      })
      .optional(),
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
  /** Shown on the home page as one of the core skills; the CV always shows all (Req 5.7). */
  featured: z.boolean().optional(),
});

export const skills = z.strictObject({
  fields: z.array(z.strictObject({ id, label: i18n, skills: z.array(skill).min(1) })).min(1),
  tools: z
    .array(
      z.strictObject({
        category: z.enum(['design', 'code', 'ai-agents', 'collaboration', 'planning']),
        items: z.array(
          z.strictObject({
            id,
            label: z.string().min(1),
            evidence: z.array(evidenceRef),
            /** Shown on the home page as a core tool (Req 5.7); the number sets the order. */
            featured: z.number().int().positive().optional(),
            /** Like a skill's context: how Lea uses the tool (home page, featured tools). */
            context: i18n.optional(),
          }),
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
  /** One value for both languages, or one per language (e.g. "Millionen €" / "€ millions"). */
  value: z.union([z.string().min(1), i18n]),
  label: i18n,
  /** Small note under the label, e.g. "Projection, not realized savings" (Input Lea 20.12.2026). */
  caption: i18n.optional(),
  /** Where the figure comes from. Left out for counts of Lea's own work, which show only
   *  the as-of date (Input Lea 22.12.2026). */
  source: i18n.optional(),
  asOf: z.string().regex(/^\d{4}(-(0[1-9]|1[0-2]))?$/, 'asOf must be "YYYY-MM" or "YYYY"'),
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
  /** Under the hero headline: Lea's name and what she does, at most two short sentences. */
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
