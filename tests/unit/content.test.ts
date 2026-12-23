import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  checkContent,
  forbiddenUrlReason,
  proseWords,
  type ContentBundle,
  type Issue,
} from '../../src/lib/content/checks';
import { readContent, validateContent } from '../../src/lib/content/load';
import * as schema from '../../src/lib/content/schema';

const t = (text: string) => ({ de: text, en: text });

function project(overrides: Partial<schema.Project> = {}): schema.Project {
  return schema.project.parse({
    slug: 'focus',
    tier: 'focus',
    order: 1,
    chapterTitle: t('The system'),
    title: t('Title'),
    oneLiner: t('One line'),
    summary: { text: t('Project, role and task'), metrics: ['m1'] },
    facts: { project: t('P'), kind: t('K'), role: t('R'), period: t('2024'), team: t('T') },
    problem: { business: t('B'), user: t('U') },
    changes: [{ what: t('W'), decision: t('D'), constraint: t('C'), myPart: t('M') }],
    takeaways: [
      { thesis: t('T1'), impact: t('I1'), metrics: ['m1'] },
      { thesis: t('T2'), impact: t('I2'), metrics: [] },
      { thesis: t('T3'), impact: t('I3'), metrics: [] },
    ],
    skills: ['s1'],
    approved: true,
    ...overrides,
  });
}

function bundle(overrides: Partial<ContentBundle> = {}): ContentBundle {
  return {
    profile: schema.profile.parse({
      name: 'Lea',
      role: t('Role'),
      hero: t('Hero'),
      subline: t('Subline'),
      about: t('About'),
      targetRole: t('Target'),
      contact: { email: 'hallo@lea-perchermeier.de' },
    }),
    cv: schema.cv.parse({
      entries: [{ period: t('2022'), title: t('Lead'), organisation: 'DB', kind: 'work' }],
    }),
    skills: schema.skills.parse({
      fields: [
        {
          id: 'f1',
          label: t('Field'),
          skills: [
            { id: 's1', label: t('S1'), synonyms: { de: [], en: [] }, evidence: ['focus#changes'] },
          ],
        },
      ],
      tools: [{ category: 'design', items: [{ id: 'figma', label: 'Figma', evidence: [] }] }],
    }),
    metrics: [
      schema.metric.parse({
        id: 'm1',
        value: '50+',
        label: t('products'),
        source: t('Figma'),
        asOf: '2026-12',
        approved: true,
      }),
    ],
    projects: [project()],
    internalAssets: { assets: [] },
    leai: schema.leai.parse({
      suggestions: ['focus'],
      answers: [
        {
          id: 'focus',
          question: t('Q'),
          answer: t('One. Two.'),
          links: [{ label: t('L'), target: 'work:focus#summary' }],
          approved: true,
        },
        { id: 'unknown', question: t('Q'), answer: t('Not yet.'), approved: true },
      ],
    }),
    ...overrides,
  };
}

const errors = (issues: Issue[]) => issues.filter((i) => i.level === 'error').map((i) => i.message);
const warnings = (issues: Issue[]) =>
  issues.filter((i) => i.level === 'warning').map((i) => i.message);

describe('real content in src/content', () => {
  it('passes schemas and checks in draft mode', () => {
    const issues = validateContent(undefined, 'draft');
    expect(errors(issues)).toEqual([]);
  });

  it('is not release-ready while TODOs and unapproved metrics remain', () => {
    const issues = validateContent(undefined, 'release');
    expect(errors(issues).length).toBeGreaterThan(0);
  });

  it('has exactly the agreed projects in order', () => {
    const { bundle: content } = readContent();
    expect(content?.projects.map((p) => p.slug)).toEqual([
      'db-design-system',
      'working-with-ai',
      'aldi-sued-digital',
      'stihl',
      'riese-mueller',
    ]);
  });

  it('has a file in src/assets/work for every image visual', () => {
    const { bundle: content } = readContent();
    for (const p of content?.projects ?? []) {
      for (const c of p.changes) {
        for (const m of schema.visualMedia(c.visual)) {
          const files = schema.mediaFiles(m);
          for (const file of files) {
            expect(existsSync(`src/assets/work/${p.slug}/${file}`), `${p.slug}/${file}`).toBe(true);
          }
        }
      }
      const card = p.cardImage
        ? [p.cardImage, ...(p.cardImage.mobile ? [p.cardImage.mobile] : [])]
        : [];
      for (const file of card.flatMap((m) => schema.mediaFiles(m))) {
        expect(existsSync(`src/assets/work/${p.slug}/${file}`), `${p.slug}/${file}`).toBe(true);
      }
    }
  });
});

