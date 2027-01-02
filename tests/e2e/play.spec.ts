import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// Play mode (easter eggs): a layer over the site. The egg button in the settings turns it
// on and off; the easter eggs work only while it is on.

const settingsButton = (page: Page) => page.getByRole('button', { name: /Sprache und Farbschema/ });
const settingsPanel = (page: Page) => page.getByRole('group', { name: 'Sprache und Farbschema' });
const eggButton = (page: Page) => settingsPanel(page).getByRole('button', { name: 'Eiersuche' });
const counterText = (page: Page) => page.locator('[data-play-counter-text]');
const logo = (page: Page) => page.getByRole('link', { name: 'Lea Perchermeier, Startseite' });
const root = (page: Page) => page.locator('html');

async function openSettings(page: Page) {
  await page.locator('.settings[data-hydrated]').waitFor({ state: 'attached' });
  await settingsButton(page).click();
  await expect(settingsPanel(page)).toBeVisible();
}

async function playOn(page: Page) {
  await page.waitForFunction(() => typeof window.lea?.play === 'function');
  await page.evaluate(() => window.lea?.play());
}

test('without play mode the site shows only the egg button', async ({ page }) => {
  await page.goto('/de/');
  const root = page.locator('html');
  await expect(root).not.toHaveAttribute('data-play', /.*/);
  await expect(root).not.toHaveAttribute('data-play-unlocked', /.*/);
  await expect(page.locator('.play-counter')).toBeHidden();
  await openSettings(page);
  await expect(eggButton(page)).toHaveAttribute('aria-pressed', 'false');
});

test('the egg button turns play mode on and off; it is no easter egg itself', async ({ page }) => {
  await page.goto('/de/');
  await openSettings(page);
  await eggButton(page).hover();
  await expect(page.getByRole('tooltip')).toHaveText('Eiersuche starten');
  await eggButton(page).click();
  await expect(page.locator('html')).toHaveAttribute('data-play', '');
  await eggButton(page).hover();
  await expect(page.getByRole('tooltip')).toHaveText('Eiersuche beenden');
  await expect(eggButton(page)).toHaveAttribute('aria-pressed', 'true');
  await expect(counterText(page)).toHaveText('0/6 Easter Eggs entdeckt');
  await expect(page.getByRole('status').getByText(/6 Easter Eggs versteckt/)).toBeVisible();

  // The state survives a reload and is applied before the scripts run.
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-play', '');

  // Off again; the counter stays.
  await openSettings(page);
  await eggButton(page).click();
  await expect(page.locator('html')).not.toHaveAttribute('data-play', /.*/);
  await expect(page.locator('.play-counter')).toBeVisible();
});

test('the console greets, lists commands, catches typos and counts the first command', async ({
  page,
}) => {
  const logs: string[] = [];
  page.on('console', (message) => logs.push(message.text()));
  await page.goto('/de/');
  await page.waitForFunction(() => typeof window.lea?.help === 'function');
  expect(logs.join('\n')).toContain('lea.help()');
  await page.evaluate(() => window.lea?.help());
  await expect.poll(() => logs.join('\n')).toContain('lea.tokens()');
  await expect(page.locator('html')).toHaveAttribute('data-play-unlocked', '');
  await expect(page.locator('html')).not.toHaveAttribute('data-play', /.*/);
  await page.evaluate(() => (window.lea as unknown as Record<string, () => void>)['paly']?.());
  await expect.poll(() => logs.join('\n')).toContain('Meintest du lea.play()?');
  await page.evaluate(() => window.lea?.tokens());
  await expect.poll(() => logs.join('\n')).toContain('--background');
  await page.evaluate(() => window.lea?.eggs());
  await expect.poll(() => logs.join('\n')).toContain('1 von 6 gefunden');
  await page.evaluate(() => window.lea?.reset());
  await expect(counterText(page)).toHaveText('0/6 Easter Eggs entdeckt');
});

