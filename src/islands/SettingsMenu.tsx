import { useEffect, useId, useRef, useState } from 'react';
import { Icon } from '@leape/design-system/ui/icon';
import { Egg, EggCrack, Settings } from '@leape/design-system/icons';
import { IconButton } from '@leape/design-system/ui/icon-button';
import ThemeSwitch from './ThemeSwitch';
import WithTooltip from './ui/WithTooltip';
import { onPlayChange, readPlayState, setPlay } from '../lib/play';
import { type PlayState } from '../lib/play/state';

type Props = {
  label: string;
  /** Visible short label under the icon. */
  shortLabel: string;
  languageLabel: string;
  current: 'de' | 'en';
  /** Same route in both languages. */
  languages: { lang: 'de' | 'en'; href: string; name: string }[];
  themeLabel: string;
  themeLabels: Record<'system' | 'light' | 'dark' | 'pride', string>;
  /** Egg button that turns play mode on and off (src/lib/play). */
  playLabel: string;
  /** Tooltip of the egg button: the action a click performs. */
  playTips: { on: string; off: string };
};

/**
 * Language and colour scheme behind one icon (Input Lea 20.12.2026). The panel opens on
 * hover and on click, tap, Enter or Space, not on keyboard focus (M9, Lea 24.12.2026), so
 * tabbing past it adds no tab stops. Escape, a click outside and moving the focus out
 * close it; Escape returns the focus to the button. CSS also opens it on :hover and, until
 * hydration (data-hydrated), on :focus-within.
 */
export default function SettingsMenu({
  label,
  shortLabel,
  languageLabel,
  current,
  languages,
  themeLabel,
  themeLabels,
  playLabel,
  playTips,
}: Props) {
  const [open, setOpen] = useState(false);
  const [play, setPlayState] = useState<PlayState | undefined>();
  const [hydrated, setHydrated] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  // Ends the CSS :focus-within fallback (site.css) once the keyboard handling below works.
  useEffect(() => setHydrated(true), []);
  useEffect(() => {
    setPlayState(readPlayState());
    return onPlayChange(({ state }) => setPlayState(state));
  }, []);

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
      data-hydrated={hydrated ? '' : undefined}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onBlur={(event) => {
        // Tabbing out of an open panel closes it, as :focus-within did before.
        const next = event.relatedTarget as Node | null;
        if (next && !root.current?.contains(next)) setOpen(false);
      }}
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
        {/* Play mode (easter eggs): a whole egg is off, a cracked one on. Rendered after
            hydration only, because the state lives in localStorage. Last in the DOM, so it is
            the last tab stop; CSS places it in the top corner. The name stays "Play mode"
            with aria-pressed; the tooltip names the action. */}
        {play && (
          <WithTooltip text={play.on ? playTips.off : playTips.on} side="top">
            <IconButton
              variant="ghost"
              className="settings__egg"
              label={playLabel}
              aria-pressed={play.on}
              onClick={() => setPlay(!play.on)}
            >
              <Icon as={play.on ? EggCrack : Egg} size="sm" />
            </IconButton>
          </WithTooltip>
        )}
      </div>
    </div>
  );
}
