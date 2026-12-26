import { describe, expect, it } from 'vitest';
import { readContent } from '../../src/lib/content/load';
import {
  cvSkillGroups,
  metricText,
  printSkillLines,
  printTalks,
  projectRefs,
} from '../../src/lib/cv';

const { bundle } = readContent();
if (!bundle) throw new Error('Content does not load');
const labels = (group: ReturnType<typeof cvSkillGroups>[number]) =>
  group.fields.flatMap((field) => field.labels);

describe('CV derivations (CV questions, 23.12.2026)', () => {
  it('splits role skills and tools from the further ones (Q40)', () => {
    const [core, more] = cvSkillGroups(bundle.skills, 'de');
    expect(core!.id).toBe('core');
    expect(core!.fields.map((f) => f.id)).not.toContain('soft-skills');
    expect(labels(core!)).not.toContain('Sketch');
    expect(labels(core!)).toContain('HTML');
    expect(labels(more!)).toContain('Zusammenarbeit');
    expect(labels(more!)).toContain('Adobe Creative Cloud');
    expect(more!.fields.at(-1)!.id).toBe('soft-skills');
  });

  it('prints skills without drafts and soft skills (Q45, Q47)', () => {
    const text = printSkillLines(bundle.skills, 'de').join('\n');
    // Drafts ([TODO]) stay out; these three were drafts until Lea approved them (24.12.2026).
    for (const label of ['Research', 'Strategisches Denken', 'Mustererkennung']) {
      expect(text).toContain(label);
    }
    expect(text).not.toContain('[TODO');
    for (const skill of bundle.skills.fields.find((f) => f.id === 'soft-skills')!.skills) {
      expect(text).not.toContain(skill.label.de);
    }
    expect(text).toContain('Interaction Design und Motion');
    expect(text).toContain('HTML');
  });

  it('prints public talks only (Q35 B)', () => {
    const talks = printTalks(bundle.cv, 'de');
    expect(talks).toHaveLength(2);
    expect(talks.map((talk) => talk.event.de).join()).not.toContain('Ting Camp');
    expect(talks.map((talk) => talk.year)).toEqual(['2025', '2023']);
  });

  it('marks the savings figure as a projection', () => {
    const savings = bundle.metrics.find((m) => m.id === 'ds-savings')!;
    expect(metricText(savings, 'de')).toContain('Hochrechnung');
  });

  it('takes project titles from the case studies, chapters as one project', () => {
    const refs = projectRefs(bundle, 'de');
    // DB Design System: one project with two sub-points (Lea, 24.12.2026).
    expect(refs).toHaveLength(2);
    expect(refs[0]!.grouped).toBe(true);
    expect(refs[0]!.title).toBe('DB Design System');
    expect(refs[0]!.chapters.map((c) => c.title)).toEqual([
      'Das System: Skalierbare Konsistenz für alle digitalen Produkte',
      'Die KI-Werkzeuge: Gemeinsames Wissen für Menschen und KI',
    ]);
    expect(refs[0]!.chapters.map((c) => c.href)).toEqual([
      '/de/work/db-design-system/',
      '/de/work/working-with-ai/',
    ]);
    expect(refs[1]!.grouped).toBe(false);
    expect(refs[1]!.chapters[0]!.title).toMatch(/^STIHL direct: /);
    expect(refs[1]!.roleLine).toBe(
      'Senior Art Direction / Design Lead · STIHL (Agenturprojekt, Scholz & Volkmer)',
    );
    // No theme import figure in the CV (Lea, 24.12.2026).
    expect(refs[0]!.chapters[1]!.outcome).not.toContain('Theme-Import');
  });
  it('keeps Design Systems and Design Engineering with AI whole in the core group', () => {
    // Round 4 (Lea, 24.12.2026): two fields as before, not split between the groups.
    const [core, more] = cvSkillGroups(bundle.skills, 'de');
    const coreFields = core!.fields.map((f) => f.label);
    expect(coreFields.slice(0, 2)).toEqual(['Design Systems', 'Design Engineering mit KI']);
    for (const id of ['design-systems', 'design-engineering']) {
      expect(more!.fields.map((f) => f.id)).not.toContain(id);
    }
    const all = (id: string) =>
      bundle.skills.fields.find((f) => f.id === id)!.skills.map((s) => s.label.de);
    expect(core!.fields[0]!.labels).toEqual(all('design-systems'));
    expect(core!.fields[1]!.labels).toEqual(all('design-engineering'));
    expect(more!.fields.map((f) => f.id)).toEqual(['ux-ui', 'leadership', 'tools', 'soft-skills']);
    const lines = printSkillLines(bundle.skills, 'de');
    expect(lines[0]).toMatch(/^Design Systems: /);
    expect(lines[1]).toMatch(/^Design Engineering mit KI: /);
  });
});