describe('schemas', () => {
  it('requires both languages (Requirement 7.5)', () => {
    expect(schema.i18n.safeParse({ de: 'Hallo' }).success).toBe(false);
    expect(schema.i18n.safeParse({ de: 'Hallo', en: ' ' }).success).toBe(false);
  });

  it('allows 1 to 3 changes (Requirement 4.3)', () => {
    const change = { what: t('W'), decision: t('D'), constraint: t('C') };
    expect(() => project({ changes: [] })).toThrow();
    expect(() =>
      project({ changes: [change, change, change, change] as schema.Project['changes'] }),
    ).toThrow();
  });

  it('requires "supports" for main projects (Requirement 2.2)', () => {
    expect(() => project({ tier: 'main' })).toThrow(/support the focus project/);
    expect(() => project({ tier: 'main', supports: t('Supports') })).not.toThrow();
  });

  it('rejects unknown fields', () => {
    expect(
      schema.metric.safeParse({
        id: 'm',
        value: '1',
        label: t('l'),
        source: t('s'),
        asOf: '2026-12',
        typo: 1,
      }).success,
    ).toBe(false);
  });

  it('accepts playground and image visuals on changes', () => {
    const base = { what: t('W'), decision: t('D'), constraint: t('C'), myPart: t('M') };
    const withVisual = (visual: unknown) =>
      schema.project.safeParse({ ...project(), changes: [{ ...base, visual }] }).success;
    expect(
      withVisual({ kind: 'playground', id: 'adaptive-foundation', caption: t('Caption') }),
    ).toBe(true);
    expect(withVisual({ kind: 'playground', id: 'knowledge-base', caption: t('Caption') })).toBe(
      true,
    );
    expect(
      withVisual({
        kind: 'image',
        src: { de: 'docs-de.png', en: 'docs-en.png' },
        alt: t('Alt'),
        caption: t('Caption'),
      }),
    ).toBe(true);
    const image = (src: string) => ({ src, alt: t('Alt'), caption: t('Caption') });
    expect(withVisual({ kind: 'images', images: [image('a.png'), image('b.png')] })).toBe(true);
    expect(
      withVisual({ kind: 'images', images: [image('a.png'), image('b.png')], caption: t('C') }),
    ).toBe(true);
    expect(withVisual({ kind: 'images', images: [image('a.png')] })).toBe(false);
    expect(
      withVisual({ kind: 'images', images: [{ src: 'a.png', alt: t('Alt') }, image('b')] }),
    ).toBe(false);
    expect(withVisual({ kind: 'playground', id: 'unknown', caption: t('Caption') })).toBe(false);
    expect(
      withVisual({ kind: 'playground', id: 'button-props', caption: t('Caption'), typo: 1 }),
    ).toBe(false);
    expect(
      withVisual({ kind: 'image', src: 'a.png', alt: t('Alt'), caption: t('C'), typo: 1 }),
    ).toBe(false);
  });

  it('accepts animation slides in a slideshow; visualMedia skips them', () => {
    const base = { what: t('W'), decision: t('D'), constraint: t('C'), myPart: t('M') };
    const parse = (visual: unknown) =>
      schema.project.safeParse({ ...project(), changes: [{ ...base, visual }] });
    const animation = {
      kind: 'animation',
      id: 'design-review',
      alt: t('Alt'),
      caption: t('Caption'),
    };
    const image = { src: 'a.png', alt: t('Alt'), caption: t('Caption') };
    const result = parse({ kind: 'images', images: [animation, image] });
    expect(result.success).toBe(true);
    expect(
      parse({ kind: 'images', images: [{ ...animation, id: 'unknown' }, image] }).success,
    ).toBe(false);
    expect(parse({ kind: 'images', images: [{ ...animation, src: 'b.png' }, image] }).success).toBe(
      false,
    );
    const media = schema.visualMedia(result.data?.changes[0]?.visual);
    expect(media).toHaveLength(1);
    expect(media[0]?.src).toBe('a.png');
  });

  it('accepts only https links', () => {
    expect(() =>
      project({
        facts: {
          project: t('P'),
          kind: t('K'),
          role: t('R'),
          period: t('1'),
          team: t('T'),
          links: [{ label: t('L'), href: 'http://example.com' }],
        },
      }),
    ).toThrow();
  });
});

