import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';
/**
 * Visuals of the case study "working-with-ai" (Input Lea 22.12.2026): the knowledge-base
 * island in change 1 shows one component of the DB UX knowledge database for people and
 * for AI.
 */
const page_ = (locale: 'de' | 'en') => `/${locale}/work/working-with-ai/`;
/** Collects CSP violations and console errors. */
function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));
  return errors;
}
const axe = (page: Page) =>
  new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']);

const labels = {
  de: {
    component: 'Komponente',
    audience: 'Ansicht',
    human: 'Für Menschen',
    ai: 'Für KI',
    headline: 'Hierarchie und primärer CTA',
    button: {
      do: 'Verwende einen primären Button für die Hauptaktion.',
      dont: 'Setze nicht zwei primäre Buttons nebeneinander',
    },
    accordion: { example: 'Häufige Fragen' },
    dialog: { do: 'Setze den Dialog ein, wenn die Aufgabe abgeschlossen' },
    moreRules: 'und 2 weitere Regeln',
    moreGuidelines: 'und 2 weitere Richtlinien',
  },
  en: {
    component: 'Component',
    audience: 'View',
    human: 'For people',
    ai: 'For AI',
    headline: 'Hierarchy and primary CTA',
    button: {
      do: 'Use one primary button to highlight the main action.',
      dont: "Don't place two primary buttons next to each other",
    },
    accordion: { example: 'Frequently asked questions' },
    dialog: { do: 'Use the dialog when the task has to be completed' },
    moreRules: 'and 2 more rules',
    moreGuidelines: 'and 2 more guidelines',
  },
} as const;

/** Scrolls the island into view and waits until it is hydrated (radios enabled). */
async function hydrated(change: Locator) {
  await change.locator('.case__visual').scrollIntoViewIfNeeded();
  const radios = change.getByRole('radio');
  await expect(radios.first()).toBeEnabled();
  return radios;
}
/**
 * Picks the next segment by keyboard (Input Lea 22.12.2026): an arrow key moves the focus
 * and selects, as in the radio group pattern.
 */
async function next(
  page: Page,
  group: Locator,
  from: string,
  to: string,
  key: 'ArrowRight' | 'ArrowLeft' | 'ArrowDown' = 'ArrowRight',
) {
  const checked = group.getByRole('radio', { name: from, exact: true });
  await expect(checked).toHaveAttribute('aria-checked', 'true');
  await checked.focus();
  await page.keyboard.press(key);
  const target = group.getByRole('radio', { name: to, exact: true });
  await expect(target).toBeFocused();
  await expect(target).toHaveAttribute('aria-checked', 'true');
  await expect(checked).toHaveAttribute('aria-checked', 'false');
}

