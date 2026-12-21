import { useEffect, useId, useState } from 'react';

/** A skill or a core tool. Without evidence, href is empty and no link is shown. */
export type ExplorerSkill = { id: string; label: string; context: string; href: string };
export type ExplorerField = { id: string; label: string; skills: ExplorerSkill[] };

type Props = {
  fields: ExplorerField[];
  labels: {
    evidence: string;
    pick: string;
  };
};

/**
 * Skills and core tools with context (Input Lea 20.12.2026). Picking one shows where and
 * how Lea used it, plus a link to the project section that shows it. Without JavaScript the
 * server render lists every entry with its context.
 */
export default function SkillExplorer({ fields, labels }: Props) {
  const [hydrated, setHydrated] = useState(false);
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
                {skill.href ? <a href={skill.href}>{skill.label}</a> : skill.label}
                {skill.context ? `: ${skill.context}` : ''}
              </dd>
            ))}
          </div>
        ))}
      </dl>
    );
  }

  return (
    <div className="skills">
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
              {current.href && (
                <a className="skills__detail-link" href={current.href}>
                  {labels.evidence} →
                </a>
              )}
            </>
          ) : (
            <p>{labels.pick}</p>
          )}
        </div>
      </div>
    </div>
  );
}
