import { Fragment, useId } from 'react';
import { ValuePopover } from './ValuePopover';

/** Piece of a code line; `kind` picks the syntax colour. */
export type CodeToken =
  | { kind: 'text' | 'tag' | 'attr' | 'string' | 'keyword'; text: string }
  | {
      kind: 'value';
      /** Attribute or property name, used for the accessible name of the value. */
      name: string;
      value: string;
      options: readonly string[];
      onChange: (value: string) => void;
      /** `string`: `"value"`, `jsx`: `{value}`. */
      quote: 'string' | 'jsx';
    };
/** `lang`: language of the line when it differs from the page, e.g. German rules on /en/. */
export type CodeLine = { indent?: number; tokens: CodeToken[]; lang?: string };

type Props = {
  /** Language shown in the header, e.g. HTML or React. */
  language: string;
  lines: CodeLine[];
  labels: { code: string; hint: string };
  /** Off until the island is hydrated. */
  disabled?: boolean | undefined;
  testId?: string;
};

/**
 * Dark code block of the playgrounds, styled like the code blocks of the DB UX
 * documentation (Input Lea 21.12.2026). Values marked as `value` open a popover with the
 * other options; picking one changes the playground. Shared by both playgrounds.
 *
 * The block is a named group with a visible header (an aria-label on <pre> is ignored by
 * screen readers); the hint tells that the values can be changed.
 */
export function CodePanel({ language, lines, labels, disabled, testId }: Props) {
  const titleId = useId();
  const hintId = useId();
  return (
    <div
      className="code-panel playground__code"
      role="group"
      aria-labelledby={titleId}
      aria-describedby={hintId}
    >
      <div className="code-panel__header">
        <p className="code-panel__title" id={titleId}>
          {labels.code} · {language}
        </p>
        <p className="code-panel__hint" id={hintId}>
          {labels.hint}
        </p>
      </div>
      <pre className="code-panel__pre">
        <code data-testid={testId}>
          {lines.map((line, index) => (
            <Fragment key={index}>
              {index > 0 && '\n'}
              {'  '.repeat(line.indent ?? 0)}
              {line.lang ? (
                <span lang={line.lang}>{renderTokens(line.tokens, disabled)}</span>
              ) : (
                renderTokens(line.tokens, disabled)
              )}
            </Fragment>
          ))}
        </code>
      </pre>
    </div>
  );
}

function renderTokens(tokens: CodeToken[], disabled: boolean | undefined) {
  return tokens.map((token, i) =>
    token.kind === 'value' ? (
      <Fragment key={i}>
        <span className="code-panel__punct">{token.quote === 'string' ? '"' : '{'}</span>
        <span className={`code-panel__${token.quote === 'string' ? 'string' : 'keyword'}`}>
          <ValuePopover
            name={token.name}
            value={token.value}
            options={token.options}
            onChange={token.onChange}
            disabled={disabled}
          />
        </span>
        <span className="code-panel__punct">{token.quote === 'string' ? '"' : '}'}</span>
      </Fragment>
    ) : (
      <span key={i} className={`code-panel__${token.kind}`}>
        {token.text}
      </span>
    ),
  );
}

/** Builders for the code lines of the playgrounds. */
export const code = {
  text: (text: string): CodeToken => ({ kind: 'text', text }),
  tag: (text: string): CodeToken => ({ kind: 'tag', text }),
  attr: (text: string): CodeToken => ({ kind: 'attr', text }),
  string: (text: string): CodeToken => ({ kind: 'string', text }),
};