for (const locale of ['de', 'en'] as const) {
  const l = labels[locale];
  test(`knowledge island (${locale}): both views and the components work by keyboard`, async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await page.goto(page_(locale));
    const change = page.locator('#change-1');
    await hydrated(change);
    const view = change.getByTestId('knowledge-view');
    // "For AI" first and selected: the view for people is generated from the AI data.
    const audience = change.getByRole('radiogroup', { name: l.audience });
    await expect(audience.getByRole('radio')).toHaveText([l.ai, l.human]);
    await expect(view).toHaveAttribute('data-component', 'button');
    await expect(view).toHaveAttribute('data-audience', 'ai');
    const codeBlock = change.getByTestId('knowledge-code');
    // The KDB writes the gear with the emoji variation selector (U+FE0F).
    await expect(codeBlock).toContainText(/⚙\uFE0F? Variant/);
    await expect(codeBlock).toContainText('"variant"');
    await expect(codeBlock).toContainText('// guidelines.md · ## Regeln');

    const components = change.getByRole('radiogroup', { name: l.component });
    await next(page, components, 'Button', 'Accordion');
    await expect(view).toHaveAttribute('data-component', 'accordion');
    await expect(codeBlock).toContainText('"accordion"');
    await expect(codeBlock).not.toContainText(/⚙\uFE0F? Variant/);

    // The rules are German in both locales; only the first three show, then an ellipsis
    // that says how many are left out (Accordion has five rules).
    const rules = codeBlock.locator('[lang="de"]');
    await expect(rules).toHaveCount(3);
    await expect(rules.first()).toContainText('Accordion nur für optionale Inhalte');
    await expect(codeBlock).toContainText(`… ${l.moreRules}`);
    const note = change.getByText('The knowledge base writes its rules in German.');
    if (locale === 'en') await expect(note).toBeVisible();
    else await expect(note).toHaveCount(0);

    await next(page, audience, l.ai, l.human);
    await expect(view).toHaveAttribute('data-audience', 'human');
    await expect(view.getByText('Accordion', { exact: true })).toBeVisible();
    await expect(view.getByText(l.accordion.example, { exact: true })).toBeVisible();

    // Back to Button by the left arrow (wraps from the first segment to the last and back).
    await next(page, components, 'Accordion', 'Button', 'ArrowLeft');
    await expect(view).toHaveAttribute('data-component', 'button');
    await expect(view.getByText(l.headline, { exact: true })).toBeVisible();
    // Only the first guideline, then an ellipsis; screen readers hear how many are left out.
    await expect(view.locator('.knowledge__guideline')).toHaveCount(1);
    const more = view.getByTestId('knowledge-more');
    await expect(more.locator('[aria-hidden="true"]')).toHaveText('…');
    await expect(more.locator('.visually-hidden')).toHaveText(l.moreGuidelines);
    // Headlines are paragraphs, so the case study's heading outline stays unchanged.
    await expect(view.getByRole('heading')).toHaveCount(0);
    // Do/Don't of the first guideline: labels in text, explanations from the KDB.
    const examples = view.getByTestId('knowledge-examples');
    await expect(examples.locator('.knowledge-example__badge')).toHaveText(['Do', 'Don’t']);
    await expect(examples).toContainText(l.button.do);
    await expect(examples).toContainText(l.button.dont);
    // The sample UI is decorative: hidden from screen readers and not focusable.
    const stages = examples.locator('.knowledge-example__stage');
    await expect(stages).toHaveCount(2);
    for (let i = 0; i < 2; i++) {
      await expect(stages.nth(i)).toHaveAttribute('aria-hidden', 'true');
      await expect(stages.nth(i)).toHaveAttribute('inert', '');
    }
    await expect(stages.nth(1).locator('.db-button')).toHaveCount(2);

    // Up/down arrows work too, and Dialog brings its own pair.
    await next(page, components, 'Button', 'Accordion', 'ArrowDown');
    await next(page, components, 'Accordion', 'Dialog', 'ArrowDown');
    await expect(examples).toContainText(l.dialog.do);
    expect(errors).toEqual([]);
  });
}

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('knowledge island shows the default view, the controls are disabled', async ({ page }) => {
    await page.goto(page_('de'));
    const change = page.locator('#change-1');
    const view = change.getByTestId('knowledge-view');
    await expect(view).toBeVisible();
    await expect(view).toHaveAttribute('data-component', 'button');
    await expect(view).toHaveAttribute('data-audience', 'ai');
    await expect(change.getByTestId('knowledge-code')).toContainText('"variant"');
    // Button has six rules: three show, the ellipsis names the other three.
    await expect(change.getByTestId('knowledge-code').locator('[lang="de"]')).toHaveCount(3);
    await expect(change.getByTestId('knowledge-code')).toContainText('… und 3 weitere Regeln');
    const radios = change.getByRole('radio');
    await expect(radios).toHaveCount(5);
    for (let i = 0; i < 5; i++) await expect(radios.nth(i)).toBeDisabled();
  });
});

