import { useEffect, useState } from 'react';
import { SegmentedControl } from '@leape/design-system/ui/segmented-control';
import { Icon } from '@leape/design-system/ui/icon';
import { Monitor, Moon, Sun } from '@leape/design-system/icons';

type Theme = 'system' | 'light' | 'dark';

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
  labels: Record<Theme, string>;
};

/**
 * Colour scheme choice. Without a stored choice the site follows prefers-color-scheme
 * (design system default). The stored choice is applied before first paint by the
 * inline script in BaseLayout; this island only changes it. No cookies (Requirement 9.3).
 */
export default function ThemeSwitch({ label, labels }: Props) {
  const [theme, setTheme] = useState<Theme>('system');

  useEffect(() => {
    setTheme(readTheme());
  }, []);

  const item = (value: Theme, icon: typeof Sun) => ({
    value,
    label: <Icon as={icon} size="sm" label={labels[value]} />,
  });

  return (
    <SegmentedControl
      aria-label={label}
      className="theme-switch"
      items={[item('system', Monitor), item('light', Sun), item('dark', Moon)]}
      value={theme}
      onValueChange={(value) => {
        const next = value as Theme;
        setTheme(next);
        applyTheme(next);
      }}
    />
  );
}