test('lea.comicsans() sets the page in Comic Sans for ten seconds or until called again', async ({
  page,
}) => {
  await page.clock.install();
  await page.goto('/de/');
  await page.waitForFunction(() => typeof window.lea?.comicsans === 'function');
  const title = page.locator('.hero__title');
  const comic = () => page.evaluate(() => window.lea?.comicsans());
  await expect(title).not.toHaveCSS('font-family', /Comic Sans/);
  await comic();
  await expect(title).toHaveCSS('font-family', /^"Comic Sans MS"/);
  await expect(page.locator('body')).toHaveCSS('font-family', /^"Comic Sans MS"/);
  await comic();
  await expect(title).not.toHaveCSS('font-family', /Comic Sans/);
  await comic();
  await expect(title).toHaveCSS('font-family', /^"Comic Sans MS"/);
  await page.clock.fastForward(10_000);
  await expect(title).not.toHaveCSS('font-family', /Comic Sans/);
});

test('lea.play() in the console turns the mode on and counts as an easter egg', async ({
  page,
}) => {
  await page.goto('/de/');
  await page.waitForFunction(() => typeof window.lea?.play === 'function');
  const reply = await page.evaluate(() => window.lea?.play());
  expect(reply).toContain('Eiersuche gestartet');
  await expect(page.locator('html')).toHaveAttribute('data-play', '');
  await expect(counterText(page)).toHaveText('1/6 Easter Eggs entdeckt');
  await expect(page.getByRole('status').getByText(/Geheimcode in der Konsole/)).toBeVisible();
  await openSettings(page);
  await expect(eggButton(page)).toHaveAttribute('aria-pressed', 'true');
});

test('without play mode the logo stays a plain link, also on the home page', async ({ page }) => {
  await page.goto('/de/');
  await page.locator('.settings[data-hydrated]').waitFor({ state: 'attached' });
  for (let i = 0; i < 5; i += 1) await logo(page).click();
  await expect(page.locator('html')).not.toHaveAttribute('data-play', /.*/);
  await expect(page.locator('.play-bubble')).toHaveCount(0);
});