for (const scheme of ['light', 'dark'] as const) {
  test(`knowledge island has no axe violations in both views (${scheme})`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto(page_('en'));
    const change = page.locator('#change-1');
    await hydrated(change);
    const violations = async () =>
      (await axe(page).include('#change-1').analyze()).violations.map(
        (v) => `${v.id}: ${v.nodes.length}`,
      );
    expect(await violations()).toEqual([]);
    await change.getByRole('radio', { name: labels.en.human, exact: true }).click();
    await expect(change.getByTestId('knowledge-view')).toHaveAttribute('data-audience', 'human');
    await expect(change.getByTestId('knowledge-examples')).toBeVisible();
    expect(await violations()).toEqual([]);
    expect(errors).toEqual([]);
  });
}

/*
 * Change 2 (visual 3A, Input Lea 22.12.2026): a slideshow whose first slide is the animated
 * design review, followed by the release notes. The Custom Color Importer slide stays hidden
 * until Lea delivers its screenshot (Lea, 24.12.2026). Real timers: the run takes about 5.5 s.
 */
const reviewAlt = {
  de: 'Animation einer Design Review in Kiro: Auf die Bitte, die Komponente Button gegen die Library-Konventionen zu prüfen, lädt die Design Power 68 Prüfregeln aus sieben Bereichen und prüft nacheinander Library-Struktur, Abstände und Tokens, Naming, Slots, Code Connect, Accessibility und die Komponentenübersicht. Ergebnis: 65 von 68 Prüfregeln bestanden und drei Befunde, jeweils mit Ort, Regel und Vorschlag: eine zu kleine Trefferzone bei Size Small (hoch), ein fester Abstand statt Spacing-Token (mittel) und ein Layer namens „Frame 12“ (niedrig). Darunter steht die Schaltfläche „Alle beheben“.',
  en: 'Animation of a design review in Kiro: asked to check the Button component against the library conventions, the design power loads 68 checks in seven sections and checks library structure, spacing and tokens, naming, slots, Code Connect, accessibility and the component overview one after the other. Result: 65 of 68 checks passed and three findings, each with location, rule and fix: a target size that is too small for Size Small (high), a fixed gap instead of a spacing token (medium) and a layer called “Frame 12” (low). Below them is a “Fix all” button.',
} as const;
/** Details of the run (Input Lea 22.12.2026): seven sections, findings with location, rule, fix. */
const reviewDetail = {
  de: {
    sections: [
      'Library-Struktur',
      'Abstände und Tokens',
      'Naming',
      'Slots',
      'Code Connect',
      'Accessibility',
      'Komponentenübersicht',
    ],
    severities: ['Hoch', 'Mittel', 'Niedrig'],
    finding: ['Button › Variant=Brand › Frame 12', 'Regel:', 'Vorschlag:'],
    fixAll: 'Alle beheben',
  },
  en: {
    sections: [
      'Library structure',
      'Spacing and tokens',
      'Naming',
      'Slots',
      'Code Connect',
      'Accessibility',
      'Component overview',
    ],
    severities: ['High', 'Medium', 'Low'],
    finding: ['Button › Variant=Brand › Frame 12', 'Rule:', 'Fix:'],
    fixAll: 'Fix all',
  },
} as const;
const releaseNotes = {
  de: {
    alt: 'Animation mit Beispielinhalt: Aus einem Changelog für das Beispiel-Release Core v6.9.0 mit drei Änderungen an Tabs, Button und Dialog schreibt die Design Power nacheinander drei Fassungen: die Release Note für die Website als Markdown, einen Teams-Post und die Release Note für die Figma-Library.',
    outputs: ['Website · release-notes.md', 'Teams-Post', 'Figma · Release Note'],
    version: 'Core v6.9.0',
    example: 'Beispiel',
  },
  en: {
    alt: 'Animation with sample content: from one changelog for the sample release Core v6.9.0 with three changes to tabs, button and dialog, the design power writes three versions one after the other: the release note for the website in Markdown, a Teams post and the release note for the Figma library.',
    outputs: ['Website · release-notes.md', 'Teams post', 'Figma · release note'],
    version: 'Core v6.9.0',
    example: 'Example',
  },
} as const;
const runLabels = {
  de: {
    pause: 'Animation pausieren',
    resume: 'Animation fortsetzen',
    replay: 'Erneut abspielen',
    next: 'Nächstes Bild',
  },
  en: {
    pause: 'Pause animation',
    resume: 'Resume animation',
    replay: 'Play again',
    next: 'Next image',
  },
} as const;
/** Placeholder of the Custom Color Importer screenshot: hidden until Lea delivers it. */
const placeholder = 'placeholder-color-importer';

