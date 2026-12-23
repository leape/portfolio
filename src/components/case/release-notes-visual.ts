import type { Locale } from '../../i18n/ui';

/**
 * Texts of the release notes slide (ReleaseNotesVisual.astro, Input Lea 22.12.2026): one
 * changelog as the shared base, written by the design power in three formulations, the
 * release note for the website (.md), the Teams post and the Figma release note. The
 * release and its changes are illustrative sample content; they do not describe a real DB
 * UX Design System release. The release is called "Core v6.9.0" in every output (Input Lea
 * 22.12.2026), the source carries an "Example" badge and the alt text says it is sample
 * content. The Figma release note is plain text with a list, no columns (Input Lea
 * 22.12.2026).
 */
export type ReleaseNotesVisualText = {
  /** The shared base. */
  source: { label: string; file: string; example: string; changes: string[] };
  /** Line between the base and the three formulations. */
  fan: string;
  website: { label: string; lines: { kind: 'h2' | 'h3' | 'item'; text: string }[] };
  teams: { label: string; author: string; title: string; text: string; link: string };
  figma: { label: string; title: string; text: string; items: string[] };
};

export const releaseNotesVisual: Record<Locale, ReleaseNotesVisualText> = {
  de: {
    source: {
      label: 'Eine Quelle',
      file: 'CHANGELOG.md · Core v6.9.0',
      example: 'Beispiel',
      changes: [
        'feat(tabs): Größe „small“',
        'feat(button): Icon-Position „trailing“',
        'fix(dialog): Fokus zurück zum Auslöser',
      ],
    },
    fan: 'Daraus schreibt die Design Power drei Fassungen:',
    website: {
      label: 'Website · release-notes.md',
      lines: [
        { kind: 'h2', text: 'Core v6.9.0' },
        { kind: 'h3', text: 'Neue Features' },
        { kind: 'item', text: 'Tabs: neue Größe small' },
        { kind: 'item', text: 'Button: Icon rechts vom Label' },
        { kind: 'h3', text: 'Fehlerbehebungen' },
        { kind: 'item', text: 'Dialog: Fokus kehrt zum Auslöser zurück' },
      ],
    },
    teams: {
      label: 'Teams-Post',
      author: 'DB UX Design System',
      title: 'Core v6.9.0 ist da',
      text: 'Neu sind kleine Tabs und Buttons mit Icon rechts. Außerdem gibt der Dialog den Fokus wieder an den Auslöser zurück.',
      link: 'Zu den Release Notes →',
    },
    figma: {
      label: 'Figma · Release Note',
      title: 'Library-Update Core v6.9.0',
      text: 'Zwei Neuerungen in der Library, eine Änderung nur im Code:',
      items: [
        'Tabs mit der neuen Variante Size=Small',
        'Button mit der neuen Property Icon Position',
        'Dialog gibt den Fokus an den Auslöser zurück (nur Code)',
      ],
    },
  },
  en: {
    source: {
      label: 'One source',
      file: 'CHANGELOG.md · Core v6.9.0',
      example: 'Example',
      changes: [
        'feat(tabs): size "small"',
        'feat(button): icon position "trailing"',
        'fix(dialog): focus returns to the trigger',
      ],
    },
    fan: 'From it, the design power writes three versions:',
    website: {
      label: 'Website · release-notes.md',
      lines: [
        { kind: 'h2', text: 'Core v6.9.0' },
        { kind: 'h3', text: 'New features' },
        { kind: 'item', text: 'Tabs: new size small' },
        { kind: 'item', text: 'Button: icon after the label' },
        { kind: 'h3', text: 'Bug fixes' },
        { kind: 'item', text: 'Dialog: focus returns to the trigger' },
      ],
    },
    teams: {
      label: 'Teams post',
      author: 'DB UX Design System',
      title: 'Core v6.9.0 is out',
      text: 'New: small tabs and buttons with the icon on the right. The dialog now returns the focus to its trigger.',
      link: 'Read the release notes →',
    },
    figma: {
      label: 'Figma · release note',
      title: 'Library update Core v6.9.0',
      text: 'Two additions to the library, one change in code only:',
      items: [
        'Tabs with the new variant Size=Small',
        'Button with the new property Icon Position',
        'Dialog returns the focus to its trigger (code only)',
      ],
    },
  },
};
