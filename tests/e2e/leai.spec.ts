import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';

// LeAI stage 1 with JavaScript (Requirement 13.2–13.7).

test('clicking the prompt opens the chat in a modal dialog with focus in the field', async ({
  page,
}) => {
  await page.goto('/de/');
  const trigger = page.getByRole('button', { name: 'Was möchtest du wissen?' });
  await expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
  await trigger.click();

  const dialog = page.getByRole('dialog', { name: 'LeAI' });
  await expect(dialog).toBeVisible();
  // The note sits below the field, as in the intro, and describes the dialog.
  await expect(dialog).toHaveAccessibleDescription(/^LeAI ist meine digitale Persona\./);
  const note = await dialog.getByText('LeAI ist meine digitale Persona.').boundingBox();
  const field = await dialog.getByRole('textbox', { name: 'Frag LeAI' }).boundingBox();
  expect(note?.y).toBeGreaterThan((field?.y ?? Infinity) + (field?.height ?? 0));
  await expect(dialog.getByRole('textbox', { name: 'Frag LeAI' })).toBeFocused();
  await expect(page.locator('.ds-overlay')).toBeVisible();
});

test('focusing the prompt alone does not open the dialog (WCAG 3.2.1)', async ({ page }) => {
  await page.goto('/de/');
  const trigger = page.getByRole('button', { name: 'Was möchtest du wissen?' });
  await trigger.focus();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'LeAI' })).toBeVisible();
});

test('a suggestion starts the chat instead of jumping', async ({ page }) => {
  await page.goto('/de/');
  await page
    .getByRole('navigation', { name: 'Beispielfragen' })
    .first()
    .getByRole('link', { name: 'Wie setzt du KI in deiner Arbeit ein?' })
    .click();

  await expect(page).toHaveURL(/\/de\/$/);
  const dialog = page.getByRole('dialog', { name: 'LeAI' });
  const log = dialog.getByRole('log');
  await expect(log).toContainText('Wie setzt du KI in deiner Arbeit ein?');
  await expect(log).toContainText('KI hilft, ich entscheide.');
  // The question already asked is no longer offered in the dialog.
  await expect(
    dialog.getByRole('button', { name: 'Wie setzt du KI in deiner Arbeit ein?' }),
  ).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Was ist die Knowledge Database?' }).click();
  await expect(log).toContainText('Die Knowledge Database bündelt das Wissen zum DB Design System');
  await expect(dialog.getByRole('textbox', { name: 'Frag LeAI' })).toBeFocused();
});

test('a free question gets the honest fallback', async ({ page }) => {
  await page.goto('/en/');
  await page.getByRole('button', { name: 'What do you want to know?' }).click();
  const dialog = page.getByRole('dialog', { name: 'LeAI' });
  await dialog.getByRole('textbox', { name: 'Ask LeAI' }).fill('What is the weather like?');
  await dialog.getByRole('button', { name: 'Send question' }).click();
  const log = dialog.getByRole('log');
  await expect(log).toContainText('What is the weather like?');
  await expect(log).toContainText('I cannot answer this question yet.');
  // Fitting questions are offered inside the bubble and start the chat.
  const bubble = log.locator('.chat__row--leai').last();
  await bubble.getByRole('button', { name: 'Tell me about yourself' }).click();
  await expect(log).toContainText('I’m Lea, Senior Design Engineer and Design System Specialist');
  await expect(dialog.getByRole('textbox', { name: 'Ask LeAI' })).toHaveValue('');
});

test('LeAI shows typing dots before the answer', async ({ page }) => {
  await page.goto('/en/');
  await page
    .getByRole('navigation', { name: 'Example questions' })
    .first()
    .getByRole('link', { name: 'How do you use AI in your work?' })
    .click();
  const dialog = page.getByRole('dialog', { name: 'LeAI' });
  await expect(dialog.locator('.chat__typing')).toBeVisible();
  await expect(dialog.getByRole('log')).toContainText('AI helps, I decide.');
  await expect(dialog.locator('.chat__typing')).toHaveCount(0);
});

