import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import {
  checkContent,
  forbiddenUrlReason,
  proseWords,
  type ContentBundle,
  type Issue,
} from '../../src/lib/content/checks';
import { readContent, validateContent } from '../../src/lib/content/load';
import contentChecks, { checkSources } from '../../src/integrations/content-checks';
import * as schema from '../../src/lib/content/schema';

const t = (text: string) => ({ de: text, en: text });
/** Copy of an object without one key. */
const without = (value: object, key: string) =>
  Object.fromEntries(Object.entries(value).filter(([k]) => k !== key));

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

  it('is release-ready: no TODOs, unapproved texts or unapproved metrics', () => {
    const issues = validateContent(undefined, 'release');
    expect(errors(issues)).toEqual([]);
  });

  it('has exactly the agreed projects in order', () => {
    const { bundle: content } = readContent();
    expect(content?.projects.map((p) => p.slug)).toEqual([
      'db-design-system',
      'working-with-ai',
      'stihl-direct',
    ]);
  });

  it('keeps hidden drafts out of the bundle', () => {
    // ALDI (22.12.2026) stays as a draft. STIHL Career and Riese & Müller were removed from
    // the repo and its history (Lea, 28.12.2026); nothing may point to them either.
    const hidden = ['aldi-sued-digital'];
    const removed = ['stihl-career', 'riese-mueller'];
    const { bundle: content } = readContent();
    for (const slug of removed) {
      expect(existsSync(`src/content/projects/${slug}.yaml`), slug).toBe(false);
    }
    for (const slug of hidden) {
      const draft = schema.project.parse(
        parse(readFileSync(`src/content/projects/${slug}.yaml`, 'utf8')),
      );
      expect(draft.hidden, slug).toBe(true);
      expect(content?.projects.map((p) => p.slug)).not.toContain(slug);
    }
    // Nothing visible points to a hidden draft: skills evidence, related projects, LeAI links.
    const refs = [
      ...(content?.skills.fields.flatMap((f) => f.skills.flatMap((s) => s.evidence)) ?? []),
      ...(content?.skills.tools.flatMap((g) => g.items.flatMap((i) => i.evidence)) ?? []),
      ...(content?.projects.flatMap((p) => p.related) ?? []),
      ...(content?.leai.answers.flatMap((a) =>
        a.links.flatMap((l) =>
          typeof l.target === 'string' ? [l.target] : [l.target.de, l.target.en],
        ),
      ) ?? []),
    ];
    for (const slug of [...hidden, ...removed]) {
      expect(
        refs.filter((ref) => ref.includes(slug)),
        slug,
      ).toEqual([]);
    }
  });

  it('reports no content-check issues for hidden drafts', () => {
    // The dev server logged "[TODO] placeholder" warnings for hidden drafts (23.12.2026).
    const hidden = ['aldi-sued-digital'];
    for (const mode of ['draft', 'release'] as const) {
      const where = validateContent(undefined, mode).map((i) => i.where);
      for (const slug of hidden) {
        expect(
          where.filter((w) => w.includes(`projects/${slug}.yaml`)),
          `${slug} (${mode})`,
        ).toEqual([]);
      }
    }
  });

  it('checks a draft with [TODO] only once it is no longer hidden', () => {
    const root = mkdtempSync(join(tmpdir(), 'portfolio-content-'));
    try {
      cpSync('src/content', root, { recursive: true });
      const file = join(root, 'projects', 'aldi-sued-digital.yaml');
      const draft = readFileSync(file, 'utf8');
      expect(draft).toMatch(/^hidden: true$/m);
      expect(draft).toContain('[TODO');
      const todo = (issues: Issue[]) =>
        issues.filter(
          (i) => i.where === 'projects/aldi-sued-digital.yaml' && /\[TODO\]/.test(i.message),
        );
      expect(todo(validateContent(root, 'draft'))).toEqual([]);
      writeFileSync(file, draft.replace(/^hidden: true$/m, 'hidden: false'));
      expect(todo(validateContent(root, 'draft')).length).toBe(1);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('has a file in src/assets/work for every image and video visual', () => {
    const { bundle: content } = readContent();
    for (const p of content?.projects ?? []) {
      for (const c of p.changes) {
        if (c.visual?.kind === 'video') {
          for (const file of schema.videoFiles(c.visual)) {
            expect(existsSync(`src/assets/work/${p.slug}/${file}`), `${p.slug}/${file}`).toBe(true);
          }
        }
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
      for (const file of p.heroImage ? schema.heroFiles(p.heroImage) : []) {
        expect(existsSync(`src/assets/work/${p.slug}/${file}`), `${p.slug}/${file}`).toBe(true);
      }
    }
  });
  it('gives the DB chapters and STIHL direct their own entry image', () => {
    const { bundle: content } = readContent();
    const bySlug = new Map(content?.projects.map((p) => [p.slug, p]));
    for (const slug of ['db-design-system', 'working-with-ai', 'stihl-direct']) {
      expect(schema.caseHero(bySlug.get(slug)!, 'de')?.source, slug).toBe('hero');
    }
    const stihl = schema.caseHero(bySlug.get('stihl-direct')!, 'en');
    expect(stihl?.alt).not.toBe('');
  });
});

describe('schemas', () => {
  it('requires both languages (Requirement 7.5)', () => {
    expect(schema.i18n.safeParse({ de: 'Hallo' }).success).toBe(false);
    expect(schema.i18n.safeParse({ de: 'Hallo', en: ' ' }).success).toBe(false);
  });

  it('shows projects unless they are hidden', () => {
    expect(project().hidden).toBe(false);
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

  it('accepts short videos with poster, alt text and caption; videoFiles lists all files', () => {
    const base = { what: t('W'), decision: t('D'), constraint: t('C'), myPart: t('M') };
    const parse = (visual: unknown) =>
      schema.project.safeParse({ ...project(), changes: [{ ...base, visual }] });
    const video = {
      kind: 'video',
      src: { de: 'clip-de.mp4', en: 'clip-en.mp4' },
      srcDark: 'clip-dark.webm',
      poster: 'clip.png',
      posterDark: 'clip-dark.png',
      alt: t('Alt'),
      caption: t('Caption'),
    };
    const result = parse(video);
    expect(result.success).toBe(true);
    const visual = result.data?.changes[0]?.visual;
    expect(visual?.kind).toBe('video');
    if (visual?.kind === 'video') {
      expect(schema.videoFiles(visual)).toEqual([
        'clip-de.mp4',
        'clip-en.mp4',
        'clip-dark.webm',
        'clip.png',
        'clip-dark.png',
      ]);
    }
    // Videos are no images: visualMedia skips them.
    expect(schema.visualMedia(visual)).toEqual([]);
    expect(parse({ ...video, src: 'clip.gif' }).success).toBe(false);
    expect(parse({ ...video, src: { de: 'clip.mp4' } }).success).toBe(false);
    expect(parse(without(video, 'poster')).success).toBe(false);
    expect(parse(without(video, 'alt')).success).toBe(false);
    expect(parse({ ...video, sound: true }).success).toBe(false);
  });

  it('accepts video slides in a slideshow; a video slide needs a poster', () => {
    const base = { what: t('W'), decision: t('D'), constraint: t('C'), myPart: t('M') };
    const parse = (visual: unknown) =>
      schema.project.safeParse({ ...project(), changes: [{ ...base, visual }] });
    const image = { src: 'a.png', alt: t('Alt'), caption: t('Caption') };
    const video = {
      kind: 'video',
      src: 'clip.mp4',
      poster: 'clip.png',
      alt: t('Alt'),
      caption: t('Caption'),
    };
    const result = parse({ kind: 'images', images: [image, video] });
    expect(result.success).toBe(true);
    const media = schema.visualMedia(result.data?.changes[0]?.visual);
    expect(media.map((m) => m.src)).toEqual(['a.png']);
    expect(parse({ kind: 'images', images: [image, without(video, 'poster')] }).success).toBe(
      false,
    );
  });
  it('defaults a video to autoplay without loop; both can be set per video', () => {
    const base = { what: t('W'), decision: t('D'), constraint: t('C'), myPart: t('M') };
    const parse = (visual: unknown) =>
      schema.project.safeParse({ ...project(), changes: [{ ...base, visual }] });
    const video = {
      kind: 'video',
      src: 'clip.webm',
      poster: 'clip.png',
      alt: t('Alt'),
      caption: t('Caption'),
    };
    const options = (visual: unknown) => {
      const v = parse(visual).data?.changes[0]?.visual;
      return v?.kind === 'video' ? { autoplay: v.autoplay, loop: v.loop } : undefined;
    };
    expect(options(video)).toEqual({ autoplay: true, loop: false });
    expect(options({ ...video, autoplay: false, loop: true })).toEqual({
      autoplay: false,
      loop: true,
    });
    expect(parse({ ...video, autoplay: 'no' }).success).toBe(false);
    expect(parse({ ...video, loop: 1 }).success).toBe(false);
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

  describe('CV references (Q20)', () => {
    const ref = (slug: string, metrics: string[] = []) => ({
      slug,
      responsibility: t('R'),
      print: { context: t('C'), activity: t('A'), outcome: { text: t('O'), metrics } },
    });
    const withCv = (cv: object) =>
      bundle({
        cv: schema.cv.parse({
          entries: [{ period: t('2022'), title: t('Lead'), organisation: 'DB', kind: 'work' }],
          ...cv,
        }),
      });

    it('accepts a reference to a visible project', () => {
      expect(errors(checkContent(withCv({ projects: [ref('focus', ['m1'])] }), 'release'))).toEqual(
        [],
      );
    });

    it('flags an unknown project slug', () => {
      expect(errors(checkContent(withCv({ projects: [ref('ghost')] }), 'draft'))).toContain(
        'Unknown project "ghost"',
      );
    });

    it('flags a hidden project', () => {
      const b = withCv({ projects: [ref('focus')] });
      b.projects = [project({ hidden: true })];
      expect(errors(checkContent(b, 'draft'))).toContain('Project "focus" is hidden');
    });

    it('flags unapproved metrics in a CV result even in draft mode', () => {
      const b = withCv({
        projects: [ref('focus', ['m1'])],
        entries: [
          {
            period: t('2022'),
            title: t('Lead'),
            organisation: 'DB',
            kind: 'work',
            outcome: { metrics: ['m1'] },
          },
        ],
      });
      b.metrics[0]!.approved = false;
      const messages = errors(checkContent(b, 'draft'));
      expect(messages.filter((m) => m.includes('CV only uses approved metrics'))).toHaveLength(2);
    });

    it('accepts an organisation in both languages', () => {
      const cv = schema.cv.parse({
        entries: [
          {
            period: t('2006'),
            title: t('Freelance'),
            organisation: { de: 'Selbstständig', en: 'Self-employed' },
            kind: 'freelance',
          },
        ],
      });
      expect(schema.orgText(cv.entries[0]!.organisation, 'en')).toBe('Self-employed');
    });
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

  it('requires approval for each file of an internal hero image', () => {
    const heroImage = {
      src: 'hero.png',
      mobile: { src: { de: 'hero-mobile-de.png', en: 'hero-mobile-en.png' } },
      alt: t('Alt'),
      internal: true,
    };
    const b = bundle({ projects: [project({ heroImage } as Partial<schema.Project>)] });
    const messages = errors(checkContent(b, 'release'));
    expect(messages).toHaveLength(3);
    expect(messages.join()).toMatch(/focus\/hero\.png/);
    b.internalAssets = {
      assets: ['focus/hero.png', 'focus/hero-mobile-de.png', 'focus/hero-mobile-en.png'].map(
        (file) => ({ file, origin: 'Figma', approvedBy: 'Lea' as const, approvedOn: '2026-12-24' }),
      ),
    };
    expect(checkContent(b, 'release')).toEqual([]);
  });
  it('warns when the entry image falls back to a card image without alt text', () => {
    const cardImage = { src: 'card.png' };
    const b = bundle({ projects: [project({ cardImage } as Partial<schema.Project>)] });
    expect(warnings(checkContent(b, 'draft')).join()).toMatch(/add heroImage or cardImage\.alt/);
    const withAlt = { ...cardImage, alt: t('Card') };
    b.projects = [project({ cardImage: withAlt } as Partial<schema.Project>)];
    expect(warnings(checkContent(b, 'draft')).join()).not.toMatch(/cardImage\.alt/);
  });
  it('shows heroImage, else cardImage, and never the file the first change already shows', () => {
    const heroImage = { src: { de: 'hero-de.png', en: 'hero-en.png' }, alt: t('Hero') };
    const cardImage = { src: 'card.png', srcDark: 'card-dark.png' };
    const change = { what: t('W'), decision: t('D'), constraint: t('C'), myPart: t('M') };
    const image = (src: string) => ({ src, alt: t('A'), caption: t('C') });
    const withVisual = (visual: object, extra: object) =>
      project({ ...extra, changes: [{ ...change, visual }] } as Partial<schema.Project>);
    expect(schema.caseHero(project(), 'de')).toBeUndefined();
    expect(
      schema.caseHero(project({ heroImage, cardImage } as Partial<schema.Project>), 'de'),
    ).toMatchObject({ source: 'hero', alt: 'Hero' });
    expect(schema.caseHero(project({ cardImage } as Partial<schema.Project>), 'de')).toMatchObject({
      source: 'card',
      alt: '',
    });
    // Same file in the first change's image or slideshow: left out.
    const single = { kind: 'image', ...image('card-dark.png') };
    expect(schema.caseHero(withVisual(single, { cardImage }), 'de')).toBeUndefined();
    const slides = { kind: 'images', images: [image('other.png'), image('hero-en.png')] };
    expect(schema.caseHero(withVisual(slides, { heroImage }), 'en')).toBeUndefined();
    // Only the file of the page language counts.
    expect(schema.caseHero(withVisual(slides, { heroImage }), 'de')?.source).toBe('hero');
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

  it('requires approval for each file of an internal video and a dark poster for a dark video', () => {
    const visual = {
      kind: 'video' as const,
      src: 'clip.webm',
      srcDark: 'clip-dark.webm',
      poster: 'clip.png',
      posterDark: 'clip-dark.png',
      alt: t('Alt'),
      caption: t('Caption'),
      internal: true,
    };
    const withVideo = (v: object) =>
      bundle({
        projects: [
          project({
            changes: [
              { what: t('W'), decision: t('D'), constraint: t('C'), myPart: t('M'), visual: v },
            ],
          } as Partial<schema.Project>),
        ],
      });
    const b = withVideo(visual);
    expect(errors(checkContent(b, 'release'))).toHaveLength(4);
    b.internalAssets = {
      assets: ['clip.webm', 'clip-dark.webm', 'clip.png', 'clip-dark.png'].map((file) => ({
        file: `focus/${file}`,
        origin: 'Screen recording',
        approvedBy: 'Lea' as const,
        approvedOn: '2026-12-23',
      })),
    };
    expect(checkContent(b, 'release')).toEqual([]);
    expect(
      errors(
        checkContent(withVideo({ ...without(visual, 'posterDark'), internal: false }), 'draft'),
      ),
    ).toEqual(['A video with srcDark needs a posterDark']);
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

    // Out-of-scope answers are never offered (catalogue Nr. 43).
    const oos = bundle();
    oos.leai.answers[0]!.outOfScope = true;
    oos.leai.answers[1]!.followUps = ['focus'];
    const oosMessages = errors(checkContent(oos, 'draft'));
    expect(oosMessages).toContain('Out-of-scope answer "focus" as suggestion');
    expect(oosMessages).toContain('Out-of-scope answer "focus" as follow-up');
    // External targets only on the public DB UX Design System (R3.4, R4.7).
    const target = schema.leai.shape.answers.element.shape.links.unwrap().element.shape.target;
    expect(target.safeParse('https://design-system.deutschebahn.com/themebuilder/').success).toBe(
      true,
    );
    expect(
      target.safeParse({
        de: 'https://design-system.deutschebahn.com/de/dokumentation/',
        en: 'https://github.com/db-ux-design-system/core-web',
      }).success,
    ).toBe(true);
    expect(target.safeParse('https://example.com/').success).toBe(false);
    expect(target.safeParse('https://www.figma.com/design/abc/x').success).toBe(false);
    // Topics ("Alle Themen") list known, offerable questions and leave none out.
    const topics = bundle();
    const [first] = topics.leai.answers.filter((a) => a.id !== 'unknown');
    const second = { ...first!, id: 'second' };
    topics.leai.answers.push(second);
    topics.leai.topics = [
      { id: 'a', label: t('A'), questions: [first!.id, 'ghost'] },
      { id: 'a', label: t('B'), questions: [first!.id] },
    ];
    const topicMessages = errors(checkContent(topics, 'draft'));
    expect(topicMessages).toContain('Duplicate topic id');
    expect(topicMessages).toContain('Unknown answer "ghost"');
    expect(topicMessages).toContain(`Answer "${first!.id}" is already in another topic`);
    expect(topicMessages).toContain('Answer "second" belongs to no topic');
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
  describe('card facts of project cards (Lea, 24.12.2026)', () => {
    const earlier = (overrides: Partial<schema.Project> = {}) =>
      project({
        slug: 'earlier',
        tier: 'earlier',
        order: 2,
        summary: { text: t('S'), metrics: [] },
        ...overrides,
      });
    const card = (value: string, label: string) => ({ value: t(value), label: t(label) });
    const noEntries = 'The home card has no entries: add approved summary.metrics or cardFacts';
    it('allows one to three entries with value and label in both languages', () => {
      expect(earlier({ cardFacts: [card('V', 'L')] }).cardFacts).toHaveLength(1);
      expect(() => earlier({ cardFacts: [] })).toThrow();
      expect(() =>
        earlier({ cardFacts: Array.from({ length: 4 }, () => card('V', 'L')) }),
      ).toThrow();
      expect(() =>
        earlier({ cardFacts: [{ value: t('V'), label: { de: 'L' } } as never] }),
      ).toThrow();
    });
    it('checks card facts for buzzwords and [TODO] like other texts', () => {
      const b = bundle({
        projects: [project(), earlier({ cardFacts: [card('[TODO] later', 'A seamless system')] })],
      });
      expect(warnings(checkContent(b, 'draft')).join('\n')).toMatch(/seamless/);
      expect(errors(checkContent(b, 'release')).join()).toMatch(/TODO/);
    });
    it('follows the approval of the case study texts', () => {
      const b = bundle({
        projects: [project(), earlier({ approved: false, cardFacts: [card('V', 'L')] })],
      });
      expect(errors(checkContent(b, 'release'))).toContain(
        'Case study texts are not approved by Lea yet',
      );
    });
    it('warns when a visible project card has neither approved metrics nor card facts', () => {
      const empty = bundle({ projects: [project(), earlier()] });
      expect(warnings(checkContent(empty, 'release'))).toContain(noEntries);
      expect(errors(checkContent(empty, 'release'))).not.toContain(noEntries);
      const withFacts = bundle({ projects: [project(), earlier({ cardFacts: [card('V', 'L')] })] });
      expect(warnings(checkContent(withFacts, 'release'))).not.toContain(noEntries);
      const withMetric = bundle({
        projects: [project(), earlier({ summary: { text: t('S'), metrics: ['m1'] } })],
      });
      expect(warnings(checkContent(withMetric, 'release'))).not.toContain(noEntries);
      const unapproved = bundle({
        projects: [project(), earlier({ summary: { text: t('S'), metrics: ['m1'] } })],
      });
      unapproved.metrics[0]!.approved = false;
      expect(warnings(checkContent(unapproved, 'draft'))).toContain(noEntries);
    });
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

describe('content-checks integration', () => {
  it('restarts the dev server when the check code changes', async () => {
    const watched: string[] = [];
    const logger = { info: () => {}, warn: () => {}, error: () => {} };
    const setup = contentChecks().hooks['astro:config:setup'] as unknown as (options: {
      command: string;
      logger: typeof logger;
      addWatchFile: (path: string) => void;
    }) => void;
    setup({ command: 'dev', logger, addWatchFile: (path) => watched.push(path) });
    expect(watched).toEqual(checkSources);
    for (const name of ['load.ts', 'checks.ts', 'schema.ts', 'content-checks.ts']) {
      expect(watched.some((path) => path.endsWith(name))).toBe(true);
    }
    for (const path of watched) expect(existsSync(path), path).toBe(true);
  });
});
