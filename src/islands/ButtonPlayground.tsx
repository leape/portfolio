import { useEffect, useState } from 'react';
import { DBButton } from '@db-ux/react-core-components';
import { ArrowRight, Check, Copy, Plus, Search } from '@leape/design-system/icons';
import { Icon, type IconComponent } from '@leape/design-system/ui/icon';
import { CodePanel, code, type CodeLine } from './playground/CodePanel';
import '@db-ux/core-components/build/components/button/button.css';
import '../styles/db-ux/tokens.generated.css';
import '../styles/db-ux/playground.css';

const variants = ['outlined', 'brand', 'filled', 'ghost'] as const;
const sizes = ['medium', 'small'] as const;
const booleans = ['true', 'false'] as const;
/**
 * Icons by their whitelabel names. The whitelabel icons of @db-ux/core-foundations are
 * Lucide icons (see its assets/icons/LICENCES.json); they render here as the same Lucide
 * icons from @leape/design-system, no DB icon font.
 */
const icons: Record<string, IconComponent> = {
  arrow_right: ArrowRight,
  check: Check,
  plus: Plus,
  magnifying_glass: Search,
  copy: Copy,
};
const iconNames = Object.keys(icons);
type Variant = (typeof variants)[number];
type Size = (typeof sizes)[number];

type Props = {
  labels: {
    preview: string;
    code: string;
    codeHint: string;
    buttonLabel: string;
  };
};

/**
 * The DB UX button with its properties (Input Lea 20.12.2026): whitelabel button with the
 * portfolio's brand red. The values in the code are the only controls (Input Lea
 * 21.12.2026). Without JavaScript the button shows the default state and the values stay
 * disabled.
 */
export default function ButtonPlayground({ labels }: Props) {
  const [hydrated, setHydrated] = useState(false);
  const [variant, setVariant] = useState<Variant>('brand');
  const [size, setSize] = useState<Size>('medium');
  const [icon, setIcon] = useState('arrow_right');
  const [showIcon, setShowIcon] = useState(true);
  const [disabled, setDisabled] = useState(false);

  useEffect(() => setHydrated(true), []);

  const prop = (
    name: string,
    value: string,
    options: readonly string[],
    onChange: (value: string) => void,
    quote: 'string' | 'jsx' = 'string',
  ): CodeLine => ({
    indent: 1,
    tokens: [
      code.attr(name),
      code.text('='),
      { kind: 'value', name, value, options, onChange, quote },
    ],
  });
  const flag = (name: string, value: boolean, onChange: (value: boolean) => void) =>
    prop(name, String(value), booleans, (v) => onChange(v === 'true'), 'jsx');
  const lines: CodeLine[] = [
    { tokens: [code.text('<'), code.tag('DBButton')] },
    prop('variant', variant, variants, (v) => setVariant(v as Variant)),
    prop('size', size, sizes, (v) => setSize(v as Size)),
    flag('showIcon', showIcon, setShowIcon),
    // No icon attribute without a visible icon (Input Lea 21.12.2026).
    ...(showIcon ? [prop('icon', icon, iconNames, setIcon)] : []),
    flag('disabled', disabled, setDisabled),
    { tokens: [code.text('>')] },
    { indent: 1, tokens: [code.text(labels.buttonLabel)] },
    { tokens: [code.text('</'), code.tag('DBButton'), code.text('>')] },
  ];
  const IconGlyph = icons[icon];

  return (
    <div className="playground">
      <div className="playground__preview db-playground" aria-label={labels.preview} role="group">
        <div className="db-playground__surface db-playground__surface--center" data-mode="light">
          <DBButton
            type="button"
            variant={variant}
            size={size}
            disabled={disabled}
            data-testid="playground-button"
          >
            {showIcon && IconGlyph && <Icon as={IconGlyph} />}
            {labels.buttonLabel}
          </DBButton>
        </div>
      </div>
      <CodePanel
        language="React"
        lines={lines}
        labels={{ code: labels.code, hint: labels.codeHint }}
        disabled={!hydrated}
        testId="button-code"
      />
    </div>
  );
}