describe('checks', () => {
  it('passes a valid bundle', () => {
    expect(checkContent(bundle(), 'release')).toEqual([]);
  });

  it('needs exactly one focus project', () => {
    const two = bundle({ projects: [project(), project({ slug: 'other', order: 2 })] });
    expect(errors(checkContent(two, 'draft'))).toContain(
      'Exactly one focus project is required, found 2',
    );
  });

  it('flags unknown and unapproved metrics (Requirement 6.3)', () => {
    const unknown = bundle({
      projects: [project({ summary: { text: t('S'), metrics: ['nope'] } })],
    });
    expect(errors(checkContent(unknown, 'draft'))).toContain('Unknown metric "nope"');

    const unapproved = bundle();
    unapproved.metrics[0]!.approved = false;
    expect(warnings(checkContent(unapproved, 'draft'))).toContain(
      'Metric "m1" is not approved by Lea yet',
    );
    expect(errors(checkContent(unapproved, 'release'))).toContain(
      'Metric "m1" is not approved by Lea yet',
    );
  });

  it('flags evidence that points nowhere (Requirement 5.5)', () => {
    const b = bundle();
    b.skills.fields[0]!.skills[0]!.evidence = [
      'missing#changes',
      'focus#nowhere',
      'focus#change-2',
    ];
    const messages = errors(checkContent(b, 'draft'));
    expect(messages).toContain('Evidence "missing#changes" points to an unknown project');
    expect(messages).toContain('Evidence "focus#nowhere" uses an unknown anchor');
    expect(messages).toContain('Evidence "focus#change-2": "focus" has only 1 changes');
  });

  it('flags unknown skills on projects', () => {
    const b = bundle({ projects: [project({ skills: ['s1', 'ghost'] })] });
    expect(errors(checkContent(b, 'draft'))).toContain('Unknown skill "ghost"');
  });

  it('requires aiUse when a project uses AI (Requirement 2.7)', () => {
    const b = bundle();
    b.skills.fields[0]!.skills.push({
      id: 'ai-workflows',
      label: t('AI'),
      synonyms: { de: [], en: [] },
      evidence: ['focus#changes'],
    });
    b.projects = [project({ skills: ['ai-workflows'] })];
    expect(errors(checkContent(b, 'draft')).join()).toMatch(/aiUse/);
  });

  it('limits prose to about 300 words (Requirement 4.4)', () => {
    const long = (n: number) => t(Array.from({ length: n }, () => 'word').join(' '));
    const warn = bundle({
      projects: [project({ problem: { business: long(385), user: t('U') } })],
    });
    expect(warnings(checkContent(warn, 'draft')).join()).toMatch(/aim for at most/);
    const tooLong = bundle({
      projects: [project({ problem: { business: long(460), user: t('U') } })],
    });
    // The word count is a guide only: never an error, a clearer warning above WORDS_MAX.
    expect(errors(checkContent(tooLong, 'draft'))).toEqual([]);
    expect(warnings(checkContent(tooLong, 'draft')).join()).toMatch(/more than 450/);
  });

  it('counts prose words per language', () => {
    // Summary text (4 words); three takeaways with thesis and impact (6 words).
    expect(proseWords(project(), 'de')).toBe(18);
  });

  it('rejects internal links and email addresses (Requirement 11.1)', () => {
    const b = bundle({
      projects: [
        project({
          oneLiner: { de: 'Siehe https://dbsw.sharepoint.com/x', en: 'Mail max@deutschebahn.com' },
        }),
      ],
    });
    const messages = errors(checkContent(b, 'draft')).join('\n');
    expect(messages).toMatch(/SharePoint/);
    expect(messages).toMatch(/Internal email address/);
  });

  it('knows which hosts are forbidden', () => {
    expect(forbiddenUrlReason('https://git.tech.rz.db.de/x')).toBe('internal DB domain');
    expect(forbiddenUrlReason('https://gitlab.com/x')).toBe('GitLab');
    expect(forbiddenUrlReason('https://teams.microsoft.com/l/x')).toBe('Microsoft Teams');
    expect(forbiddenUrlReason('https://www.figma.com/design/abc/File')).toMatch(/Figma/);
    expect(forbiddenUrlReason('https://www.figma.com/community/plugin/123')).toBeUndefined();
    expect(forbiddenUrlReason('https://www.figma.com/proto/abc/Flow')).toMatch(/Figma/);
    expect(
      forbiddenUrlReason(
        'https://friends.figma.com/events/details/figma-frankfurt-presents-special-event-into-design-systems/',
      ),
    ).toBeUndefined();
    expect(forbiddenUrlReason('https://github.com/db-ux-design-system/core-web')).toBeUndefined();
    expect(forbiddenUrlReason('https://design-system.deutschebahn.com/')).toBeUndefined();
  });

  it('requires approval for internal media (Requirement 11.3)', () => {
    const media = [{ src: 'shot.png', alt: t('Alt'), caption: t('Caption'), internal: true }];
    const b = bundle({ projects: [project({ media })] });
    expect(errors(checkContent(b, 'release')).join()).toMatch(
      /not approved in internal-assets.yaml/,
    );
    b.internalAssets = {
      assets: [
        { file: 'focus/shot.png', origin: 'Figma', approvedBy: 'Lea', approvedOn: '2026-12-20' },
      ],
    };
    expect(checkContent(b, 'release')).toEqual([]);
  });

  it('requires approval for each file of an internal image visual', () => {
    const visual = {
      kind: 'image' as const,
      src: { de: 'shot-de.png', en: 'shot-en.png' },
      alt: t('Alt'),
      caption: t('Caption'),
      internal: true,
    };
    const changes = [
      { what: t('W'), decision: t('D'), constraint: t('C'), myPart: t('M'), visual },
    ];
    const b = bundle({ projects: [project({ changes } as Partial<schema.Project>)] });
    const approve = (file: string) => ({
      file,
      origin: 'Figma',
      approvedBy: 'Lea' as const,
      approvedOn: '2026-12-20',
    });
    const messages = errors(checkContent(b, 'release'));
    expect(messages).toHaveLength(2);
    expect(messages.join()).toMatch(/focus\/shot-de\.png.*focus\/shot-en\.png/);
    b.internalAssets = { assets: [approve('focus/shot-de.png')] };
    expect(errors(checkContent(b, 'release'))).toHaveLength(1);
    b.internalAssets = { assets: [approve('focus/shot-de.png'), approve('focus/shot-en.png')] };
    expect(checkContent(b, 'release')).toEqual([]);
  });

  it('requires metrics only for projects with AI use (Requirement 4.2)', () => {
    const noMetric = {
      summary: { text: t('Project, role and task'), metrics: [] },
      takeaways: [
        { thesis: t('T1'), impact: t('I1'), metrics: [] },
        { thesis: t('T2'), impact: t('I2'), metrics: [] },
        { thesis: t('T3'), impact: t('I3'), metrics: [] },
      ],
    };
    expect(checkContent(bundle({ projects: [project(noMetric)] }), 'release')).toEqual([]);

    const b = bundle();
    b.skills.fields[0]!.skills.push({
      id: 'ai-workflows',
      label: t('AI'),
      synonyms: { de: [], en: [] },
      evidence: ['focus#changes'],
    });
    const change = {
      what: t('W'),
      decision: t('D'),
      constraint: t('C'),
      aiUse: t('AI'),
      ownWork: false,
    };
    b.projects = [project({ ...noMetric, skills: ['ai-workflows'], changes: [change] })];
    expect(errors(checkContent(b, 'draft'))).toContain(
      'Projects with AI use need a metric (Requirement 4.2)',
    );
  });

  it('checks LeAI answers (Requirement 13)', () => {
    const b = bundle();
    b.leai.suggestions.push('missing');
    b.leai.answers[0]!.answer = t('One. Two. Three. Four.');
    b.leai.answers[0]!.links = [{ label: t('L'), target: 'work:nowhere#summary' }];
    b.leai.answers[1]!.approved = false;
    const messages = errors(checkContent(b, 'release'));
    expect(messages).toContain('Unknown answer "missing"');
    expect(messages).toContain('4 sentences in "de", at most 3 (Requirement 13.11)');
    expect(messages).toContain('Link target "work:nowhere#summary" points to an unknown project');
    expect(messages).toContain('Answer is not approved by Lea yet');

    const noFallback = bundle();
    noFallback.leai.answers = noFallback.leai.answers.filter((a) => a.id !== 'unknown');
    expect(errors(checkContent(noFallback, 'draft'))).toContain(
      'An answer "unknown" for unknown questions is required',
    );
  });

  it('checks cross-links and approval of case studies', () => {
    const b = bundle({ projects: [project({ related: ['focus', 'ghost'], approved: false })] });
    const messages = errors(checkContent(b, 'release'));
    expect(messages).toContain('A project cannot link to itself');
    expect(messages).toContain('Unknown project "ghost"');
    expect(messages).toContain('Case study texts are not approved by Lea yet');
  });

  it('chapters need a title and must belong to the focus project', () => {
    expect(() => project({ chapterTitle: undefined })).toThrow(/chapterTitle/);
    expect(() => project({ slug: 'ch', tier: 'chapter', chapterTitle: t('AI') })).toThrow(
      /chapterOf/,
    );
    const b = bundle({
      projects: [
        project(),
        project({
          slug: 'ch',
          order: 2,
          tier: 'chapter',
          chapterOf: 'other',
          chapterTitle: t('AI'),
        }),
      ],
    });
    expect(errors(checkContent(b, 'draft'))).toContain(
      'A chapter must belong to the focus project',
    );
  });

  it('asks for my part per change and three to four takeaways (Requirement 4.3)', () => {
    const b = bundle({
      projects: [
        project({
          takeaways: [{ thesis: t('T'), impact: t('I'), metrics: [] }],
          changes: [{ what: t('W'), decision: t('D'), constraint: t('C'), ownWork: false }],
        }),
      ],
    });
    const messages = errors(checkContent(b, 'release'));
    expect(messages).toContain(
      'Name three to four points under Impact & Learnings (Requirement 4.3)',
    );
    expect(messages).toContain(
      'Say what Lea did herself, as opposed to the team (Requirement 4.3)',
    );
  });

  it('warns about buzzwords and superlatives', () => {
    const b = bundle({
      projects: [
        project({ oneLiner: { de: 'Ein innovatives System', en: 'A world-class system' } }),
      ],
    });
    const found = warnings(checkContent(b, 'release')).join('\n');
    expect(found).toMatch(/innovatives/);
    expect(found).toMatch(/world-class/);
    expect(errors(checkContent(b, 'release'))).toEqual([]);
  });

  it('treats [TODO] as a warning in draft and an error in release', () => {
    const b = bundle({ projects: [project({ oneLiner: t('[TODO] later') })] });
    expect(warnings(checkContent(b, 'draft')).join()).toMatch(/TODO/);
    expect(errors(checkContent(b, 'release')).join()).toMatch(/TODO/);
  });
});