test('typing suggests fitting questions that start the chat', async ({ page }) => {
  await page.goto('/de/');
  await page.getByRole('button', { name: 'Was möchtest du wissen?' }).click();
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
    .getByRole('navigation', { name: 'Beispielfragen' })
    .first()
    .getByRole('link', { name: 'Was hast du als Design Lead gemacht?' })
    .click();
  const dialog = page.getByRole('dialog', { name: 'LeAI' });
  await expect(dialog.getByRole('log')).toContainText('Als Design Lead war ich von 2022 bis 2026');
  await expect(dialog.getByText('Passende Fragen')).toBeVisible();
  await expect(
    dialog.getByRole('button', { name: 'Was war dein Beitrag zum Design System?' }),
  ).toBeVisible();
});

test('a free question with typos finds its answer', async ({ page }) => {
  await page.goto('/de/');
  await page.getByRole('button', { name: 'Was möchtest du wissen?' }).click();
  const dialog = page.getByRole('dialog', { name: 'LeAI' });
  await dialog
    .getByRole('textbox', { name: 'Frag LeAI' })
    .fill('Arbeitest du mit künstlicher Inteligenz?');
  await dialog.getByRole('textbox', { name: 'Frag LeAI' }).press('Enter');
  await expect(dialog.getByRole('log')).toContainText('KI hilft, ich entscheide.');
});

test('typing a prepared question gets its answer', async ({ page }) => {
  await page.goto('/en/');
  await page.getByRole('button', { name: 'What do you want to know?' }).click();
  const dialog = page.getByRole('dialog', { name: 'LeAI' });
  await dialog.getByRole('textbox', { name: 'Ask LeAI' }).fill('what can you do');
  await dialog.getByRole('textbox', { name: 'Ask LeAI' }).press('Enter');
  await expect(dialog.getByRole('log')).toContainText('I create structure');
});

