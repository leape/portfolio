import { useEffect, useState } from 'react';
import { SegmentedControl } from '@leape/design-system/ui/segmented-control';
import { Icon } from '@leape/design-system/ui/icon';
import { Tooltip, TooltipContent, TooltipTrigger } from '@leape/design-system/ui/tooltip';
import { Monitor, Moon, Rainbow, Sun } from '@leape/design-system/icons';
import { onPlayChange, readPlayState, setPride } from '../lib/play';
import { isPride } from '../lib/play/state';
import { prepareThemeTransition, transitionTheme } from '../lib/theme-transition';

type Theme = 'system' | 'light' | 'dark';
/** Segments: the colour schemes, plus pride while play mode is on. */
type Choice = Theme | 'pride';

const STORAGE_KEY = 'theme';

function readTheme(): Theme {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === 'light' || value === 'dark' ? value : 'system';
  } catch {
    return 'system';
  }
}

function applyTheme(theme: Theme) {
  const root = document.documentElement;
  if (theme === 'system') {
    delete root.dataset['theme'];
  } else {
    root.dataset['theme'] = theme;
  }
  try {
    if (theme === 'system') localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Storage can be unavailable (private mode); the choice then lasts for this page only.
  }
}

type Props = {
  label: string;
  labels: Record<Choice, string>;
};

/**
 * Colour scheme choice. Without a stored choice the site follows prefers-color-scheme
 * (design system default). The stored choice is applied before first paint by the
 * inline script in BaseLayout; this island only changes it. No cookies (Requirement 9.3).
 *
 * While play mode is on (src/lib/play) a fourth segment offers the pride scheme. It is light
 * only (pastels) and keeps the stored scheme for when it is left.
 */
export default function ThemeSwitch({ label, labels }: Props) {
  const [theme, setTheme] = useState<Theme>('system');
  // Segment whose tooltip is open. The segments are the control's own buttons, so the
  // tooltips are driven from the group's events (hover, keyboard focus) instead of a
  // trigger each.
  const [tip, setTip] = useState<Choice | null>(null);
  const [playOn, setPlayOn] = useState(false);
  const [pride, setPrideState] = useState(false);

  useEffect(() => {
    setTheme(readTheme());
    prepareThemeTransition();
    const sync = () => {
      const state = readPlayState();
      setPlayOn(state.on);
      setPrideState(isPride(state));
    };
    sync();
    return onPlayChange(sync);
  }, []);

  const item = (value: Choice, icon: typeof Sun) => ({
    value,
    label: (
      <Tooltip open={tip === value}>
        <TooltipTrigger asChild>
          <span className="theme-switch__icon" data-tip={value}>
            <Icon as={icon} size="sm" label={labels[value]} />
          </span>
        </TooltipTrigger>
        <TooltipContent side="top">{labels[value]}</TooltipContent>
      </Tooltip>
    ),
  });
  const segment = (target: EventTarget): Choice | null => {
    const value = (target as Element).closest?.('button')?.querySelector<HTMLElement>('[data-tip]')
      ?.dataset['tip'];
    return value === 'system' || value === 'light' || value === 'dark' || value === 'pride'
      ? value
      : null;
  };
  const items = [item('system', Monitor), item('light', Sun), item('dark', Moon)];
  if (playOn) items.push(item('pride', Rainbow));

  return (
    <SegmentedControl
      aria-label={label}
      className="theme-switch"
      items={items}
      value={pride ? 'pride' : theme}
      onPointerOver={(event) => {
        if (event.pointerType === 'mouse') setTip(segment(event.target));
      }}
      onPointerLeave={() => setTip(null)}
      onPointerDown={() => setTip(null)}
      onFocus={(event) => {
        if (event.target.matches(':focus-visible')) setTip(segment(event.target));
      }}
      onBlur={() => setTip(null)}
      onKeyDown={(event) => {
        if (event.key === 'Escape') setTip(null);
      }}
      onValueChange={(value) => {
        const next = value as Choice;
        // Animated change (src/lib/theme-transition.ts); play mode swaps the shape.
        if (next === 'pride') {
          transitionTheme(() => setPride(true));
          return;
        }
        setTheme(next);
        transitionTheme(() => {
          setPride(false);
          applyTheme(next);
        });
      }}
    />
  );
}
