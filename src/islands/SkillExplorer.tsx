import { useEffect, useId, useState } from 'react';
import { SegmentedControl } from '@leape/design-system/ui/segmented-control';

export type ExplorerSkill = { id: string; label: string; context: string; href: string };
export type ExplorerField = { id: string; label: string; skills: ExplorerSkill[] };

type Props = {
  fields: ExplorerField[];
  labels: {
    view: string;
    cards: string;
    tokens: string;
    evidence: string;
    pick: string;
  };
};

/**
 * Skills with context (Input Lea 20.12.2026). Picking a skill shows one sentence on where
 * and how Lea used it, plus a link to the evidence. A second view shows the same skills as
 * design tokens (lea.tokens.json, DTCG-like): knowledge structured for people and machines.
 * Without JavaScript the server render lists every skill with its context.
 */
export default function SkillExplorer({ fields, labels }: Props) {
  const [hydrated, setHydrated] = useState(false);
  const [view, setView] = useState<'cards' | 'tokens'>('cards');
  const first = fields[0]?.skills[0]?.id ?? '';
  const [selected, setSelected] = useState(first);
  const detailId = useId();

  useEffect(() => setHydrated(true), []);

  const all = fields.flatMap((f) => f.skills.map((s) => ({ ...s, field: f.label })));
  const current = all.find((s) => s.id === selected) ?? all[0];

  if (!hydrated) {
    return (
      <dl className="skills-static">
        {fields.map((field) => (
          <div key={field.id}>
            <dt>{field.label}</dt>
            {field.skills.map((skill) => (
              <dd key={skill.id}>
                <a href={skill.href}>{skill.label}</a>: {skill.context}
              </dd>
            ))}
          </div>
        ))}
      </dl>
    );
  }

  const tokens = {
    lea: Object.fromEntries(
      fields.map((field) => [
        field.id,
        Object.fromEntries(
          field.skills.map((skill) => [
            skill.id,
            { $type: 'skill', $value: skill.context, $extensions: { evidence: skill.href } },
          ]),
        ),
      ]),
    ),
  };

  return (
    <div className="skills">
      <SegmentedControl
        className="skills__view"
        aria-label={labels.view}
        items={[
          { value: 'cards', label: labels.cards },
          { value: 'tokens', label: labels.tokens },
        ]}
        value={view}
        onValueChange={(value) => setView(value as 'cards' | 'tokens')}
      />

      {view === 'cards' ? (
        <div className="skills__explorer">
          <div className="skills__fields">
            {fields.map((field) => (
              <div className="skills__field" key={field.id}>
                <h3 className="skills__field-title">{field.label}</h3>
                <ul className="skills__chips" role="list">
                  {field.skills.map((skill) => (
                    <li key={skill.id}>
                      <button
                        type="button"
                        className="skill-chip"
                        aria-pressed={skill.id === current?.id}
                        aria-controls={detailId}
                        onClick={() => setSelected(skill.id)}
                      >
                        {skill.label}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="skills__detail" id={detailId} aria-live="polite">
            {current ? (
              <>
                <p className="skills__detail-field">{current.field}</p>
                <p className="skills__detail-title">{current.label}</p>
                <p className="skills__detail-text">{current.context}</p>
                <a className="skills__detail-link" href={current.href}>
                  {labels.evidence} →
                </a>
              </>
            ) : (
              <p>{labels.pick}</p>
            )}
          </div>
        </div>
      ) : (
        <pre className="skills__tokens" tabIndex={0} aria-label="lea.tokens.json">
          <code>{JSON.stringify(tokens, null, 2)}</code>
        </pre>
      )}
    </div>
  );
}
