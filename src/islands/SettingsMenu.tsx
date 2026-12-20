import { useEffect, useId, useRef, useState } from 'react';
import { Icon } from '@leape/design-system/ui/icon';
import { Settings } from '@leape/design-system/icons';
import ThemeSwitch from './ThemeSwitch';

type Props = {
  label: string;
  /** Visible short label under the icon. */
  shortLabel: string;
  languageLabel: string;
  current: 'de' | 'en';
  /** Same route in both languages. */
  languages: { lang: 'de' | 'en'; href: string; name: string }[];
  themeLabel: string;
  themeLabels: Record<'system' | 'light' | 'dark', string>;
};

/**
 * Language and colour scheme behind one icon (Input Lea 20.12.2026). The panel opens on
 * hover, on keyboard focus and on click or tap; Escape and a click outside close it.
 * CSS also opens it on :hover and :focus-within, so it works before hydration.
 */
export default function SettingsMenu({
  label,
  shortLabel,
  languageLabel,
  current,
  languages,
  themeLabel,
  themeLabels,
}: Props) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div
      ref={root}
      className="settings"
      data-open={open ? '' : undefined}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        ref={button}
        type="button"
        className="rail__item settings__button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
      >
        <Icon as={Settings} size="md" />
        <span className="rail__label">{shortLabel}</span>
        <span className="visually-hidden">, {label}</span>
      </button>
      <div className="settings__panel" id={panelId} role="group" aria-label={label}>
        <p className="settings__heading" id={`${panelId}-lang`}>
          {languageLabel}
        </p>
        <ul className="settings__languages" role="list" aria-labelledby={`${panelId}-lang`}>
          {languages.map((l) => (
            <li key={l.lang}>
              <a
                className="settings__language"
                href={l.href}
                hrefLang={l.lang}
                lang={l.lang}
                aria-current={l.lang === current ? 'true' : undefined}
                onClick={() => {
                  // Remember an explicit choice; the root page prefers it over the browser.
                  try {
                    localStorage.setItem('lang', l.lang);
                  } catch {
                    // Storage unavailable: the browser language decides next time.
                  }
                }}
              >
                {l.lang.toUpperCase()}
                <span className="visually-hidden">, {l.name}</span>
              </a>
            </li>
          ))}
        </ul>
        <p className="settings__heading">{themeLabel}</p>
        <ThemeSwitch label={themeLabel} labels={themeLabels} />
      </div>
    </div>
  );
}
