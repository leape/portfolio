import { useEffect, useId, useState, type FocusEvent } from 'react';
import { DBButton } from '@db-ux/react-core-components';
import { Check, ChevronDown, X } from '@leape/design-system/icons';
import { Icon } from '@leape/design-system/ui/icon';
import { SegmentedControl } from '@leape/design-system/ui/segmented-control';
import { CodePanel, code, type CodeLine, type CodeToken } from './playground/CodePanel';
import type {
  KnowledgeExample,
  KnowledgeExampleButton,
  KnowledgeExamplePair,
} from './knowledge/examples';
import '@db-ux/core-components/build/components/button/button.css';
import '../styles/db-ux/tokens.generated.css';
import '../styles/db-ux/playground.css';

export type KnowledgeGuideline = { headline: string; text: string; do?: string; dont?: string };
export type KnowledgeProperty = {
  name: string;
  code: string;
  figma: string;
  values?: string[];
  default?: string;
};
/** One component of the KDB excerpt, `human` already resolved to the page locale. */
export type KnowledgeComponent = {
  id: string;
  name: string;
  status: string;
  human: { description: string; guidelines: KnowledgeGuideline[] };
  ai: { meta: { id: string; status: string }; properties: KnowledgeProperty[]; rules: string[] };
};
type Audience = 'human' | 'ai';

type Props = {
  components: KnowledgeComponent[];
  labels: {
    component: string;
    audience: string;
    human: string;
    ai: string;
    guidelines: string;
    do: string;
    dont: string;
    aiTitle: string;
    aiHint: string;
    /** "and 1 more guideline", "and {n} more guidelines", the same for rules. */
    moreGuideline: string;
    moreGuidelines: string;
    moreRule: string;
    moreRules: string;
  };
  /** Shown under the code panel, e.g. on /en/ because the rules are German. */
  rulesNote?: string | undefined;
  /** Do/Don't example per component id, for its first guideline. */
  examples: Record<string, KnowledgeExamplePair>;
};

/**
 * Arrow keys select (Input Lea 22.12.2026): the segmented control (Radix toggle group) only
 * moves the focus with the arrow keys, so the focused segment is selected, as in the radio
 * group pattern. Tab lands on the selected segment, a click selects anyway.
 */
const followFocus =
  (values: string[], select: (value: string) => void) => (event: FocusEvent<HTMLDivElement>) => {
    const target = event.target;
    if (target.getAttribute('role') !== 'radio') return;
    const radios = [...event.currentTarget.querySelectorAll('[role="radio"]')];
    const value = values[radios.indexOf(target)];
    if (value) select(value);
  };

/**
 * Names a SegmentedControl by its visible label only (review r2). The design system's props
 * still require `aria-label`; without it no attribute is rendered and `aria-labelledby`
 * names the group, so the cast only satisfies the type.
 */
const labelledBy = (id: string) =>
  ({ 'aria-labelledby': id }) as { 'aria-label': string; 'aria-labelledby': string };

/**
 * Shortened views (Input Lea 22.12.2026): "For people" shows the first guideline, "For AI"
 * the first three rules, then an ellipsis. The ellipsis says how many are left out.
 */
const SHOWN_GUIDELINES = 1;
const SHOWN_RULES = 3;
const more = (n: number, one: string, other: string) =>
  n === 1 ? one : other.replace('{n}', String(n));

const exampleButtons = (buttons: KnowledgeExampleButton[], size: 'small' | 'medium' = 'medium') =>
  buttons.map((b) => (
    <DBButton key={b.label} type="button" variant={b.variant} size={size}>
      {b.label}
    </DBButton>
  ));

/** The sample UI of an example, drawn with DB UX components and tokens. */
function ExampleStage({ example }: { example: KnowledgeExample }) {
  if (example.kind === 'buttons') {
    return <div className="knowledge-mock__actions">{exampleButtons(example.buttons)}</div>;
  }
  if (example.kind === 'accordion') {
    return (
      <div className="knowledge-mock knowledge-mock--accordion">
        <p className="knowledge-mock__title">{example.title}</p>
        <ul>
          {example.items.map((item) => (
            <li key={item}>
              <span>{item}</span>
              <Icon as={ChevronDown} size="sm" />
            </li>
          ))}
        </ul>
      </div>
    );
  }
  return (
    <div className="knowledge-mock knowledge-mock--dialog">
      <p className="knowledge-mock__title">{example.title}</p>
      <p className="knowledge-mock__text">{example.text}</p>
      <div className="knowledge-mock__actions knowledge-mock__actions--end">
        {exampleButtons(example.actions, 'small')}
      </div>
    </div>
  );
}