/** The slideshow of change 2 and its animation, scrolled to the middle of the viewport. */
async function reviewRun(page: Page) {
  const show = page.locator('#change-2 .slideshow');
  const run = show.locator('design-review-run');
  await run.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  return { show, run, slides: show.locator('[data-slideshow-slide]') };
}
/**
 * Visible run controls of the slideshow of an animation: they sit in the caption row below
 * the slides (Input Lea 22.12.2026), not inside the animation.
 */
const visibleControls = (run: Locator) =>
  run.locator('xpath=ancestor::case-slideshow').locator('[data-run-control]:visible');
const revealed = (run: Locator) =>
  run.locator('[data-run-item]:not([data-item-state="pending"])').count();
/** The release notes slide (slide 2 of change 2), made current by keyboard. */
async function releaseNotesRun(page: Page, next: string) {
  const { show, slides } = await reviewRun(page);
  const notes = show.locator('release-notes-run');
  await show.getByRole('button', { name: next }).focus();
  await page.keyboard.press('Enter');
  await expect(slides.nth(1)).toHaveAttribute('data-current', 'true');
  return { show, notes, slides };
}
/** Every item of an animated slide shows, there is no control: the complete static state. */
async function expectStatic(run: Locator) {
  await expect(run).toHaveAttribute('data-state', 'static');
  const items = run.locator('[data-run-item]');
  const total = await items.count();
  expect(total).toBeGreaterThan(5);
  for (let i = 0; i < total; i++) await expect(items.nth(i)).toBeVisible();
  await expect(run.locator('[data-item-state]')).toHaveCount(0);
  await expect(visibleControls(run)).toHaveCount(0);
}