test('the contact answer shows the real e-mail address and link', async ({ page }) => {
  // The static HTML holds the address only in its hidden form (spam protection, round 4).
  await page.goto('/de/');
  await page.getByRole('button', { name: 'Was möchtest du wissen?' }).click();
  const dialog = page.getByRole('dialog', { name: 'LeAI' });
  await dialog.getByRole('textbox', { name: 'Frag LeAI' }).fill('Wie kann ich dich erreichen?');
  await dialog.getByRole('textbox', { name: 'Frag LeAI' }).press('Enter');
  const log = dialog.getByRole('log');
  await expect(log).toContainText(
    'E-Mail an hallo@lea-perchermeier.de, ich antworte auch selbst – versprochen!',
  );
  await expect(log.getByRole('link', { name: 'E-Mail schreiben' })).toHaveAttribute(
    'href',
    'mailto:hallo@lea-perchermeier.de',
  );
});
test('a link in an answer closes the dialog and navigates', async ({ page }) => {
  await page.goto('/de/');
  await page
    .getByRole('navigation', { name: 'Beispielfragen' })
    .first()
    .getByRole('link', { name: 'Was hast du als Design Lead gemacht?' })
    .click();
  const dialog = page.getByRole('dialog', { name: 'LeAI' });
  await dialog.getByRole('link', { name: /Zur Case Study/ }).click();
  await expect(page).toHaveURL(/\/de\/work\/db-design-system\/#summary$/);
});

test('a same-page link closes the dialog and jumps to the section', async ({ page }) => {
  await page.goto('/de/');
  await page
    .getByRole('navigation', { name: 'Beispielfragen' })
    .first()
    .getByRole('link', { name: 'Welche Rolle suchst du?' })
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
  const trigger = page.getByRole('button', { name: 'Was möchtest du wissen?' });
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
      .getByRole('navigation', { name: 'Beispielfragen' })
      .first()
      .getByRole('link', { name: 'Wie setzt du KI in deiner Arbeit ein?' })
      .click();
    await expect(page.getByRole('dialog').getByRole('log')).toContainText(
      'KI hilft, ich entscheide.',
    );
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

test('messages need no avatars, and only the visitor’s question is a bubble', async ({ page }) => {
  await page.goto('/de/');
  await page
    .getByRole('navigation', { name: 'Beispielfragen' })
    .first()
    .getByRole('link', { name: 'Wie setzt du KI in deiner Arbeit ein?' })
    .click();
  const log = page.getByRole('dialog').getByRole('log');
  await expect(log).toContainText('KI hilft, ich entscheide.');
  await expect(log.locator('img')).toHaveCount(0);
  const background = (selector: string) =>
    log
      .locator(selector)
      .first()
      .evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(await background('.chat__message--leai')).toBe('rgba(0, 0, 0, 0)');
  expect(await background('.chat__message--user')).not.toBe('rgba(0, 0, 0, 0)');
});

for (const width of [360, 1280]) {
  test(`suggestions stay on one row that ends with "Alle Themen" (${width} px)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/de/');
    await page.locator('.hero--tool .prompt__trigger').click();
    const row = page.getByRole('dialog').getByRole('list', { name: 'Beispielfragen' });
    await expect(row.getByRole('button')).toHaveCount(3);
    const chips = page.getByRole('dialog').locator('.chat__offer-row').getByRole('button');
    await expect(chips).toHaveCount(4);
    await expect(chips.last()).toHaveText('Alle Themen');
    await expect(chips.last()).toBeInViewport({ ratio: 1 });
    const tops = await chips.evaluateAll((els) =>
      els.map((el) => Math.round(el.getBoundingClientRect().top)),
    );
    expect(new Set(tops).size).toBe(1);
    // Fades only where there is more to see.
    if (width === 1280) await expect(row).not.toHaveAttribute('data-more', /.*/);
    else await expect(row).toHaveAttribute('data-more', '');
  });
}

test.describe('phone: suggestions swipe sideways', () => {
  test.use({ viewport: { width: 393, height: 760 }, hasTouch: true, isMobile: true });

  /** Swipes left on the row with real touch input and returns how far it scrolled. */
  const swipe = async (page: Page, row: Locator) => {
    const box = await row.boundingBox();
    if (!box) throw new Error('no suggestion row');
    const cdp = await page.context().newCDPSession(page);
    const y = box.y + box.height / 2;
    const at = (x: number, dy = 0) => ({ touchPoints: [{ x, y: y + dy }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', ...at(200) });
    // A finger rarely starts exactly sideways.
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', ...at(200, 1) });
    for (let x = 180; x >= 60; x -= 20) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', ...at(x, 1) });
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    return row.evaluate((el) => el.scrollLeft);
  };

  test('in the chat, also when the first move has no distance', async ({ page }) => {
    await page.goto('/de/');
    await page.locator('.hero--tool .prompt__trigger').tap();
    const row = page.getByRole('dialog').getByRole('list', { name: 'Beispielfragen' });
    await expect(row).toBeVisible();
    // Nothing may cancel the first move: that ends the swipe.
    const cancelled = await row
      .getByRole('button')
      .first()
      .evaluate((el) => {
        const touch = new Touch({ identifier: 1, target: el, clientX: 100, clientY: 100 });
        const init = {
          bubbles: true,
          cancelable: true,
          touches: [touch],
          changedTouches: [touch],
        };
        el.dispatchEvent(new TouchEvent('touchstart', init));
        const move = new TouchEvent('touchmove', init);
        el.dispatchEvent(move);
        return move.defaultPrevented;
      });
    expect(cancelled).toBe(false);
    // The row fades before "Alle Themen" while more questions follow, and no longer at its end.
    await expect(row).toHaveAttribute('data-more', '');
    expect(await swipe(page, row)).toBeGreaterThan(40);
    await row.evaluate((el) => el.scrollTo({ left: el.scrollWidth, behavior: 'instant' }));
    await expect(row).not.toHaveAttribute('data-more', /.*/);
    await expect(
      page.getByRole('dialog').getByRole('button', { name: 'Alle Themen' }),
    ).toBeInViewport({ ratio: 1 });
  });

  test('the chat fills the screen, and the page comes back where it was', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/de/');
    await page.evaluate(() => window.scrollTo({ top: 900, behavior: 'instant' }));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(900);
    await page.locator('.rail__chat').tap();
    const dialog = page.getByRole('dialog', { name: 'LeAI' });
    await expect(dialog).toBeVisible();
    await expect(page.locator('main')).toBeHidden();
    await expect
      .poll(() => dialog.evaluate((el) => el.getBoundingClientRect().toJSON()))
      .toMatchObject({ x: 0, y: 0, width: 393, height: 760 });
    await dialog.getByRole('button', { name: 'Chat schließen' }).tap();
    await expect(dialog).toHaveCount(0);
    await expect(page.locator('main')).toBeVisible();
    expect(await page.evaluate(() => window.scrollY)).toBe(900);
    expect(errors).toEqual([]);
  });

  test('the keyboard stays closed until the field is tapped', async ({ page }) => {
    await page.goto('/de/');
    await page.locator('.hero--tool .prompt__trigger').tap();
    const dialog = page.getByRole('dialog', { name: 'LeAI' });
    const field = dialog.getByRole('textbox', { name: 'Frag LeAI' });
    await expect(dialog).toBeFocused();
    await dialog.getByRole('button', { name: 'Wie setzt du KI in deiner Arbeit ein?' }).tap();
    await expect(dialog.getByRole('log')).toContainText('KI hilft, ich entscheide.');
    await expect(field).not.toBeFocused();
    await dialog.getByRole('button', { name: 'Alle Themen' }).tap();
    await expect(dialog.getByRole('log')).toContainText('Wähle ein Thema:');
    await expect(field).not.toBeFocused();
    await field.tap();
    await expect(field).toBeFocused();
    // Sending closes it again, so the answer gets the whole screen.
    await field.fill('Wie kann ich dich erreichen?');
    await dialog.getByRole('button', { name: 'Frage senden' }).tap();
    await expect(dialog.getByRole('log')).toContainText('hallo@lea-perchermeier.de');
    await expect(field).not.toBeFocused();
  });

  test('in the intro, on one row', async ({ page }) => {
    await page.goto('/de/');
    const row = page.locator('.hero--tool .prompt__suggestions');
    const tops = await row
      .getByRole('link')
      .evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
    expect(tops).toHaveLength(3);
    expect(new Set(tops).size).toBe(1);
    expect(await swipe(page, row)).toBeGreaterThan(40);
    // The page itself stays as wide as the screen.
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(393);
  });
});

test('questions without a prepared answer find matching site content', async ({ page }) => {
  await page.goto('/de/');
  await page.getByRole('button', { name: 'Was möchtest du wissen?' }).click();
  const dialog = page.getByRole('dialog', { name: 'LeAI' });
  await dialog.getByRole('textbox', { name: 'Frag LeAI' }).fill('Hast du mit Jira gearbeitet?');
  await dialog.getByRole('textbox', { name: 'Frag LeAI' }).press('Enter');
  const log = dialog.getByRole('log');
  await expect(log).toContainText('in meinem Portfolio steht etwas dazu');
  await expect(log.getByRole('link', { name: /Jira/ })).toBeVisible();
});

test('tool synonyms find the tool: After Effects leads to Adobe Creative Cloud', async ({
  page,
}) => {
  await page.goto('/de/');
  await page.getByRole('button', { name: 'Was möchtest du wissen?' }).click();
  const dialog = page.getByRole('dialog', { name: 'LeAI' });
  const field = dialog.getByRole('textbox', { name: 'Frag LeAI' });
  await field.fill('Hast du mit After Effects gearbeitet?');
  await field.press('Enter');
  const log = dialog.getByRole('log');
  await expect(log).toContainText('in meinem Portfolio steht etwas dazu');
  await expect(log.getByRole('link', { name: /Adobe Creative Cloud/ })).toBeVisible();
});

test('out-of-scope questions point to the e-mail and are never offered', async ({ page }) => {
  await page.goto('/de/');
  await page.getByRole('button', { name: 'Was möchtest du wissen?' }).click();
  const dialog = page.getByRole('dialog', { name: 'LeAI' });
  const field = dialog.getByRole('textbox', { name: 'Frag LeAI' });
  // Not suggested while typing (catalogue 43.2).
  await field.fill('Gehaltsvorstellung');
  await expect(
    dialog.getByRole('button', { name: 'Was ist deine Gehaltsvorstellung?' }),
  ).toHaveCount(0);
  await field.fill('Wie hoch ist dein Gehalt?');
  await field.press('Enter');
  const log = dialog.getByRole('log');
  await expect(log).toContainText('Über Gehalt spreche ich lieber direkt mit dir');
  await expect(log.getByRole('link', { name: 'E-Mail schreiben' })).toHaveAttribute(
    'href',
    'mailto:hallo@lea-perchermeier.de',
  );
  // Afterwards LeAI offers the general entry questions.
  await expect(dialog.getByRole('button', { name: 'Erzähl mir etwas über dich' })).toBeVisible();
});

test('answers can link to the public DB UX Design System', async ({ page }) => {
  await page.goto('/de/');
  await page.getByRole('button', { name: 'Was möchtest du wissen?' }).click();
  const dialog = page.getByRole('dialog', { name: 'LeAI' });
  const field = dialog.getByRole('textbox', { name: 'Frag LeAI' });
  await field.fill('Theme Builder');
  await field.press('Enter');
  await expect(
    dialog.getByRole('log').getByRole('link', { name: /Zum Theme Builder/ }),
  ).toHaveAttribute('href', 'https://design-system.deutschebahn.com/themebuilder/');
});

test.describe('on a narrow screen', () => {
  test.use({ viewport: { width: 375, height: 740 } });
  test('entry chips show the short text and keep the full question as name (R2.9)', async ({
    page,
  }) => {
    await page.goto('/de/');
    const nav = page.getByRole('navigation', { name: 'Beispielfragen' }).first();
    const ai = nav.getByRole('link', { name: 'Wie setzt du KI in deiner Arbeit ein?' });
    await expect(ai.locator('.suggestion-chip__short')).toBeVisible();
    await expect(ai.locator('.suggestion-chip__short')).toHaveText('Wie nutzt du KI?');
    // Every chip stays on one line and inside the screen.
    for (const chip of await nav.getByRole('link').all()) {
      const box = await chip.boundingBox();
      expect(box?.height ?? 0).toBeLessThan(48);
      // The row swipes sideways; each question on its own fits between the page margins.
      expect(box?.width ?? Infinity).toBeLessThanOrEqual(335);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      375,
    );
  });
});
test('"Alle Themen" in the dialog shows the topics and a topic its questions', async ({ page }) => {
  await page.goto('/de/');
  // The home page offers questions only; the overview lives in the dialog.
  const nav = page.getByRole('navigation', { name: 'Beispielfragen' }).first();
  await expect(nav.getByRole('button', { name: 'Alle Themen' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Was möchtest du wissen?' }).click();
  const dialog = page.getByRole('dialog', { name: 'LeAI' });
  await dialog.locator('.chat__footer').getByRole('button', { name: 'Alle Themen' }).click();
  const log = dialog.getByRole('log');
  await expect(log).toContainText('Wähle ein Thema:');
  await log.getByRole('button', { name: 'Über mich' }).click();
  await expect(log).toContainText('Über mich: Diese Fragen kannst du mir stellen.');
  const bubble = log.locator('.chat__row--leai').last();
  await bubble.getByRole('button', { name: 'Gestaltest du noch selbst?' }).click();
  await expect(log).toContainText('Gestaltest du noch selbst?');
  // From an answer the overview is one click away in the footer.
  await dialog.locator('.chat__footer').getByRole('button', { name: 'Alle Themen' }).click();
  await expect(log.locator('.chat__row--leai').last()).toContainText('Wähle ein Thema:');
});
test('an unknown question can be sent to Lea after a click, and only then', async ({ page }) => {
  const sent: unknown[] = [];
  await page.route('https://stats.lea-perchermeier.de/**', async (route) => {
    sent.push(JSON.parse(route.request().postData() ?? 'null'));
    await route.fulfill({ status: 204 });
  });
  await page.goto('/de/');
  await page.getByRole('button', { name: 'Was möchtest du wissen?' }).click();
  const dialog = page.getByRole('dialog', { name: 'LeAI' });
  await dialog.getByRole('textbox', { name: 'Frag LeAI' }).fill('Quokka Xylofon Zeppelin?');
  await dialog.getByRole('button', { name: 'Frage senden' }).click();
  const log = dialog.getByRole('log');
  await expect(log).toContainText('Diese Frage kann ich noch nicht beantworten.');
  const bubble = log.locator('.chat__row--leai').last();
  await expect(bubble).toContainText('Gesendet wird nur deine Frage, ohne Angaben zu dir.');
  // Outside the live site nothing is counted, and nothing is sent before the click.
  expect(sent).toEqual([]);

  await bubble.getByRole('button', { name: 'Frage an Lea senden' }).click();
  await expect(bubble).toContainText('Danke, deine Frage ist bei mir angekommen.');
  await expect(bubble.getByRole('button', { name: 'Frage an Lea senden' })).toHaveCount(0);
  await expect(dialog.getByRole('textbox', { name: 'Frag LeAI' })).toBeFocused();
  expect(sent).toEqual([{ type: 'question', text: 'Quokka Xylofon Zeppelin?', lang: 'de' }]);
});

test('a failed send says so and keeps the button for another try', async ({ page }) => {
  await page.route('https://stats.lea-perchermeier.de/**', (route) =>
    route.fulfill({ status: 500 }),
  );
  await page.goto('/en/');
  await page.getByRole('button', { name: 'What do you want to know?' }).click();
  const dialog = page.getByRole('dialog', { name: 'LeAI' });
  await dialog.getByRole('textbox', { name: 'Ask LeAI' }).fill('What is the weather like?');
  await dialog.getByRole('button', { name: 'Send question' }).click();
  const bubble = dialog.getByRole('log').locator('.chat__row--leai').last();
  await bubble.getByRole('button', { name: 'Send question to Lea' }).click();
  await expect(bubble).toContainText('Sorry, that didn’t work.');
  await expect(bubble.getByRole('button', { name: 'Send question to Lea' })).toBeEnabled();
});

test('answered questions offer no send button', async ({ page }) => {
  await page.goto('/en/');
  await page
    .getByRole('navigation', { name: 'Example questions' })
    .first()
    .getByRole('link', { name: 'How do you use AI in your work?' })
    .click();
  const dialog = page.getByRole('dialog', { name: 'LeAI' });
  await expect(dialog.getByRole('log')).toContainText('AI helps, I decide.');
  await expect(dialog.getByRole('button', { name: 'Send question to Lea' })).toHaveCount(0);
});

test('a long suggestion fits a phone and never pushes the chat sideways', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/de/');
  await page.getByRole('button', { name: 'Was möchtest du wissen?' }).click();
  const dialog = page.getByRole('dialog', { name: 'LeAI' });
  const field = dialog.getByRole('textbox', { name: 'Frag LeAI' });
  await field.fill('Was ist die Knowledge Database?');
  await field.press('Enter');
  const chip = dialog.getByRole('button', {
    name: 'Wie verhinderst du, dass KI-Agenten allgemeine Lösungen erfinden?',
  });
  await expect(chip).toBeVisible();
  await expect(chip.locator('.suggestion-chip__short')).toHaveText('Wie hältst du KI auf Kurs?');
  const box = (await chip.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
});
