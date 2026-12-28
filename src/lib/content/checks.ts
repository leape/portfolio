/**
 * Content checks across entries (design.md, "Inhaltsprüfungen"). Pure functions:
 * the build integration and the unit tests call them with loaded content.
 *
 * Mode "release" is the public build (PUBLIC_INDEXING=true): unapproved metrics,
 * unapproved internal media and TODO placeholders are errors. In "draft" mode they
 * are warnings so work in progress still builds.
 */
import {
  caseAnchors,
  type Leai,
  type Cv,
  type InternalAssets,
  type Metric,
  type Profile,
  type Project,
  type Skills,
  visualMedia,
  mediaFiles,
  heroFiles,
  videoFiles,
} from './schema';

export type ContentBundle = {
  profile: Profile;
  cv: Cv;
  skills: Skills;
  metrics: Metric[];
  projects: Project[];
  internalAssets: InternalAssets;
  leai: Leai;
};

/** Answer LeAI gives to questions it does not know (Requirement 13.4). */
export const LEAI_UNKNOWN = 'unknown';

export type Mode = 'draft' | 'release';

export type Issue = {
  level: 'error' | 'warning';
  /** Where the problem is, e.g. "projects/kiro.yaml › changes[0].aiUse". */
  where: string;
  message: string;
};

/** Case-study prose guide per language (Requirement 4.4). Orientation only, never a build
 *  error (Input Lea 20.12.2026): a note from WORDS_WARN, a clearer one above WORDS_MAX. */
export const WORDS_WARN = 380;
export const WORDS_MAX = 450;

/** Skill that marks projects with AI use (Requirement 2.7). */
export const AI_SKILL = 'ai-workflows';

const TODO = /\[TODO\b/i;

/**
 * Wording that claims instead of proving (Input 20.12.2026): buzzwords and superlatives.
 * Reported as warnings in every mode; the text decides, not the check.
 */
export const BUZZWORDS = [
  'innovativ',
  'cutting-edge',
  'passioniert',
  'leidenschaftlich',
  'revolutionär',
  'bahnbrechend',
  'einzigartig',
  'state of the art',
  'state-of-the-art',
  'game changer',
  'game-changer',
  'disruptiv',
  'synergie',
  'weltklasse',
  'innovative',
  'passionate',
  'revolutionary',
  'groundbreaking',
  'unique',
  'world-class',
  'disruptive',
  'synergy',
  'best-in-class',
  'seamless',
  'nahtlos',
];
const BUZZWORD = new RegExp(
  `(^|[^\\p{L}])((?:${BUZZWORDS.map((w) => w.replace(/[-\s]/g, '[-\\s]')).join('|')})\\p{L}*)`,
  'iu',
);

/**
 * Hosts that must never be linked (Requirement 11.1): internal DB systems and
 * internal collaboration tools. Figma is allowed only for Community pages.
 */
export function forbiddenUrlReason(raw: string): string | undefined {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return undefined;
  }
  const host = url.hostname.toLowerCase();
  const rules: [boolean, string][] = [
    [/(^|\.)gitlab\./.test(host), 'GitLab'],
    [host.endsWith('sharepoint.com'), 'SharePoint'],
    [host === 'teams.microsoft.com' || host === 'teams.live.com', 'Microsoft Teams'],
    [/(^|\.)(intranet|confluence|jira|wiki)\./.test(host), 'internal tool'],
    [host === 'db.de' || host.endsWith('.db.de'), 'internal DB domain'],
    [
      (host === 'figma.com' || host === 'www.figma.com') &&
        /^\/(design|file|proto|board|slides|make|deck)\//.test(url.pathname),
      'private Figma file (only public Figma pages such as Community are allowed)',
    ],
  ];
  return rules.find(([hit]) => hit)?.[1];
}

