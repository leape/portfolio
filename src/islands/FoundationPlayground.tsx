import { useEffect, useState } from 'react';
import { DBButton } from '@db-ux/react-core-components';
import { CodePanel, code, type CodeLine } from './playground/CodePanel';
import '@db-ux/core-components/build/components/button/button.css';
import '../styles/db-ux/tokens.generated.css';
import '../styles/db-ux/playground.css';

const modes = ['light', 'dark'] as const;
const colors = ['neutral', 'informational', 'successful', 'critical'] as const;
const densities = ['functional', 'regular', 'expressive'] as const;

type Props = {
  labels: {
    preview: string;
    code: string;
    codeHint: string;
    sampleTitle: string;
    sampleText: string;
    samplePrimary: string;
    sampleSecondary: string;
  };
};

/**
 * Adaptive foundation of the DB UX Design System (Input Lea 20.12.2026): colour mode,
 * colour context and density switch the tokens of a sample surface. The values in the
 * code are the only controls (Input Lea 21.12.2026). Without JavaScript the surface shows
 * the default state and the values stay disabled.
 */
export default function FoundationPlayground({ labels }: Props) {
  const [hydrated, setHydrated] = useState(false);
  const [mode, setMode] = useState<string>('light');
  const [color, setColor] = useState<string>('neutral');
  const [density, setDensity] = useState<string>('regular');

  useEffect(() => setHydrated(true), []);

  const attribute = (
    name: string,
    value: string,
    options: readonly string[],
    onChange: (value: string) => void,
  ): CodeLine => ({
    indent: 1,
    tokens: [
      code.attr(name),
      code.text('='),
      { kind: 'value', name, value, options, onChange, quote: 'string' },
    ],
  });
  const lines: CodeLine[] = [
    { tokens: [code.text('<'), code.tag('div')] },
    attribute('data-mode', mode, modes, setMode),
    attribute('data-color', color, colors, setColor),
    attribute('data-density', density, densities, setDensity),
    { tokens: [code.text('>')] },
    { indent: 1, tokens: [code.text('…')] },
    { tokens: [code.text('</'), code.tag('div'), code.text('>')] },
  ];

  return (
    <div className="playground">
      <div className="playground__preview db-playground" aria-label={labels.preview} role="group">
        <div
          className="db-playground__surface"
          data-mode={mode}
          data-color={color}
          data-density={density}
          data-testid="foundation-surface"
        >
          <p className="db-playground__title">{labels.sampleTitle}</p>
          <p className="db-playground__text">{labels.sampleText}</p>
          <div className="db-playground__actions">
            <DBButton type="button" variant="brand">
              {labels.samplePrimary}
            </DBButton>
            <DBButton type="button" variant="filled">
              {labels.sampleSecondary}
            </DBButton>
          </div>
        </div>
      </div>
      <CodePanel
        language="HTML"
        lines={lines}
        labels={{ code: labels.code, hint: labels.codeHint }}
        disabled={!hydrated}
        testId="foundation-code"
      />
    </div>
  );
}