for (const locale of ['de', 'en'] as const) {
  const l = runLabels[locale];
  test(`design review slideshow (${locale}): plays once, pauses, resumes and replays by keyboard`, async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const errors = watchErrors(page);
    await page.goto(page_(locale));
    const { show, run, slides } = await reviewRun(page);
    await expect(slides).toHaveCount(2);
    await expect(slides.nth(0).locator('design-review-run')).toHaveCount(1);
    await expect(run.locator('.visually-hidden')).toHaveText(reviewAlt[locale]);
    const d = reviewDetail[locale];
    await expect(run.locator('.review-run__step .review-run__area')).toHaveText([...d.sections]);
    await expect(run.locator('.review-run__severity')).toHaveText([...d.severities]);
    for (const text of d.finding)
      await expect(run.locator('.review-run__findings')).toContainText(text);
    // "Fix all" closes the findings: drawn as the agent's button, static and decorative
    // (inside the aria-hidden panel, no button role, not focusable).
    const cta = run.locator('.review-run__result > :last-child');
    await expect(cta).toHaveText(d.fixAll);
    await expect(cta.locator('.review-run__cta')).toHaveCount(1);
    await expect(run.locator('.review-run__panel')).toHaveAttribute('aria-hidden', 'true');
    await expect(run.locator('.review-run__panel :is(button, a, [tabindex])')).toHaveCount(0);
    // Slide 2: the release notes, rendered by the site (no image), one source, three versions.
    const notes = slides.nth(1).locator('.release-notes');
    await expect(notes.locator('.visually-hidden')).toHaveText(releaseNotes[locale].alt);
    await expect(notes.locator('img')).toHaveCount(0);
    await expect(notes.locator('.release-notes__out .release-notes__label')).toHaveText([
      ...releaseNotes[locale].outputs,
    ]);
    // The release Core v6.9.0 in the source and each of the three versions, marked as an example.
    await expect(notes.locator('.release-notes__file')).toContainText(releaseNotes[locale].version);
    await expect(notes.locator('.release-notes__example')).toHaveText(releaseNotes[locale].example);
    for (const out of await notes.locator('.release-notes__out').all())
      await expect(out).toContainText(releaseNotes[locale].version);
    // The Figma release note is text and a list, no columns.
    const figma = notes.locator('.release-notes__body--figma');
    await expect(figma.locator('.release-notes__list > li')).toHaveCount(3);
    for (const item of await figma.locator('li').all())
      expect(await item.evaluate((e) => getComputedStyle(e).display)).not.toMatch(/grid|flex/);
    await expect(
      show.locator(`img[src*="${placeholder}"], source[srcset*="${placeholder}"]`),
    ).toHaveCount(0);

    await expect(run).toHaveAttribute('data-state', 'playing');
    const control = show.getByRole('button', { name: l.pause });
    // The control sits in the caption row, outside and below the slide's box, on the line of
    // the caption and aligned right (Input Lea 22.12.2026); only the current slide's shows.
    await expect(visibleControls(run)).toHaveCount(1);
    await expect(control).toHaveAttribute('data-run-control', '0');
    const row = show.locator('.slideshow__caption-row');
    await expect(row.locator('[data-run-control]').first()).toBeVisible();
    const panel = await run.locator('.review-run__panel').boundingBox();
    const box = await control.boundingBox();
    const caption = await row.locator('[data-slideshow-caption]').boundingBox();
    expect(panel && box && caption).toBeTruthy();
    if (panel && box && caption) {
      expect(box.y).toBeGreaterThanOrEqual(panel.y + panel.height);
      expect(box.x + box.width).toBeLessThanOrEqual(panel.x + panel.width + 1);
      expect(box.x).toBeGreaterThan(caption.x + caption.width - 1);
      expect(Math.abs(box.y + box.height / 2 - (caption.y + caption.height / 2))).toBeLessThan(
        box.height,
      );
    }
    await control.focus();
    await page.keyboard.press('Enter');
    await expect(run).toHaveAttribute('data-state', 'paused');
    await expect(show.getByRole('button', { name: l.resume })).toBeFocused();
    const count = await revealed(run);
    await page.waitForTimeout(1500);
    expect(await revealed(run)).toBe(count);
    await page.keyboard.press('Enter');
    await expect(run).toHaveAttribute('data-state', 'playing');
    await expect(run).toHaveAttribute('data-state', 'done', { timeout: 20_000 });
    await expect(show.getByRole('button', { name: l.replay })).toBeFocused();
    expect(await revealed(run)).toBe(await run.locator('[data-run-item]').count());
    // No loop.
    await page.waitForTimeout(3000);
    await expect(run).toHaveAttribute('data-state', 'done');
    await page.keyboard.press('Enter');
    await expect(run).toHaveAttribute('data-state', 'playing');

    // Leaving the slide pauses the run.
    await show.getByRole('button', { name: l.next }).focus();
    await page.keyboard.press('Enter');
    await expect(slides.nth(1)).toHaveAttribute('data-current', 'true');
    await expect(run).toHaveAttribute('data-state', 'paused');
    // Its control goes with it: only the release notes' control can show now.
    await expect(show.locator('[data-run-control="0"]')).toBeHidden();
    await expect(visibleControls(run)).toHaveCount(1);
    await expect(visibleControls(run).first()).toHaveAttribute('data-run-control', '1');
    expect(errors).toEqual([]);
  });
}

