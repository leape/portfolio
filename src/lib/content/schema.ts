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

/** A video file: .mp4 (H.264, plays everywhere) or .webm. */
const videoFile = z.string().regex(/\.(mp4|webm)$/i, 'Videos must be .mp4 or .webm files');
const videoSrc = z.union([
  videoFile,
  z.strictObject({ de: videoFile, en: videoFile }, { error: 'Video needs both "de" and "en"' }),
]);

/**
 * Short, muted video (src/components/case/CaseVideo.astro, Handover Lea 23.12.2026). Always
 * plays without sound; the poster shows before it plays and under reduced motion. `alt`
 * describes what happens in the video for screen readers, `caption` shows below it.
 */
const video = z.strictObject({
  kind: z.literal('video'),
  /** Path relative to src/assets/work/<slug>/: one file, or one per language. */
  src: videoSrc,
  /** Same video in dark mode, shown instead of `src` there; needs `posterDark`. */
  srcDark: videoSrc.optional(),
  /** Still image shown before the video plays: one file, or one per language. */
  poster: mediaSrc,
  posterDark: mediaSrc.optional(),
  alt: i18n,
  caption: i18n,
  /**
   * Starts by itself while at least half of it is in view (Input Lea 23.12.2026). Never under
   * reduced motion or the site's motion setting "reduced" or "off"; with `false` the poster
   * shows until the user presses play.
   */
  autoplay: z.boolean().default(true),
  /** Repeats endlessly while playing; with `false` it plays once and offers a replay. */
  loop: z.boolean().default(false),
  /** Non-public material; needs approval like images (Requirement 11.3). */
  internal: z.boolean().default(false),
});
export type VideoVisual = z.infer<typeof video>;

/** All files of a video visual: videos and posters, light and dark, per language. */
export const videoFiles = (v: VideoVisual) => [
  ...new Set([
    ...mediaFiles({ src: v.src, srcDark: v.srcDark }),
    ...mediaFiles({ src: v.poster, srcDark: v.posterDark }),
  ]),
];

/**
 * Visual next to a change: an interactive playground, an image, or several images shown
 * as a slideshow, each with its own alt text and caption (Input Lea 20./21.12.2026). A
 * slideshow may also hold animated slides (Input Lea 22.12.2026). A short muted video is
 * a visual of its own (Handover Lea 23.12.2026) or a slide of a slideshow, switched by hand
 * like the images (Lea, 28.12.2026).
 */
const changeVisual = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('playground'), id: z.enum(playgroundIds), caption: i18n }),
  media.extend({ kind: z.literal('image') }),
  video,
  z.strictObject({
    kind: z.literal('images'),
    images: z
      .array(z.union([media, animationSlide, video]))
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

/** All files of a hero image (or the cardImage it falls back to): wide and mobile, light and
 *  dark, per language, without duplicates. */
export const heroFiles = (hero: {
  src: string | { de: string; en: string };
  srcDark?: string | { de: string; en: string } | undefined;
  mobile?:
    | {
        src: string | { de: string; en: string };
        srcDark?: string | { de: string; en: string } | undefined;
      }
    | undefined;
}) => [...new Set([...mediaFiles(hero), ...(hero.mobile ? mediaFiles(hero.mobile) : [])])];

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
    /** Focus project only: line above the chapter cards on the home page, for both chapters
     *  (Lea, 24.12.2026); falls back to oneLiner, which stays the meta description. */
    homeIntro: i18n.optional(),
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
        /** Describes the image where the case page shows it large because the project has no
         *  heroImage (Lea, 24.12.2026); without it the large image is decorative. */
        alt: i18n.optional(),
      })
      .optional(),
    /** Large entry image of the case page, after the intro and before "Ausgangslage" (Lea,
     *  24.12.2026): a wide source (about 16:9) and an optional portrait crop below 640 px, each
     *  light and optional dark, one file or one per language. Shows the motif of the project, so
     *  it has an alt text. Without it the case page shows cardImage. */
    heroImage: z
      .strictObject({
        src: mediaSrc,
        srcDark: mediaSrc.optional(),
        mobile: z.strictObject({ src: mediaSrc, srcDark: mediaSrc.optional() }).optional(),
        alt: i18n,
        /** Non-public material; needs approval like other images (Requirement 11.3). */
        internal: z.boolean().default(false),
      })
      .optional(),
    /** Up to three content statements on the home card when there are no approved key figures,
     *  shaped like them: a short value with a short line below. Content only, never metadata
     *  such as period, role or agency (Lea, 24.12.2026). Approved with the case study texts. */
    cardFacts: z
      .array(z.strictObject({ value: i18n, label: i18n }))
      .min(1)
      .max(3)
      .optional(),
    /** Cross-links to other case studies, shown at the end (Input Lea 20.12.2026). */
    related: z.array(id).max(3).default([]),
    /** Only texts Lea has approved may be published. */
    approved: z.boolean().default(false),
    /** Draft kept in the repo but left out of the site: no card, no page, not in LeAI or skills evidence (Lea, 22.12.2026). */
    hidden: z.boolean().default(false),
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

