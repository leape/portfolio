import type { Locale } from '../../i18n/ui';

/**
 * Do/Don't examples of the knowledge-base island (Input Lea 22.12.2026), in the style of the
 * guideline examples of the DB UX documentation. One pair per component, for the first
 * guideline of the excerpt (kdb-excerpt.generated.json), which states the same rule as the
 * knowledge base: Button rule 2 (one brand button per viewport), Accordion rule 1 (only for
 * optional content), Dialog rule 1 (only for tasks that block). The explanations under the
 * examples are the guideline's Do/Don't texts; only the sample UI texts live here. Drafts.
 */
export type KnowledgeExampleButton = { label: string; variant: 'brand' | 'outlined' };
export type KnowledgeExample =
  | { kind: 'buttons'; buttons: KnowledgeExampleButton[] }
  | { kind: 'accordion'; title: string; items: string[] }
  | { kind: 'dialog'; title: string; text: string; actions: KnowledgeExampleButton[] };
export type KnowledgeExamplePair = { do: KnowledgeExample; dont: KnowledgeExample };

export const knowledgeExamples: Record<Locale, Record<string, KnowledgeExamplePair>> = {
  de: {
    button: {
      do: {
        kind: 'buttons',
        buttons: [
          { label: 'Abbrechen', variant: 'outlined' },
          { label: 'Speichern', variant: 'brand' },
        ],
      },
      dont: {
        kind: 'buttons',
        buttons: [
          { label: 'Speichern', variant: 'brand' },
          { label: 'Weiter', variant: 'brand' },
        ],
      },
    },
    accordion: {
      do: {
        kind: 'accordion',
        title: 'Häufige Fragen',
        items: ['Kann ich meine Buchung ändern?', 'Wie erhalte ich eine Rechnung?'],
      },
      dont: {
        kind: 'accordion',
        title: 'Tarife im Vergleich',
        items: ['Tarif Basis', 'Tarif Plus'],
      },
    },
    dialog: {
      do: {
        kind: 'dialog',
        title: 'Buchung stornieren?',
        text: 'Die Buchung wird storniert. Das lässt sich nicht rückgängig machen.',
        actions: [
          { label: 'Abbrechen', variant: 'outlined' },
          { label: 'Stornieren', variant: 'brand' },
        ],
      },
      dont: {
        kind: 'dialog',
        title: 'Gespeichert',
        text: 'Deine Änderungen wurden gespeichert.',
        actions: [{ label: 'OK', variant: 'brand' }],
      },
    },
  },
  en: {
    button: {
      do: {
        kind: 'buttons',
        buttons: [
          { label: 'Cancel', variant: 'outlined' },
          { label: 'Save', variant: 'brand' },
        ],
      },
      dont: {
        kind: 'buttons',
        buttons: [
          { label: 'Save', variant: 'brand' },
          { label: 'Continue', variant: 'brand' },
        ],
      },
    },
    accordion: {
      do: {
        kind: 'accordion',
        title: 'Frequently asked questions',
        items: ['Can I change my booking?', 'How do I get an invoice?'],
      },
      dont: {
        kind: 'accordion',
        title: 'Compare fares',
        items: ['Basic fare', 'Plus fare'],
      },
    },
    dialog: {
      do: {
        kind: 'dialog',
        title: 'Cancel booking?',
        text: 'The booking will be cancelled. This cannot be undone.',
        actions: [
          { label: 'Keep', variant: 'outlined' },
          { label: 'Cancel booking', variant: 'brand' },
        ],
      },
      dont: {
        kind: 'dialog',
        title: 'Saved',
        text: 'Your changes have been saved.',
        actions: [{ label: 'OK', variant: 'brand' }],
      },
    },
  },
};