const INTERNAL_EMAIL = /[A-Za-z0-9._%+-]+@(deutschebahn\.com|db\.de|[a-z0-9-]+\.db\.de)\b/i;
const URL_IN_TEXT = /https?:\/\/[^\s"'<>)]+/g;

/** All strings in a value with their path, for link, email and TODO checks. */
function* strings(value: unknown, path: string): Generator<[string, string]> {
  if (typeof value === 'string') {
    yield [path, value];
  } else if (Array.isArray(value)) {
    for (const [index, item] of value.entries()) yield* strings(item, `${path}[${index}]`);
  } else if (value && typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) {
      yield* strings(item, path ? `${path}.${key}` : key);
    }
  }
}

function countWords(text: string): number {
  return text.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
}

/** Prose of a case study in one language; captions and facts are not counted. */
export function proseWords(project: Project, lang: 'de' | 'en'): number {
  const texts = [
    project.oneLiner,
    project.summary.text,
    project.supports,
    project.problem.business,
    project.problem.user,
    ...project.changes.flatMap((c) => [c.what, c.decision, c.constraint, c.aiUse, c.myPart]),
    ...project.takeaways.flatMap((k) => [k.thesis, k.impact]),
  ];
  return texts.reduce((sum, text) => sum + (text ? countWords(text[lang]) : 0), 0);
}