/**
 * Do and Don't side by side, like the guideline examples of the DB UX documentation: the
 * sample UI is decorative (hidden and inert), the label is text and the explanation follows.
 */
function ExamplePair({
  pair,
  guideline,
  labels,
}: {
  pair: KnowledgeExamplePair;
  guideline: KnowledgeGuideline;
  labels: Props['labels'];
}) {
  const cards = [
    { kind: 'do', example: pair.do, label: labels.do, text: guideline.do, icon: Check },
    { kind: 'dont', example: pair.dont, label: labels.dont, text: guideline.dont, icon: X },
  ] as const;
  return (
    <div className="knowledge-examples" data-testid="knowledge-examples">
      {cards.map((card) => (
        <div key={card.kind} className={`knowledge-example knowledge-example--${card.kind}`}>
          <p className="knowledge-example__badge">
            <Icon as={card.icon} size="sm" />
            {card.label}
          </p>
          <div className="knowledge-example__stage db-playground" aria-hidden="true" inert>
            <ExampleStage example={card.example} />
          </div>
          {card.text && <p className="knowledge-example__text">{card.text}</p>}
        </div>
      ))}
    </div>
  );
}

const punct = (text: string): CodeToken => code.text(text);
/** `"key": ` as tokens. */
const key = (name: string): CodeToken[] => [punct('"'), code.attr(name), punct('": ')];
const str = (value: string): CodeToken[] => [code.string(`"${value}"`)];
const field = (name: string, value: CodeToken[], last = false): CodeToken[] => [
  ...key(name),
  ...value,
  ...(last ? [] : [punct(', ')]),
];
const list = (values: string[]): CodeToken[] => [
  punct('['),
  ...values.flatMap((v, i) => [...str(v), ...(i < values.length - 1 ? [punct(', ')] : [])]),
  punct(']'),
];

function propertyLine(p: KnowledgeProperty, index: number, all: KnowledgeProperty[]): CodeLine {
  const fields: [string, CodeToken[]][] = [
    ['name', str(p.name)],
    ['code', str(p.code)],
    ['figma', str(p.figma)],
  ];
  if (p.values) fields.push(['values', list(p.values)]);
  if (p.default !== undefined) fields.push(['default', str(p.default)]);
  return {
    indent: 1,
    tokens: [
      punct('{ '),
      ...fields.flatMap(([n, v], i) => field(n, v, i === fields.length - 1)),
      punct(index < all.length - 1 ? ' },' : ' }'),
    ],
  };
}

/**
 * The same component for AI and for people (Input Lea 22.12.2026): the files AI agents read
 * from the DB UX knowledge database (meta.json, properties.json, the rules of guidelines.md),
 * or the documentation generated from that data as a guideline card with a Do/Don't example.
 * "For AI" comes first and is the default, because the view for people derives from it.
 * Data: kdb-excerpt.generated.json. Without JavaScript the AI view of the first component
 * shows and the controls stay disabled.
 */
