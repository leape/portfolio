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
    decision: {
      chose: t('We chose X'),
      because: t('because Y'),
      result: t('Result Z'),
      metric: 'm1',
    },
    facts: { project: t('P'), kind: t('K'), role: t('R'), period: t('2024'), team: t('T') },
    problem: { business: t('B'), user: t('U') },
    changes: [{ what: t('W'), decision: t('D'), constraint: t('C'), myPart: t('M') }],
    impact: { text: t('I'), metric: 'm1' },
    contribution: [t('Own part')],
    learned: t('Learned'),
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
          links: [{ label: t('L'), target: 'work:focus#decision' }],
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
      'db-ux-design-system',
      'working-with-ai',
      'aldi-sued-digital',
      'stihl',
      'riese-mueller',
    ]);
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
    const unknown = bundle({ projects: [project({ impact: { text: t('I'), metric: 'nope' } })] });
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
    const warn = bundle({ projects: [project({ impact: { text: long(385), metric: 'm1' } })] });
    expect(warnings(checkContent(warn, 'draft')).join()).toMatch(/aim for at most/);
    const tooLong = bundle({ projects: [project({ impact: { text: long(440), metric: 'm1' } })] });
    expect(errors(checkContent(tooLong, 'draft')).join()).toMatch(/maximum is 430/);
  });

  it('counts prose words per language', () => {
    expect(proseWords(project(), 'de')).toBe(19);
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

  it('requires metrics only for projects with AI use (Requirement 4.2)', () => {
    const noMetric = {
      decision: { chose: t('We chose X'), because: t('because Y'), result: t('Result Z') },
      impact: { text: t('I') },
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
    b.leai.answers[0]!.links = [{ label: t('L'), target: 'work:nowhere#decision' }];
    b.leai.answers[1]!.approved = false;
    const messages = errors(checkContent(b, 'release'));
    expect(messages).toContain('Unknown answer "missing"');
    expect(messages).toContain('4 sentences in "de", at most 3 (Requirement 13.11)');
    expect(messages).toContain('Link target "work:nowhere#decision" points to an unknown project');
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

  it('asks for my part per change and what Lea learned (Requirement 4.3)', () => {
    const b = bundle({
      projects: [
        project({
          learned: undefined,
          changes: [{ what: t('W'), decision: t('D'), constraint: t('C'), ownWork: false }],
        }),
      ],
    });
    const messages = errors(checkContent(b, 'release'));
    expect(messages).toContain('Add one or two sentences on what Lea learned (Requirement 4.3)');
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