export function checkContent(bundle: ContentBundle, mode: Mode): Issue[] {
  const issues: Issue[] = [];
  const add = (level: Issue['level'], where: string, message: string) =>
    issues.push({ level, where, message });
  const strict = mode === 'release' ? 'error' : 'warning';

  // Projects: unique slugs, exactly one focus project.
  const slugs = new Set<string>();
  for (const p of bundle.projects) {
    if (slugs.has(p.slug)) add('error', `projects/${p.slug}.yaml`, `Duplicate slug "${p.slug}"`);
    slugs.add(p.slug);
  }
  const focus = bundle.projects.filter((p) => p.tier === 'focus');
  if (focus.length !== 1) {
    add('error', 'projects', `Exactly one focus project is required, found ${focus.length}`);
  }

  // Chapters belong to the focus project.
  for (const p of bundle.projects.filter((x) => x.tier === 'chapter')) {
    if (p.chapterOf !== focus[0]?.slug) {
      add(
        'error',
        `projects/${p.slug}.yaml › chapterOf`,
        'A chapter must belong to the focus project',
      );
    }
  }

  // Metrics: unique ids, references exist, approval (Requirement 6).
  const metrics = new Map<string, Metric>();
  for (const m of bundle.metrics) {
    if (metrics.has(m.id)) add('error', 'metrics.yaml', `Duplicate metric "${m.id}"`);
    metrics.set(m.id, m);
  }
  const usedMetric = (where: string, metricId: string) => {
    const m = metrics.get(metricId);
    if (!m) add('error', where, `Unknown metric "${metricId}"`);
    else if (!m.approved) add(strict, where, `Metric "${metricId}" is not approved by Lea yet`);
  };

  // Skills: unique ids across fields and tools.
  const skillIds = new Set<string>();
  const skillEvidence: [string, string[]][] = [];
  for (const field of bundle.skills.fields) {
    for (const s of field.skills) {
      if (skillIds.has(s.id)) add('error', 'skills.yaml', `Duplicate skill "${s.id}"`);
      skillIds.add(s.id);
      skillEvidence.push([`skills.yaml › ${field.id}.${s.id}`, s.evidence]);
    }
  }
  for (const group of bundle.skills.tools) {
    for (const tool of group.items) {
      if (skillIds.has(tool.id))
        add('error', 'skills.yaml', `Duplicate skill or tool "${tool.id}"`);
      skillIds.add(tool.id);
      skillEvidence.push([`skills.yaml › tools.${tool.id}`, tool.evidence]);
    }
  }

  // Evidence references point to an existing case-study section (Requirement 5.5).
  const projectsBySlug = new Map(bundle.projects.map((p) => [p.slug, p]));
  for (const [where, refs] of skillEvidence) {
    for (const ref of refs) {
      const [slug = '', anchor = ''] = ref.split('#');
      const target = projectsBySlug.get(slug);
      if (!target) {
        add('error', where, `Evidence "${ref}" points to an unknown project`);
      } else if (!(caseAnchors as readonly string[]).includes(anchor)) {
        add('error', where, `Evidence "${ref}" uses an unknown anchor`);
      } else if (/^change-\d$/.test(anchor) && Number(anchor.slice(7)) > target.changes.length) {
        add(
          'error',
          where,
          `Evidence "${ref}": "${slug}" has only ${target.changes.length} changes`,
        );
      }
    }
  }

  // CV project references point to visible projects; CV results only use approved metrics.
  // Always an error, also in draft mode: the print CV shows only approved figures (Q20).
  const cvMetric = (where: string, metricId: string) => {
    const m = metrics.get(metricId);
    if (!m) add('error', where, `Unknown metric "${metricId}"`);
    else if (m.approved !== true)
      add(
        'error',
        where,
        `Metric "${metricId}" is not approved by Lea yet (CV only uses approved metrics)`,
      );
  };
  bundle.cv.projects.forEach((ref, i) => {
    const where = `cv.yaml › projects[${i}]`;
    const target = projectsBySlug.get(ref.slug);
    if (!target) add('error', where, `Unknown project "${ref.slug}"`);
    else if (target.hidden) add('error', where, `Project "${ref.slug}" is hidden`);
    ref.print.outcome.metrics.forEach((metricId, j) =>
      cvMetric(`${where}.print.outcome.metrics[${j}]`, metricId),
    );
  });
  bundle.cv.entries.forEach((entry, i) =>
    entry.outcome?.metrics.forEach((metricId, j) =>
      cvMetric(`cv.yaml › entries[${i}].outcome.metrics[${j}]`, metricId),
    ),
  );

  const approvedInternal = new Set(
    bundle.internalAssets.assets.filter((a) => a.approvedBy && a.approvedOn).map((a) => a.file),
  );

  for (const p of bundle.projects) {
    const file = `projects/${p.slug}.yaml`;
    // Metrics are required for projects with AI use, optional otherwise (Requirement 4.2).
    const usesAi = p.skills.includes(AI_SKILL);
    p.summary.metrics.forEach((metricId, i) =>
      usedMetric(`${file} › summary.metrics[${i}]`, metricId),
    );
    if (p.summary.metrics.length === 0 && usesAi) {
      add(
        'error',
        `${file} › summary.metrics`,
        `Projects with AI use need a metric (Requirement 4.2)`,
      );
    }
    p.takeaways.forEach((k, i) =>
      k.metrics.forEach((metricId, j) =>
        usedMetric(`${file} › takeaways[${i}].metrics[${j}]`, metricId),
      ),
    );
    // Project cards fill the figure slot with approved metrics, else cardFacts; without either
    // the card shows only pill, title and arrow (no metadata fallback, Lea 24.12.2026).
    const approvedMetric = p.summary.metrics.some((id) => metrics.get(id)?.approved === true);
    if (p.tier === 'earlier' && !approvedMetric && !p.cardFacts) {
      add(
        'warning',
        `${file} › cardFacts`,
        'The home card has no entries: add approved summary.metrics or cardFacts',
      );
    }

    if (!p.approved) add(strict, file, 'Case study texts are not approved by Lea yet');
    if (p.takeaways.length < 3)
      add(
        strict,
        `${file} › takeaways`,
        'Name three to four points under Impact & Learnings (Requirement 4.3)',
      );
    p.changes.forEach((c, index) => {
      if (!c.ownWork && !c.myPart) {
        add(
          strict,
          `${file} › changes[${index}].myPart`,
          'Say what Lea did herself, as opposed to the team (Requirement 4.3)',
        );
      }
    });
    for (const slug of p.related) {
      if (slug === p.slug) add('error', `${file} › related`, 'A project cannot link to itself');
      else if (!slugs.has(slug)) add('error', `${file} › related`, `Unknown project "${slug}"`);
    }

    for (const skillId of p.skills) {
      if (!skillIds.has(skillId)) add('error', `${file} › skills`, `Unknown skill "${skillId}"`);
    }

    if (p.skills.includes(AI_SKILL) && !p.changes.some((c) => c.aiUse)) {
      add(
        'error',
        `${file} › changes`,
        `Uses "${AI_SKILL}" but no change says what AI did and what Lea decided (aiUse, Requirement 2.7)`,
      );
    }

    for (const lang of ['de', 'en'] as const) {
      const words = proseWords(p, lang);
      if (words > WORDS_MAX) {
        add(
          'warning',
          file,
          `${words} words of prose in "${lang}", well above the guide of ~400 (more than ${WORDS_MAX}, Requirement 4.4)`,
        );
      } else if (words > WORDS_WARN) {
        add('warning', file, `${words} words of prose in "${lang}", aim for at most ~400`);
      }
    }

    // A dark video without a dark poster would start with the light still image.
    p.changes.forEach((c, index) => {
      if (c.visual?.kind === 'video' && c.visual.srcDark && !c.visual.posterDark) {
        add(
          'error',
          `${file} › changes[${index}].visual.posterDark`,
          'A video with srcDark needs a posterDark',
        );
      }
      // The same for video slides in a slideshow (Lea, 28.12.2026).
      if (c.visual?.kind === 'images') {
        c.visual.images.forEach((m, i) => {
          if ('kind' in m && m.kind === 'video' && m.srcDark && !m.posterDark) {
            add(
              'error',
              `${file} › changes[${index}].visual.images[${i}].posterDark`,
              'A video with srcDark needs a posterDark',
            );
          }
        });
      }
    });

    // The large entry image falls back to cardImage (Lea, 24.12.2026); without an alt text
    // it is decorative there, though it should name the motif.
    if (!p.heroImage && p.cardImage && !p.cardImage.alt) {
      add(
        'warning',
        `${file} › cardImage.alt`,
        'The case page shows cardImage as its entry image: add heroImage or cardImage.alt',
      );
    }
    // Project media, entry image, image and video visuals of the changes; each distinct file once.
    const mediaItems = [
      ...(p.heroImage
        ? [
            {
              internal: p.heroImage.internal,
              files: heroFiles(p.heroImage),
              where: `${file} › heroImage`,
            },
          ]
        : []),
      ...p.media.map((m, index) => ({
        internal: m.internal,
        files: mediaFiles(m),
        where: `${file} › media[${index}]`,
      })),
      // A slideshow is numbered over all its slides, animations included.
      ...p.changes.flatMap((c, index) =>
        c.visual?.kind === 'images'
          ? c.visual.images.flatMap((m, i) =>
              'kind' in m
                ? m.kind === 'video'
                  ? [
                      {
                        internal: m.internal,
                        files: videoFiles(m),
                        where: `${file} › changes[${index}].visual.images[${i}]`,
                      },
                    ]
                  : []
                : [
                    {
                      internal: m.internal,
                      files: mediaFiles(m),
                      where: `${file} › changes[${index}].visual.images[${i}]`,
                    },
                  ],
            )
          : c.visual?.kind === 'video'
            ? [
                {
                  internal: c.visual.internal,
                  files: videoFiles(c.visual),
                  where: `${file} › changes[${index}].visual`,
                },
              ]
            : visualMedia(c.visual).map((m) => ({
                internal: m.internal,
                files: mediaFiles(m),
                where: `${file} › changes[${index}].visual`,
              })),
      ),
    ];
    for (const { internal, files, where } of mediaItems) {
      if (!internal) continue;
      for (const media of files) {
        if (!approvedInternal.has(`${p.slug}/${media}`)) {
          add(
            strict,
            where,
            `Internal media "${p.slug}/${media}" is not approved in internal-assets.yaml (Requirement 11.3)`,
          );
        }
      }
    }
  }

  // LeAI answers: suggestions exist, a fallback exists, targets resolve, approval, length.
  const answers = new Map(bundle.leai.answers.map((a) => [a.id, a]));
  if (answers.size !== bundle.leai.answers.length) add('error', 'leai.yaml', 'Duplicate answer id');
  if (!answers.has(LEAI_UNKNOWN)) {
    add('error', 'leai.yaml', `An answer "${LEAI_UNKNOWN}" for unknown questions is required`);
  }
  for (const suggestion of bundle.leai.suggestions) {
    if (!answers.has(suggestion))
      add('error', 'leai.yaml › suggestions', `Unknown answer "${suggestion}"`);
    else if (answers.get(suggestion)?.outOfScope)
      add('error', 'leai.yaml › suggestions', `Out-of-scope answer "${suggestion}" as suggestion`);
  }
  // Topics: known, offerable questions; once there are topics, every offerable question has one.
  const topicIds = new Set(bundle.leai.topics.map((topic) => topic.id));
  if (topicIds.size !== bundle.leai.topics.length)
    add('error', 'leai.yaml › topics', 'Duplicate topic id');
  const inTopic = new Set<string>();
  for (const topic of bundle.leai.topics) {
    const where = `leai.yaml › topics › ${topic.id}`;
    for (const question of topic.questions) {
      if (!answers.has(question) || question === LEAI_UNKNOWN)
        add('error', where, `Unknown answer "${question}"`);
      else if (answers.get(question)?.outOfScope)
        add('error', where, `Out-of-scope answer "${question}" in a topic`);
      else if (inTopic.has(question))
        add('error', where, `Answer "${question}" is already in another topic`);
      inTopic.add(question);
    }
  }
  if (bundle.leai.topics.length > 0) {
    for (const a of bundle.leai.answers) {
      if (a.outOfScope || a.id === LEAI_UNKNOWN || inTopic.has(a.id)) continue;
      add('error', 'leai.yaml › topics', `Answer "${a.id}" belongs to no topic`);
    }
  }
  for (const a of bundle.leai.answers) {
    const where = `leai.yaml › ${a.id}`;
    if (!a.approved) add(strict, where, 'Answer is not approved by Lea yet');
    for (const followUp of a.followUps) {
      if (followUp === a.id) add('error', where, 'An answer cannot follow up on itself');
      else if (!answers.has(followUp) || followUp === LEAI_UNKNOWN) {
        add('error', where, `Unknown follow-up "${followUp}"`);
      } else if (answers.get(followUp)?.outOfScope) {
        add('error', where, `Out-of-scope answer "${followUp}" as follow-up`);
      }
    }
    for (const lang of ['de', 'en'] as const) {
      const sentences = a.answer[lang].split(/(?<=[.!?])\s+/).filter(Boolean).length;
      if (sentences > 3)
        add('error', where, `${sentences} sentences in "${lang}", at most 3 (Requirement 13.11)`);
    }
    const targets = a.links.flatMap((l) =>
      typeof l.target === 'string' ? [l.target] : [l.target.de, l.target.en],
    );
    for (const target of targets) {
      if (!target.startsWith('work:')) continue;
      const [slug = '', anchor = ''] = target.slice(5).split('#');
      if (!projectsBySlug.get(slug))
        add('error', where, `Link target "${target}" points to an unknown project`);
      else if (!(caseAnchors as readonly string[]).includes(anchor)) {
        add('error', where, `Link target "${target}" uses an unknown anchor`);
      }
    }
  }

  // Links, internal email addresses and placeholders anywhere in the content.
  const sources: [string, unknown][] = [
    ['profile.yaml', bundle.profile],
    ['cv.yaml', bundle.cv],
    ['skills.yaml', bundle.skills],
    ['metrics.yaml', bundle.metrics],
    ['leai.yaml', bundle.leai],
    ...bundle.projects.map((p): [string, unknown] => [`projects/${p.slug}.yaml`, p]),
  ];
  for (const [file, value] of sources) {
    let todos = 0;
    for (const [path, text] of strings(value, '')) {
      const where = `${file} › ${path}`;
      for (const url of text.match(URL_IN_TEXT) ?? []) {
        const reason = forbiddenUrlReason(url);
        if (reason)
          add('error', where, `Link to ${reason} is not allowed: ${url} (Requirement 11.1)`);
      }
      if (INTERNAL_EMAIL.test(text)) add('error', where, 'Internal email address is not allowed');
      if (TODO.test(text)) todos++;
      const buzz = text.match(BUZZWORD);
      if (buzz)
        add(
          'warning',
          where,
          `Wording "${buzz[2]}": say what happened instead (no buzzwords or superlatives)`,
        );
    }
    if (todos > 0) add(strict, file, `${todos} text(s) still contain a [TODO] placeholder`);
  }

  return issues;
}