for (const locale of ['de', 'en'] as const) {
  const l = runLabels[locale];
  test(`release notes slide (${locale}): waits for its slide, writes the base first, pauses, resumes and replays by keyboard`, async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const errors = watchErrors(page);
    await page.goto(page_(locale));
    const { show } = await reviewRun(page);
    const notes = show.locator('release-notes-run');
    // Not the current slide yet: armed, but nothing plays.
    await expect(notes).toHaveAttribute('data-state', 'ready');
    await page.waitForTimeout(800);
    expect(await revealed(notes)).toBe(0);
    await releaseNotesRun(page, l.next);
    await expect(notes).toHaveAttribute('data-state', 'playing');
    await expect(notes.locator('.visually-hidden')).toHaveText(releaseNotes[locale].alt);

    // The shared base is complete before the first version starts.
    const outputs = notes.locator('.release-notes__out [data-run-item]');
    await expect(outputs.first()).not.toHaveAttribute('data-item-state', 'pending', {
      timeout: 10_000,
    });
    for (const item of await notes.locator('.release-notes__source [data-run-item]').all())
      await expect(item).toHaveAttribute('data-item-state', 'done');
    await expect(notes.locator('.release-notes__fan')).toHaveAttribute('data-item-state', 'done');
    // The three versions follow one after the other: the Figma note waits for the website.
    await expect(
      notes.locator('.release-notes__out').nth(2).locator('[data-run-item]').first(),
    ).toHaveAttribute('data-item-state', 'pending');

    const control = show.getByRole('button', { name: l.pause });
    await control.focus();
    await page.keyboard.press('Enter');
    await expect(notes).toHaveAttribute('data-state', 'paused');
    await expect(show.getByRole('button', { name: l.resume })).toBeFocused();
    const count = await revealed(notes);
    await page.waitForTimeout(1500);
    expect(await revealed(notes)).toBe(count);
    await page.keyboard.press('Space');
    await expect(notes).toHaveAttribute('data-state', 'playing');
    await expect(notes).toHaveAttribute('data-state', 'done', { timeout: 20_000 });
    await expect(show.getByRole('button', { name: l.replay })).toBeFocused();
    expect(await revealed(notes)).toBe(await notes.locator('[data-run-item]').count());
    await expect(notes.locator('[data-item-state="active"]')).toHaveCount(0);
    // No loop.
    await page.waitForTimeout(2000);
    await expect(notes).toHaveAttribute('data-state', 'done');
    await page.keyboard.press('Enter');
    await expect(notes).toHaveAttribute('data-state', 'playing');
    expect(await revealed(notes)).toBeLessThan(await notes.locator('[data-run-item]').count());

    // Leaving the slide (back to the first, the slideshow wraps) pauses the run.
    await show.getByRole('button', { name: runLabels[locale].next }).focus();
    await page.keyboard.press('Enter');
    await expect(show.locator('[data-slideshow-slide]').nth(0)).toHaveAttribute(
      'data-current',
      'true',
    );
    await expect(notes).toHaveAttribute('data-state', 'paused');
    expect(errors).toEqual([]);
  });

  test(`release notes slide shows the complete static state with reduced motion (${locale})`, async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(page_(locale));
    const { notes } = await releaseNotesRun(page, l.next);
    await expectStatic(notes);
    for (const out of await notes.locator('.release-notes__out').all())
      await expect(out).toContainText(releaseNotes[locale].version);
    await page.waitForTimeout(1000);
    await expect(notes).toHaveAttribute('data-state', 'static');
    expect(errors).toEqual([]);
  });
}

for (const setting of ['reduced motion', 'data-motion off', 'data-motion reduced'] as const) {
  test(`release notes shows the complete static state (${setting})`, async ({ page }) => {
    const errors = watchErrors(page);
    if (setting === 'reduced motion') await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(page_('en'));
    if (setting !== 'reduced motion') {
      const level = setting === 'data-motion off' ? 'off' : 'reduced';
      await page.evaluate((l) => document.documentElement.setAttribute('data-motion', l), level);
    }
    const { notes } = await releaseNotesRun(page, runLabels.en.next);
    await expectStatic(notes);
    expect(errors).toEqual([]);
  });
}