/**
 * Large entry image of a case page (Lea, 24.12.2026): heroImage, else cardImage. Left out
 * when it would show twice: if any of its files in the page language (wide or mobile, light
 * or dark) is also a file of the first change's visual (image, slideshow image or video
 * poster), the visual right below already shows it.
 */
export function caseHero(p: Project, locale: keyof I18n) {
  const image = p.heroImage ?? p.cardImage;
  if (!image) return undefined;
  const pick = (src: string | I18n) => (typeof src === 'string' ? src : src[locale]);
  const files = (list: (string | I18n | undefined)[]) =>
    list.filter((src) => src !== undefined).map(pick);
  const first = p.changes[0]?.visual;
  const shown = new Set([
    ...files(visualMedia(first).flatMap((m) => [m.src, m.srcDark])),
    ...(first?.kind === 'video' ? files([first.poster, first.posterDark]) : []),
  ]);
  const own = files([image.src, image.srcDark, image.mobile?.src, image.mobile?.srcDark]);
  if (own.some((file) => shown.has(file))) return undefined;
  return {
    source: p.heroImage ? ('hero' as const) : ('card' as const),
    image,
    /** Empty: decorative, a cardImage without alt text. */
    alt: (p.heroImage?.alt ?? p.cardImage?.alt)?.[locale] ?? '',
  };
}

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
  /** Skill/tool for the target role: first group on the CV (Q40, Lea 23.12.2026). */
  role: z.boolean().optional(),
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
            /** Skill/tool for the target role: first group on the CV (Q40, Lea 23.12.2026). */
            role: z.boolean().optional(),
            /** Search terms only, never shown: other names and parts of the tool, so LeAI finds
             *  "After Effects" under Adobe Creative Cloud (catalogue Nr. 45, 46, Lea 24.12.2026). */
            synonyms: z
              .strictObject({ de: z.array(z.string().min(2)), en: z.array(z.string().min(2)) })
              .optional(),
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
  /** Home page headline when it differs from `hero` ("&" instead of "und"). */
  heroHeadline: i18n.optional(),
  /** Greeting with Lea's name before the subline ("Ich bin Lea, …"), home page only.
   *  `**text**` is set in bold. */
  intro: i18n.optional(),
  /** Under the hero headline, after `intro`: what Lea does, one short sentence. Also part of
   *  the web CV positioning, so it must work without the greeting. */
  subline: i18n,
  /** Two sentences on Lea's path (DB, Scholz & Volkmer). Shared source (Lea, 24.12.2026): the
   *  home "Über mich" shows it plus `openTo`; the web CV positioning is hero, subline (without `intro`) and it. */
  about: i18n,
  /** One sentence: which roles Lea is open to. Home "Über mich" and LeAI only. */
  openTo: i18n.optional(),
  targetRole: i18n,
  contact: z.strictObject({
    email: z.email(),
    /** City or region only, no street or phone (CV questions Q12, Lea 23.12.2026). */
    city: i18n.optional(),
    /** Country after the city in the print CV ("Frankfurt/Rhein-Main, Deutschland"). */
    country: i18n.optional(),
    /** Public LinkedIn profile; shown in the web and print CV header once set. */
    linkedin: z.url({ protocol: /^https$/ }).optional(),
    /** Public GitHub profile; shown as an icon link in the site footer. */
    github: z.url({ protocol: /^https$/ }).optional(),
  }),
  /** Postal address for the imprint and privacy policy only (§ 5 DDG, Art. 13 GDPR). The CV
   *  keeps showing the region from `contact.city`. */
  address: z
    .strictObject({
      /** Left out for now (Lea's interim decision); § 5 DDG expects it. */
      street: z.string().min(1).optional(),
      postalCode: z.string().min(1),
      city: z.string().min(1),
      country: i18n,
    })
    .optional(),
});
export type Profile = z.infer<typeof profile>;