describe('knowledge excerpt', () => {
  type Guideline = { headline: string; text: string; do?: string; dont?: string };
  type Excerpt = {
    components: {
      id: string;
      human: Record<'de' | 'en', { description: string; guidelines: Guideline[] }>;
      ai: { properties: { code: string; figma: string }[]; rules: string[] };
    }[];
  };
  const file = new URL('../../src/islands/knowledge/kdb-excerpt.generated.json', import.meta.url);
  const excerpt = JSON.parse(readFileSync(file, 'utf8')) as Excerpt;

  it('has Button, Accordion and Dialog with texts for people in de and en', () => {
    expect(excerpt.components.map((c) => c.id)).toEqual(['button', 'accordion', 'dialog']);
    for (const c of excerpt.components) {
      for (const locale of ['de', 'en'] as const) {
        expect(c.human[locale].description).toBeTruthy();
        expect(c.human[locale].guidelines).toHaveLength(3);
        for (const g of c.human[locale].guidelines) {
          expect(g.headline).toBeTruthy();
          expect(g.text).toBeTruthy();
        }
      }
    }
  });

  it('has properties with code and Figma names and the rules for AI', () => {
    for (const c of excerpt.components) {
      const mapped = c.ai.properties.filter((p) => p.code && p.figma);
      expect(mapped.length).toBeGreaterThanOrEqual(3);
      expect(c.ai.rules.length).toBeGreaterThanOrEqual(3);
      for (const rule of c.ai.rules) expect(rule).not.toMatch(/\]\(|\*\*/);
    }
  });

  it('contains no Figma ids', () => {
    const keys: string[] = [];
    const walk = (value: unknown) => {
      if (Array.isArray(value)) value.forEach(walk);
      else if (value && typeof value === 'object') {
        for (const [k, v] of Object.entries(value)) {
          keys.push(k);
          walk(v);
        }
      }
    };
    walk(excerpt);
    expect(keys).not.toContain('figmaNodeId');
    expect(keys).not.toContain('figmaFileKey');
  });
});