for (const setting of ['reduced motion', 'data-motion off', 'data-motion reduced'] as const) {
  test(`design review shows the end state without control (${setting})`, async ({ page }) => {
    const errors = watchErrors(page);
    if (setting === 'reduced motion') await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(page_('de'));
    if (setting !== 'reduced motion') {
      const level = setting === 'data-motion off' ? 'off' : 'reduced';
      await page.evaluate((l) => document.documentElement.setAttribute('data-motion', l), level);
    }
    const { run } = await reviewRun(page);
    await expect(run).toHaveAttribute('data-state', 'static');
    const items = run.locator('[data-run-item]');
    const total = await items.count();
    expect(total).toBeGreaterThan(5);
    for (let i = 0; i < total; i++) await expect(items.nth(i)).toBeVisible();
    await expect(visibleControls(run)).toHaveCount(0);
    // Stays static.
    await page.waitForTimeout(1000);
    await expect(run).toHaveAttribute('data-state', 'static');
    expect(errors).toEqual([]);
  });
}

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('design review slideshow shows all slides stacked, without controls', async ({ page }) => {
    await page.goto(page_('en'));
    const slides = page.locator('#change-2 [data-slideshow-slide]');
    await expect(slides).toHaveCount(2);
    for (let i = 0; i < 2; i++) await expect(slides.nth(i)).toBeVisible();
    await expect(slides.nth(1).locator('.release-notes__out')).toHaveCount(3);
    const notes = page.locator('#change-2 release-notes-run');
    await expect(notes).toHaveAttribute('data-state', 'static');
    const lines = notes.locator('[data-run-item]');
    for (let i = 0; i < (await lines.count()); i++) await expect(lines.nth(i)).toBeVisible();
    await expect(visibleControls(notes)).toHaveCount(0);
    const run = page.locator('#change-2 design-review-run');
    await expect(run).toHaveAttribute('data-state', 'static');
    await expect(run.locator('.visually-hidden')).toHaveText(reviewAlt.en);
    const items = run.locator('[data-run-item]');
    for (let i = 0; i < (await items.count()); i++) await expect(items.nth(i)).toBeVisible();
    await expect(visibleControls(run)).toHaveCount(0);
    await expect(page.locator('#change-2 [data-slideshow-controls]:visible')).toHaveCount(0);
  });
});

for (const scheme of ['light', 'dark'] as const) {
  test(`design review slideshow has no axe violations when done (${scheme})`, async ({ page }) => {
    test.setTimeout(60_000);
    const errors = watchErrors(page);
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto(page_('en'));
    const { run, show } = await reviewRun(page);
    await expect(run).toHaveAttribute('data-state', 'done', { timeout: 20_000 });
    // The last item is still fading in when the run is done.
    await run.evaluate((e) =>
      Promise.all(e.getAnimations({ subtree: true }).map((a) => a.finished)),
    );
    const violations = async () =>
      (await axe(page).include('#changes').analyze()).violations.map(
        (v) => `${v.id}: ${v.nodes.length}`,
      );
    expect(await violations()).toEqual([]);
    // The release notes slide, current.
    await show.getByRole('button', { name: runLabels.en.next }).focus();
    await page.keyboard.press('Enter');
    await expect(show.locator('[data-slideshow-slide]').nth(1)).toHaveAttribute(
      'data-current',
      'true',
    );
    // The release notes play once; measure the settled end state.
    const notes = show.locator('release-notes-run');
    await expect(notes).toHaveAttribute('data-state', 'done', { timeout: 20_000 });
    await show.evaluate((e) =>
      Promise.all(e.getAnimations({ subtree: true }).map((a) => a.finished)),
    );
    expect(await violations()).toEqual([]);
    expect(errors).toEqual([]);
  });
}
