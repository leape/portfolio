import type { Locale } from '../../i18n/ui';

/**
 * Script of the animated design review slide (DesignReviewRun.astro, Input Lea 22.12.2026):
 * Kiro runs a design review with the design power. The content is illustrative, not the
 * transcript of a real run: the categories are described generically and the findings are
 * examples. The power's repository is private, so there is no link to it and no quote from
 * its steering files.
 */
export type ReviewSeverity = 'high' | 'medium' | 'low';
export type DesignReviewRunText = {
  /** Header bar: who runs the review, and on what. */
  agent: string;
  target: string;
  /** The request to the agent, shown as a prompt bubble. */
  prompt: string;
  /** The agent's first reply while it loads the rules. */
  intro: string;
  /**
   * Checked review sections, one after the other (Input Lea 22.12.2026: show how much is
   * behind the power). `detail`: what was checked; `flag`: findings of the section, if any.
   */
  steps: { area: string; detail: string; flag?: string }[];
  /** Result line, e.g. "65 von 68 Prüfregeln bestanden". */
  summary: string;
  findingsTitle: string;
  /** Prefixes of a finding's rule and suggested fix. */
  ruleLabel: string;
  fixLabel: string;
  /** Findings with severity, location (component › variant › layer), rule and fix. */
  findings: {
    severity: ReviewSeverity;
    severityLabel: string;
    area: string;
    location: string;
    rule: string;
    fix: string;
  }[];
  /**
   * Agent call to action under the findings (Input Lea 22.12.2026). Drawn as a button but
   * static: the panel is decorative, so it is not focusable and does nothing.
   */
  fixAll: string;
};

/*
 * The total of 68 checks is the figure of the case study's takeaways; the counts per
 * section, the details and the findings are invented for the illustration.
 */
export const designReviewRun: Record<Locale, DesignReviewRunText> = {
  de: {
    agent: 'Kiro · Design Power',
    target: 'Design Review · Button',
    prompt: 'Prüfe die Komponente Button gegen die Library-Konventionen.',
    intro: 'Lädt 68 Prüfregeln aus 7 Bereichen …',
    steps: [
      { area: 'Library-Struktur', detail: 'Seite, Set, 24 Varianten' },
      { area: 'Abstände und Tokens', detail: '186 Werte gegen Tokens', flag: '1 Befund' },
      { area: 'Naming', detail: 'Properties, Varianten, Layer', flag: '1 Befund' },
      { area: 'Slots', detail: '2 Slots, bevorzugte Instanzen' },
      { area: 'Code Connect', detail: '6 Properties gemappt' },
      { area: 'Accessibility', detail: 'Kontrast, Trefferzone, Fokus', flag: '1 Befund' },
      { area: 'Komponentenübersicht', detail: 'Eintrag und Vorschau' },
    ],
    summary: '65 von 68 Prüfregeln bestanden',
    findingsTitle: '3 Befunde',
    ruleLabel: 'Regel',
    fixLabel: 'Vorschlag',
    findings: [
      {
        severity: 'high',
        severityLabel: 'Hoch',
        area: 'Accessibility',
        location: 'Button › Size=Small',
        rule: 'Trefferzone mindestens 24 × 24 px',
        fix: 'Mindesthöhe 24 px statt 20 px',
      },
      {
        severity: 'medium',
        severityLabel: 'Mittel',
        area: 'Abstände und Tokens',
        location: 'Button › Variant=Ghost › Icon',
        rule: 'Abstände nur über Spacing-Tokens',
        fix: 'festen Abstand 6 px durch Token ersetzen',
      },
      {
        severity: 'low',
        severityLabel: 'Niedrig',
        area: 'Naming',
        location: 'Button › Variant=Brand › Frame 12',
        rule: 'Layer-Namen beschreiben den Inhalt',
        fix: 'umbenennen in „Label“',
      },
    ],
    fixAll: 'Alle beheben',
  },
  en: {
    agent: 'Kiro · Design Power',
    target: 'Design review · Button',
    prompt: 'Check the Button component against the library conventions.',
    intro: 'Loading 68 checks in 7 sections …',
    steps: [
      { area: 'Library structure', detail: 'Page, set, 24 variants' },
      { area: 'Spacing and tokens', detail: '186 values against tokens', flag: '1 finding' },
      { area: 'Naming', detail: 'Properties, variants, layers', flag: '1 finding' },
      { area: 'Slots', detail: '2 slots, preferred instances' },
      { area: 'Code Connect', detail: '6 properties mapped' },
      { area: 'Accessibility', detail: 'Contrast, target size, focus', flag: '1 finding' },
      { area: 'Component overview', detail: 'Entry and preview' },
    ],
    summary: '65 of 68 checks passed',
    findingsTitle: '3 findings',
    ruleLabel: 'Rule',
    fixLabel: 'Fix',
    findings: [
      {
        severity: 'high',
        severityLabel: 'High',
        area: 'Accessibility',
        location: 'Button › Size=Small',
        rule: 'target size at least 24 × 24 px',
        fix: 'minimum height 24 px instead of 20 px',
      },
      {
        severity: 'medium',
        severityLabel: 'Medium',
        area: 'Spacing and tokens',
        location: 'Button › Variant=Ghost › Icon',
        rule: 'spacing only through spacing tokens',
        fix: 'replace the fixed 6 px gap with a token',
      },
      {
        severity: 'low',
        severityLabel: 'Low',
        area: 'Naming',
        location: 'Button › Variant=Brand › Frame 12',
        rule: 'layer names describe their content',
        fix: 'rename to “Label”',
      },
    ],
    fixAll: 'Fix all',
  },
};
