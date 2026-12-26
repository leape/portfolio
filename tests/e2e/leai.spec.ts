import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// LeAI stage 1 with JavaScript (Requirement 13.2–13.7).

test('clicking the prompt opens the chat in a modal dialog with focus in the field', async ({
  page,
}) => {
  await page.goto('/de/');
  const trigger = page.getByRole('button', { name: /Frag mich etwas über meine Arbeit/ });
  await expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
  await trigger.click();

  const dialog = page.getByRole('dialog', { name: 'LeAI' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('LeAI ist meine digitale Persona.');
  await expect(dialog.getByRole('textbox', { name: 'Frag LeAI' })).toBeFocused();
  await expect(page.locator('.ds-overlay')).toBeVisible();
});

test('focusing the prompt alone does not open the dialog (WCAG 3.2.1)', async ({ page }) => {
  await page.goto('/de/');
  const trigger = page.getByRole('button', { name: /Frag mich etwas über meine Arbeit/ });
  await trigger.focus();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'LeAI' })).toBeVisible();
});

test('a suggestion starts the chat instead of jumping', async ({ page }) => {
  await page.goto('/de/');
  await page
    .getByRole('navigation', { name: 'Vorschläge' })
    .first()
    .getByRole('link', { name: 'Was kannst du?' })
    .click();

  await expect(page).toHaveURL(/\/de\/$/);
  const dialog = page.getByRole('dialog', { name: 'LeAI' });
  const log = dialog.getByRole('log');
  await expect(log).toContainText('Was kannst du?');
  await expect(log).toContainText('Ich schaffe Struktur');
  // The question already asked is no longer offered in the dialog.
  await expect(dialog.getByRole('button', { name: 'Was kannst du?' })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Passt du zu unserer Stelle?' }).click();
  await expect(log).toContainText('Meine Skills mit Belegen findest du auf der Startseite');
  await expect(dialog.getByRole('textbox', { name: 'Frag LeAI' })).toBeFocused();
});

test('a free question gets the honest fallback', async ({ page }) => {
  await page.goto('/en/');
  await page.getByRole('button', { name: /Ask me something about my work/ }).click();
  const dialog = page.getByRole('dialog', { name: 'LeAI' });
  await dialog.getByRole('textbox', { name: 'Ask LeAI' }).fill('What is your favourite food?');
  await dialog.getByRole('button', { name: 'Send question' }).click();
  const log = dialog.getByRole('log');
  await expect(log).toContainText('What is your favourite food?');
  await expect(log).toContainText('I cannot answer this question yet.');
  // Fitting questions are offered inside the bubble and start the chat.
  const bubble = log.locator('.chat__row--leai').last();
  await bubble.getByRole('button', { name: 'Tell me about yourself' }).click();
  await expect(log).toContainText('I’m Lea, Design Engineer and Design System Specialist');
  await expect(dialog.getByRole('textbox', { name: 'Ask LeAI' })).toHaveValue('');
});

test('LeAI shows typing dots before the answer', async ({ page }) => {
  await page.goto('/en/');
  await page
    .getByRole('navigation', { name: 'Suggestions' })
    .first()
    .getByRole('link', { name: 'What can you do?' })
    .click();
  const dialog = page.getByRole('dialog', { name: 'LeAI' });
  await expect(dialog.locator('.chat__typing')).toBeVisible();
  await expect(dialog.getByRole('log')).toContainText('I create structure');
  await expect(dialog.locator('.chat__typing')).toHaveCount(0);
});

test('typing suggests fitting questions that start the chat', async ({ page }) => {
  await page.goto('/de/');
  await page.getByRole('button', { name: /Frag mich etwas über meine Arbeit/ }).click();
  const dialog = page.getByRole('dialog', { name: 'LeAI' });
  await dialog.getByRole('textbox', { name: 'Frag LeAI' }).fill('Plug');
  await expect(dialog.getByText('Meinst du', { exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: 'Welche Figma-Plugins hast du gebaut?' }).click();
  await expect(dialog.getByRole('log')).toContainText(
    'Ich habe fünf Figma-Plugins vollständig selbst gebaut.',
  );
  await expect(dialog.getByRole('textbox', { name: 'Frag LeAI' })).toHaveValue('');
});

test('after an answer LeAI offers related questions', async ({ page }) => {
  await page.goto('/de/');
  await page
    .getByRole('navigation', { name: 'Vorschläge' })
    .first()
    .getByRole('link', { name: 'Zeig mir das DB Design System' })
    .click();
  const dialog = page.getByRole('dialog', { name: 'LeAI' });
  await expect(dialog.getByRole('log')).toContainText('Von 2022 bis 2026 war ich Design Lead');
  await expect(dialog.getByText('Passende Fragen')).toBeVisible();
  await expect(
    dialog.getByRole('button', { name: 'Was war dein Beitrag zum Design System?' }),
  ).toBeVisible();
});

test('a free question with typos finds its answer', async ({ page }) => {
  await page.goto('/de/');
  await page.getByRole('button', { name: /Frag mich etwas über meine Arbeit/ }).click();
  const dialog = page.getByRole('dialog', { name: 'LeAI' });
  await dialog
    .getByRole('textbox', { name: 'Frag LeAI' })
    .fill('Arbeitest du mit künstlicher Inteligenz?');
  await dialog.getByRole('textbox', { name: 'Frag LeAI' }).press('Enter');
  await expect(dialog.getByRole('log')).toContainText('KI hilft, ich entscheide.');
});

test('typing a prepared question gets its answer', async ({ page }) => {
  await page.goto('/en/');
  await page.getByRole('button', { name: /Ask me something about my work/ }).click();
  const dialog = page.getByRole('dialog', { name: 'LeAI' });
  await dialog.getByRole('textbox', { name: 'Ask LeAI' }).fill('what can you do');
  await dialog.getByRole('textbox', { name: 'Ask LeAI' }).press('Enter');
  await expect(dialog.getByRole('log')).toContainText('I create structure');
});

test('the contact answer shows the real e-mail address and link', async ({ page }) => {
  // The static HTML holds the address only in its hidden form (spam protection, round 4).
  await page.goto('/de/');
  await page.getByRole('button', { name: /Frag mich etwas über meine Arbeit/ }).click();
  const dialog = page.getByRole('dialog', { name: 'LeAI' });
  await dialog.getByRole('textbox', { name: 'Frag LeAI' }).fill('Wie kann ich dich erreichen?');
  await dialog.getByRole('textbox', { name: 'Frag LeAI' }).press('Enter');
  const log = dialog.getByRole('log');
  await expect(log).toContainText('E-Mail an hallo@lea-perchermeier.de, ich antworte selbst.');
  await expect(log.getByRole('link', { name: 'E-Mail schreiben' })).toHaveAttribute(
    'href',
    'mailto:hallo@lea-perchermeier.de',
  );
});
test('a link in an answer closes the dialog and navigates', async ({ page }) => {
  await page.goto('/de/');
  await page
    .getByRole('navigation', { name: 'Vorschläge' })
    .first()
    .getByRole('link', { name: 'Zeig mir das DB Design System' })
    .click();
  const dialog = page.getByRole('dialog', { name: 'LeAI' });
  await dialog.getByRole('link', { name: /Zur Case Study/ }).click();
  await expect(page).toHaveURL(/\/de\/work\/db-design-system\/#summary$/);
});

test('a same-page link closes the dialog and jumps to the section', async ({ page }) => {
  await page.goto('/de/');
  await page
    .getByRole('navigation', { name: 'Vorschläge' })
    .first()
    .getByRole('link', { name: 'Was kannst du?' })
    .click();
  await page
    .getByRole('dialog')
    .getByRole('link', { name: /Skills mit Belegen/ })
    .click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page).toHaveURL(/\/de\/#skills$/);
});

test('Escape closes the dialog and returns focus to the prompt', async ({ page }) => {
  await page.goto('/de/');
  const trigger = page.getByRole('button', { name: /Frag mich etwas über meine Arbeit/ });
  await trigger.click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

for (const scheme of ['light', 'dark'] as const) {
  test(`open chat has no axe violations (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto('/de/');
    await page
      .getByRole('navigation', { name: 'Vorschläge' })
      .first()
      .getByRole('link', { name: 'Was kannst du?' })
      .click();
    await expect(page.getByRole('dialog').getByRole('log')).toContainText('Ich schaffe Struktur');
    // Measure after the dialog's entry animation, not while it fades in.
    await page.waitForFunction(() =>
      document
        .getAnimations()
        .every((a) => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity),
    );
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
  });
}

test('messages show avatars: Lea’s photo for LeAI, a user icon for visitors', async ({ page }) => {
  await page.goto('/de/');
  await page
    .getByRole('navigation', { name: 'Vorschläge' })
    .first()
    .getByRole('link', { name: 'Was kannst du?' })
    .click();
  const log = page.getByRole('dialog').getByRole('log');
  await expect(log).toContainText('Ich schaffe Struktur');
  const photo = log.locator('img.chat__avatar').first();
  await expect(photo).toHaveAttribute('alt', '');
  await expect(photo).toHaveAttribute('src', /\.webp$/);
  expect(await photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await expect(log.locator('.chat__avatar--user svg')).toHaveCount(1);
});

test('questions without a prepared answer find matching site content', async ({ page }) => {
  await page.goto('/de/');
  await page.getByRole('button', { name: /Frag mich etwas über meine Arbeit/ }).click();
  const dialog = page.getByRole('dialog', { name: 'LeAI' });
  await dialog.getByRole('textbox', { name: 'Frag LeAI' }).fill('Hast du mit Jira gearbeitet?');
  await dialog.getByRole('textbox', { name: 'Frag LeAI' }).press('Enter');
  const log = dialog.getByRole('log');
  await expect(log).toContainText('in meinem Portfolio steht etwas dazu');
  await expect(log.getByRole('link', { name: /Jira/ })).toBeVisible();
});