/** One name for both languages, or one per language (e.g. "Selbstständig" / "Self-employed"). */
const organisation = z.union([z.string().min(1), i18n]);

/** Text of an organisation in one language. */
export function orgText(org: string | I18n, locale: keyof I18n): string {
  return typeof org === 'string' ? org : org[locale];
}

/** Result line of the print CV: text and/or ids of approved metrics (Q20, Lea 23.12.2026). */
const outcome = z
  .strictObject({
    text: i18n.optional(),
    metrics: z.array(id).max(4).default([]),
  })
  .refine((value) => value.text !== undefined || value.metrics.length > 0, {
    error: 'An outcome needs a text or at least one metric',
  });

export const cv = z.strictObject({
  /** Web CV: short positioning, three to five sentences, no numbers (web brief). */
  positioning: i18n.optional(),
  /** Print CV: summary under "Profil", three to four lines (PDF brief). */
  summary: i18n.optional(),
  /** Project references, in display order. Title, role and client come from the project. */
  projects: z
    .array(
      z.strictObject({
        slug: id,
        /** Web CV: one sentence on Lea's responsibility, no metrics (web brief). */
        responsibility: i18n,
        /** Print CV: role/context/activity/result like an experience entry (PDF brief). */
        print: z.strictObject({ context: i18n, activity: i18n, outcome }),
      }),
    )
    .max(4)
    .default([]),
  entries: z
    .array(
      z.strictObject({
        period: i18n,
        title: i18n,
        organisation,
        kind: z.enum(['work', 'freelance', 'education', 'teaching']),
        /** Web CV: one to two lines. Left out for positions shown on one line. */
        summary: i18n.optional(),
        /** Print CV: two to three points on scope and impact, not single tasks. */
        highlights: z.array(i18n).max(3).default([]),
        /** Print CV: key result of the position. */
        outcome: outcome.optional(),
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
 * LeAI link target, resolved in src/lib/links.ts: "work:<slug>#<anchor>" (case study
 * section), "home#<anchor>", "cv" or "contact" inside the site, or a public page of the
 * DB UX Design System: its documentation platform or its GitHub organisation (R3.4, R4.7,
 * Lea 24.12.2026). No other external targets, no Figma links.
 */
export const leaiTarget = z
  .string()
  .regex(
    /^(work:[a-z0-9-]+#[a-z0-9-]+|home#[a-z0-9-]+|cv|contact|https:\/\/design-system\.deutschebahn\.com\/[^\s]*|https:\/\/github\.com\/db-ux-design-system\/[^\s]*)$/,
    'Target must be "work:<slug>#<anchor>", "home#<anchor>", "cv", "contact" or a page on design-system.deutschebahn.com or github.com/db-ux-design-system',
  );

/** Prepared LeAI answers (Requirement 13, stage 1). Lea speaks in the first person. */
export const leai = z.strictObject({
  /** Answer ids offered as suggestions, in this order (Requirement 1.3). */
  suggestions: z.array(id).min(1).max(4),
  /** Topic overview in the chat ("Alle Themen"): each topic lists answer ids, in this order. */
  topics: z.array(z.strictObject({ id, label: i18n, questions: z.array(id).min(1) })).default([]),
  answers: z
    .array(
      z.strictObject({
        id,
        /** Suggestion label and the question shown in the chat. */
        question: i18n,
        /** Shorter chip text for narrow screens; screen readers still get the question (R2.9). */
        short: i18n.optional(),
        /**
         * Out of scope (salary, availability, DB internals …): answered with a pointer to the
         * e-mail when someone asks, checked before the site search, but never offered as a
         * suggestion, follow-up or typing suggestion (catalogue Nr. 43, R2.8, Lea 24.12.2026).
         */
        outOfScope: z.boolean().default(false),
        /** Other ways to ask; the matcher and the test bank use them (Requirement 13.8, 13.18). */
        variants: z
          .strictObject({ de: z.array(z.string().min(2)), en: z.array(z.string().min(2)) })
          .default({ de: [], en: [] }),
        /** At most three sentences (checked in checks.ts). */
        answer: i18n,
        /** Up to three questions LeAI offers after this answer (Requirement 13.9). */
        followUps: z.array(id).max(3).default([]),
        links: z
          .array(
            z.strictObject({
              label: i18n,
              /** One target, or one per language (e.g. German and English documentation). */
              target: z.union([leaiTarget, z.strictObject({ de: leaiTarget, en: leaiTarget })]),
            }),
          )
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
