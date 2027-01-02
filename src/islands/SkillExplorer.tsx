import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';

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

  // Keep the clicked chip where it was when the detail moves from above it to below it.
  const anchor = useRef<{ element: HTMLElement; top: number } | null>(null);
  const pick = (id: string, element: HTMLElement) => {
    anchor.current = { element, top: element.getBoundingClientRect().top };
    setSelected(id);
  };
  useLayoutEffect(() => {
    const before = anchor.current;
    anchor.current = null;
    if (!before) return;
    const shift = before.element.getBoundingClientRect().top - before.top;
    if (shift !== 0) window.scrollBy({ top: shift, behavior: 'instant' });
  }, [selected]);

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
                {skill.href ? (
                  <a className="ds-link" href={skill.href}>
                    {skill.label}
                  </a>
                ) : (
                  skill.label
                )}
                {skill.context ? `: ${skill.context}` : ''}
              </dd>
            ))}
          </div>
        ))}
      </dl>
    );
  }

  const detail = (
    <div className="skills__detail" id={detailId} key="detail">
      {current ? (
        <>
          <p className="skills__detail-field ds-text-eyebrow">{current.field}</p>
          <p className="skills__detail-title ds-text-heading-md">{current.label}</p>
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
  );

  // M5 (24.12.2026): the detail follows the group of the picked chip, so on phones it shows
  // right below the selection; from 64rem the grid places it in the right column as before.
  // Fields keep their keys, so the chip buttons are not remounted and keep focus.
  return (
    <div className="skills">
      {/* The live region stays in place; a region that moves in the DOM is not announced reliably. */}
      <p className="visually-hidden" aria-live="polite">
        {current ? `${current.field}: ${current.label}. ${current.context}` : labels.pick}
      </p>
      <div className="skills__explorer">
        <div className="skills__fields" style={{ '--skills-rows': fields.length } as CSSProperties}>
          {fields.flatMap((field) => {
            const group = (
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
                        onClick={(event) => pick(skill.id, event.currentTarget)}
                      >
                        {skill.label}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            );
            return field.skills.some((skill) => skill.id === current?.id)
              ? [group, detail]
              : [group];
          })}
        </div>
      </div>
    </div>
  );
}