export default function KnowledgePlayground({ components, labels, rulesNote, examples }: Props) {
  const [hydrated, setHydrated] = useState(false);
  const [componentId, setComponentId] = useState('button');
  const [audience, setAudience] = useState<Audience>('ai');
  const componentLabelId = useId();
  const audienceLabelId = useId();

  useEffect(() => setHydrated(true), []);

  const component = components.find((c) => c.id === componentId) ?? components[0];
  if (!component) return null;
  const pair = examples[component.id];
  const guidelines = component.human.guidelines.slice(0, SHOWN_GUIDELINES);
  const moreGuidelines = component.human.guidelines.length - guidelines.length;
  const rules = component.ai.rules.slice(0, SHOWN_RULES);
  const moreRules = component.ai.rules.length - rules.length;
  const audiences: { value: Audience; label: string }[] = [
    { value: 'ai', label: labels.ai },
    { value: 'human', label: labels.human },
  ];

  const lines: CodeLine[] = [
    { tokens: [code.text('// meta.json')] },
    {
      tokens: [
        punct('{ '),
        ...field('id', str(component.ai.meta.id)),
        ...field('status', str(component.ai.meta.status), true),
        punct(' }'),
      ],
    },
    { tokens: [code.text('// properties.json')] },
    { tokens: [punct('[')] },
    ...component.ai.properties.map(propertyLine),
    { tokens: [punct(']')] },
    { tokens: [code.text('// guidelines.md · ## Regeln')] },
    ...rules.map((rule, i) => ({
      lang: 'de',
      tokens: [code.attr(`${i + 1}.`), code.text(` ${rule}`)],
    })),
    ...(moreRules > 0
      ? [
          {
            tokens: [
              code.attr('…'),
              code.text(` ${more(moreRules, labels.moreRule, labels.moreRules)}`),
            ],
          },
        ]
      : []),
  ];

  return (
    <div className="knowledge">
      <div className="knowledge__toolbar">
        <div
          className="knowledge__control"
          onFocus={followFocus(
            components.map((c) => c.id),
            setComponentId,
          )}
        >
          <span className="knowledge__label" id={componentLabelId}>
            {labels.component}
          </span>
          <SegmentedControl
            {...labelledBy(componentLabelId)}
            items={components.map((c) => ({ value: c.id, label: c.name }))}
            value={component.id}
            onValueChange={setComponentId}
            disabled={!hydrated}
          />
        </div>
        <div
          className="knowledge__control"
          onFocus={followFocus(
            audiences.map((a) => a.value),
            (value) => setAudience(value as Audience),
          )}
        >
          <span className="knowledge__label" id={audienceLabelId}>
            {labels.audience}
          </span>
          <SegmentedControl
            {...labelledBy(audienceLabelId)}
            items={audiences}
            value={audience}
            onValueChange={(value) => setAudience(value as Audience)}
            disabled={!hydrated}
          />
        </div>
      </div>
      <div
        className="knowledge__view"
        data-testid="knowledge-view"
        data-component={component.id}
        data-audience={audience}
      >
        {audience === 'human' ? (
          <div className="knowledge__card">
            <p className="knowledge__name ds-text-heading-md">{component.name}</p>
            <p className="knowledge__description">{component.human.description}</p>
            <p className="knowledge__eyebrow">{labels.guidelines}</p>
            <ul className="knowledge__guidelines">
              {guidelines.map((g, index) => (
                <li key={g.headline} className="knowledge__guideline">
                  <p className="knowledge__headline ds-text-heading-sm">{g.headline}</p>
                  <p>{g.text}</p>
                  {/* The first guideline with its Do/Don't example, the others as text. */}
                  {index === 0 && pair && <ExamplePair pair={pair} guideline={g} labels={labels} />}
                  {!(index === 0 && pair) && g.do && (
                    <p className="knowledge__rule knowledge__rule--do">
                      <Icon as={Check} size="sm" />
                      <span>
                        <strong>{labels.do}:</strong> {g.do}
                      </span>
                    </p>
                  )}
                  {!(index === 0 && pair) && g.dont && (
                    <p className="knowledge__rule knowledge__rule--dont">
                      <Icon as={X} size="sm" />
                      <span>
                        <strong>{labels.dont}:</strong> {g.dont}
                      </span>
                    </p>
                  )}
                </li>
              ))}
            </ul>
            {moreGuidelines > 0 && (
              <p className="knowledge__more" data-testid="knowledge-more">
                <span aria-hidden="true">…</span>
                <span className="visually-hidden">
                  {more(moreGuidelines, labels.moreGuideline, labels.moreGuidelines)}
                </span>
              </p>
            )}
          </div>
        ) : (
          <>
            <CodePanel
              language="JSON · Markdown"
              lines={lines}
              labels={{ code: labels.aiTitle, hint: labels.aiHint }}
              testId="knowledge-code"
            />
            {rulesNote && <p className="knowledge__note">{rulesNote}</p>}
          </>
        )}
      </div>
    </div>
  );
}