test('in play mode five quick clicks tickle the logo', async ({ page }) => {
  await page.goto('/de/');
  await playOn(page);
  await page.mouse.wheel(0, 1500);
  // Clicks at the point, like a person, without waiting for the squish to settle.
  const box = await logo(page).boundingBox();
  if (!box) throw new Error('logo not visible');
  for (let i = 0; i < 5; i += 1) {
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  }
  await expect(page).toHaveURL(/\/de\/$/);
  await expect(page.locator('.play-bubble')).toHaveText('Hey, das kitzelt!');
  await expect(counterText(page)).toHaveText('2/6 Easter Eggs entdeckt');
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

test('on other pages the logo stays a link to the home page', async ({ page }) => {
  await page.goto('/de/cv/');
  await logo(page).click();
  await expect(page).toHaveURL(/\/de\/$/);
});

test('in play mode a colour scheme change grows as an ink blot and is no easter egg', async ({
  page,
}) => {
  await page.goto('/de/');
  await playOn(page);
  await page.waitForFunction(() => typeof window.__playThemeShape === 'function');
  await openSettings(page);
  await settingsPanel(page).getByRole('radio', { name: 'Dunkel' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(counterText(page)).toHaveText('1/6 Easter Eggs entdeckt');
  await expect(page.locator('html')).not.toHaveAttribute('data-theme-transition', /.*/);
});

test('without play mode the colour scheme changes with the standard transition', async ({
  page,
}) => {
  await page.goto('/de/');
  await openSettings(page);
  await settingsPanel(page).getByRole('radio', { name: 'Dunkel' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect(await page.evaluate(() => typeof window.__playThemeShape)).toBe('undefined');
});

test.describe('pride colour scheme', () => {
  const themeSwitch = (page: Page) =>
    settingsPanel(page).getByRole('radiogroup', { name: 'Farbschema' });

  test('is offered only in play mode', async ({ page }) => {
    await page.goto('/de/');
    await openSettings(page);
    await expect(themeSwitch(page).getByRole('radio')).toHaveCount(3);
    await eggButton(page).click();
    await expect(themeSwitch(page).getByRole('radio', { name: 'Pride' })).toBeVisible();
  });

  test('is light only and gives the stored scheme back when play mode ends', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('theme', 'dark'));
    await page.goto('/de/');
    await playOn(page);
    await openSettings(page);
    await themeSwitch(page).getByRole('radio', { name: 'Pride' }).click();
    const root = page.locator('html');
    await expect(root).toHaveAttribute('data-pride', '');
    await expect(root).toHaveAttribute('data-theme', 'light');
    // Choosing it is the easter egg "pride".
    await expect(counterText(page)).toHaveText('2/6 Easter Eggs entdeckt');
    expect(await page.evaluate(() => localStorage.getItem('theme'))).toBe('dark');

    // The choice survives a reload, applied before first paint.
    await page.reload();
    await expect(root).toHaveAttribute('data-pride', '');
    await expect(root).toHaveAttribute('data-theme', 'light');

    await page.evaluate(() => window.lea?.stop());
    await expect(root).not.toHaveAttribute('data-pride', /.*/);
    await expect(root).toHaveAttribute('data-theme', 'dark');
  });

  for (const path of ['/de/', '/de/cv/', '/de/work/working-with-ai/']) {
    test(`derives text, surfaces and lines from the band hue on ${path}`, async ({ page }) => {
      await page.addInitScript(() =>
        localStorage.setItem(
          'play',
          JSON.stringify({ on: true, unlocked: true, pride: true, found: [] }),
        ),
      );
      await page.goto(path);
      await expect(page.locator('html')).toHaveAttribute('data-pride', '');
      const result = await page.evaluate(() => {
        const bands = document.querySelectorAll<HTMLElement>(
          'main > .site-section, .cv > *, .case > .case__header, .case > .case__section, .rail, .site-footer',
        );
        const tokens = [
          '--background',
          '--foreground',
          '--muted',
          '--muted-foreground',
          '--primary',
          '--input',
          '--border',
          '--ds-tone',
        ];
        const neutral: string[] = [];
        for (const band of bands) {
          const style = getComputedStyle(band);
          for (const token of tokens) {
            const saturation = Number.parseFloat(style.getPropertyValue(token).split(' ')[1] ?? '');
            if (!(saturation >= 30)) neutral.push(`${band.className}: ${token}`);
          }
        }
        return { bands: bands.length, neutral };
      });
      expect(result.bands).toBeGreaterThan(2);
      expect(result.neutral).toEqual([]);
      const contrast = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();
      expect(contrast.violations.flatMap((v) => v.nodes.map((n) => n.target.join(' ')))).toEqual(
        [],
      );
    });
  }

  for (const scheme of ['light', 'dark'] as const) {
    test(`has no axe violations (system ${scheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.addInitScript(() =>
        localStorage.setItem(
          'play',
          JSON.stringify({ on: true, unlocked: true, pride: true, found: [] }),
        ),
      );
      await page.goto('/de/');
      await expect(page.locator('html')).toHaveAttribute('data-pride', '');
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
    });
  }
});

test.describe('LeAI secret commands', () => {
  async function ask(page: Page, text: string) {
    await page.getByRole('button', { name: /Frag mich etwas über meine Arbeit/ }).click();
    const dialog = page.getByRole('dialog', { name: 'LeAI' });
    await dialog.getByRole('textbox', { name: 'Frag LeAI' }).fill(text);
    await dialog.getByRole('textbox', { name: 'Frag LeAI' }).press('Enter');
    return dialog;
  }

  test('"Gibt es Easter Eggs?" points to the egg, in play mode it gives tips', async ({ page }) => {
    await page.goto('/de/');
    let dialog = await ask(page, 'Gibt es Easter Eggs?');
    await expect(dialog.getByRole('log')).toContainText('da liegt ein Ei');
    await dialog.getByRole('button', { name: 'Chat schließen' }).click();
    await playOn(page);
    dialog = await ask(page, 'easter eggs?');
    await expect(dialog.getByRole('log')).toContainText('1 von 6 gefunden');
    // Five eggs are open: every one gets its tip before the tips start over.
    const more = dialog.getByRole('button', { name: 'Noch ein Tipp' });
    for (let given = 1; given < 5; given++) {
      await more.click();
      await expect(dialog.getByRole('log').getByText(/^Noch einer:/)).toHaveCount(given);
    }
    await expect(dialog.getByRole('log')).not.toContainText('alle Tipps');
    await more.click();
    await expect(dialog.getByRole('log')).toContainText('alle Tipps');
  });

  test('a hard tip offers a more concrete one', async ({ page }) => {
    await page.addInitScript(() =>
      localStorage.setItem(
        'play',
        JSON.stringify({ on: true, unlocked: true, found: ['pride', 'wave', 'logo'] }),
      ),
    );
    await page.goto('/de/');
    const dialog = await ask(page, 'easter eggs?');
    await expect(dialog.getByRole('log')).toContainText('Running Gag');
    await dialog.getByRole('button', { name: 'Geht’s genauer?' }).click();
    await expect(dialog.getByRole('log')).toContainText('immer zu klein');
    await expect(dialog.getByRole('button', { name: 'Geht’s genauer?' })).toHaveCount(0);
    await expect(dialog.getByRole('button', { name: 'Noch ein Tipp' })).toBeVisible();
  });

  test('without play mode they hint at the egg in the settings', async ({ page }) => {
    await page.goto('/de/');
    const dialog = await ask(page, 'Mach das Logo größer!');
    await expect(dialog.getByRole('log')).toContainText('nur bei der Eiersuche');
    await expect(page.locator('html')).not.toHaveAttribute('data-logo-step', /.*/);
  });

  test('"Mach das Logo größer" grows the logo next to the open chat until clicked', async ({
    page,
  }) => {
    await page.goto('/de/');
    await playOn(page);
    const dialog = await ask(page, 'Mach das Logo größer');
    await expect(dialog.getByRole('log')).toContainText('Kommt sofort');
    await expect(page.locator('html')).toHaveAttribute('data-logo-step', '1');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Chat schließen' }).click();
    await expect(dialog).toBeHidden();
    await expect(counterText(page)).toHaveText('2/6 Easter Eggs entdeckt');
    await logo(page).click();
    await expect(page.locator('html')).not.toHaveAttribute('data-logo-step', /.*/);
    await expect(page).toHaveURL(/\/de\/$/);
  });

  test('typing "Logo" offers the command; at the last step reply chips answer', async ({
    page,
  }) => {
    await page.goto('/de/');
    await playOn(page);
    await page.evaluate(() => (document.documentElement.dataset['logoStep'] = '2'));
    await page.getByRole('button', { name: /Frag mich etwas über meine Arbeit/ }).click();
    const dialog = page.getByRole('dialog', { name: 'LeAI' });
    await dialog.getByRole('textbox', { name: 'Frag LeAI' }).fill('Logo');
    await dialog.getByRole('button', { name: 'Kannst du das Logo größer machen?' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-logo-step', '3');
    await dialog.getByRole('button', { name: 'Ja, zu groß' }).click();
    await expect(page.locator('html')).not.toHaveAttribute('data-logo-step', /.*/);
  });

  test('scrolling with the chat closed shrinks the logo again', async ({ page }) => {
    await page.goto('/de/');
    await playOn(page);
    const dialog = await ask(page, 'Mach das Logo größer');
    await expect(page.locator('html')).toHaveAttribute('data-logo-step', '1');
    await dialog.getByRole('button', { name: 'Chat schließen' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.locator('html')).toHaveAttribute('data-logo-step', '1');
    await page.mouse.move(640, 400);
    await page.mouse.wheel(0, 600);
    await expect(page.locator('html')).not.toHaveAttribute('data-logo-step', /.*/);
  });

  test('at the last step it does not grow further and says so', async ({ page }) => {
    await page.goto('/de/');
    await playOn(page);
    await page.evaluate(() => (document.documentElement.dataset['logoStep'] = '3'));
    const dialog = await ask(page, 'Logo größer');
    await expect(dialog.getByRole('log')).toContainText('Größer geht nicht');
    await expect(page.locator('html')).toHaveAttribute('data-logo-step', '3');
  });

  test('"ja, zu groß" after the third step shrinks the logo back', async ({ page }) => {
    await page.goto('/de/');
    await playOn(page);
    await page.evaluate(() => (document.documentElement.dataset['logoStep'] = '3'));
    const dialog = await ask(page, 'ja ist zu groß');
    await expect(dialog.getByRole('log')).toContainText('Zurück auf Normalgröße');
    await expect(page.locator('html')).not.toHaveAttribute('data-logo-step', /.*/);
  });

  test('"detach instance" strips the chat until undone', async ({ page }) => {
    await page.goto('/de/');
    await playOn(page);
    const dialog = await ask(page, 'detach instance');
    await expect(dialog).toHaveClass(/chat--detached/);
    await expect(dialog).toContainText('Detached instance');
    await expect(counterText(page)).toHaveText('2/6 Easter Eggs entdeckt');
    await page.keyboard.press('ControlOrMeta+z');
    await expect(dialog).not.toHaveClass(/chat--detached/);
  });

  test('"rückgängig" in the chat reattaches it', async ({ page }) => {
    await page.goto('/de/');
    await playOn(page);
    const dialog = await ask(page, 'detach instance');
    await expect(dialog).toHaveClass(/chat--detached/);
    const field = dialog.getByRole('textbox', { name: 'Frag LeAI' });
    await field.fill('rückgängig');
    await field.press('Enter');
    await expect(dialog.getByRole('log')).toContainText('Wieder verbunden');
    await expect(dialog).not.toHaveClass(/chat--detached/);
  });
});

test.describe('headline wave', () => {
  test('letters swell near the pointer during the egg hunt and the headline comes back', async ({
    page,
  }) => {
    await page.goto('/de/');
    await playOn(page);
    const title = page.locator('.hero__title');
    const before = await title.boundingBox();
    const text = await title.textContent();
    if (!before) throw new Error('no headline');
    await page.mouse.move(before.x + before.width / 2, before.y + before.height / 2, { steps: 4 });
    await expect(title).toHaveAttribute('data-wave', '');
    await expect(title).toHaveAttribute('aria-label', (text ?? '').trim());
    await expect(counterText(page)).toHaveText('2/6 Easter Eggs entdeckt');
    // The lines do not re-break while the weights change.
    expect(Math.abs(((await title.boundingBox())?.height ?? 0) - before.height)).toBeLessThan(4);
    await page.mouse.move(5, before.y + before.height + 400);
    await expect(title).not.toHaveAttribute('data-wave', /.*/);
    await expect(title).toHaveText(text ?? '');
  });

  test('without the egg hunt the headline stays still', async ({ page }) => {
    await page.goto('/de/');
    const box = await page.locator('.hero__title').boundingBox();
    if (!box) throw new Error('no headline');
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 4 });
    await expect(page.locator('.hero__title')).not.toHaveAttribute('data-wave', /.*/);
  });
});

test.describe('easter eggs on a phone with reduced motion', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/de/');
  });

  test('the headline wave runs on a tap', async ({ page }) => {
    await playOn(page);
    await expect(root(page)).toHaveAttribute('data-play-motion', '');
    await page.waitForFunction(() => typeof window.__playThemeShape === 'function');
    await page.locator('.hero__title').tap();
    await expect(counterText(page)).toHaveText('2/6 Easter Eggs entdeckt');
  });

  test('the colour scheme change grows as an ink blot', async ({ page }) => {
    await playOn(page);
    await page.waitForFunction(() => typeof window.__playThemeShape === 'function');
    await page.evaluate(() => {
      const seen: string[] = [];
      Object.assign(window, { seen });
      new MutationObserver(() => {
        const value = document.documentElement.dataset['themeTransition'];
        if (value) seen.push(value);
      }).observe(document.documentElement, { attributeFilter: ['data-theme-transition'] });
    });
    await openSettings(page);
    await settingsPanel(page).getByRole('radio', { name: 'Pride' }).click();
    await expect(root(page)).toHaveAttribute('data-pride', '');
    expect(await page.evaluate(() => (window as unknown as { seen: string[] }).seen)).toContain(
      'reveal',
    );
  });

  test('outside the egg hunt motion stays reduced', async ({ page }) => {
    await expect(root(page)).not.toHaveAttribute('data-play-motion', /.*/);
    await playOn(page);
    await expect(root(page)).toHaveAttribute('data-play-motion', '');
    await page.evaluate(() => window.lea?.stop());
    await expect(root(page)).not.toHaveAttribute('data-play-motion', /.*/);
  });
});

test('on a computer the easter eggs keep reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/de/');
  await playOn(page);
  await expect(root(page)).toHaveAttribute('data-play', '');
  await expect(root(page)).not.toHaveAttribute('data-play-motion', /.*/);
});
