import { expect, test } from '@playwright/test';

test.describe('home page without JavaScript (Requirement 1.7, 13.2)', () => {
  test.use({ javaScriptEnabled: false });

  test('shows name, role, intro line and the prompt with four suggestions', async ({ page }) => {
    await page.goto('/de/');
    await expect(page.getByText('Lea · Design Engineer · Design Systems')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Frag LeAI' })).toBeVisible();
    await expect(page.getByText('LeAI ist meine digitale Persona.')).toBeVisible();
    const suggestions = page.getByRole('navigation', { name: 'Vorschläge' }).getByRole('link');
    await expect(suggestions).toHaveCount(4);
  });

  test('suggestions are plain links to their evidence', async ({ page }) => {
    await page.goto('/en/');
    const nav = page.getByRole('navigation', { name: 'Suggestions' });
    await expect(
      nav.getByRole('link', { name: 'Show me the DB UX Design System' }),
    ).toHaveAttribute('href', '/en/work/db-ux-design-system/');
    await expect(nav.getByRole('link', { name: 'What can you do?' })).toHaveAttribute(
      'href',
      '/en/#skills',
    );
    await expect(nav.getByRole('link', { name: 'Do you fit our role?' })).toHaveAttribute(
      'href',
      '/en/ask/#job-match',
    );

    await nav.getByRole('link', { name: 'Show me the DB UX Design System' }).click();
    await expect(page).toHaveURL(/\/en\/work\/db-ux-design-system\/$/);
  });

  test('a free question leads to the honest /ask/ page', async ({ page }) => {
    await page.goto('/de/');
    await page.getByRole('textbox', { name: 'Frag LeAI' }).fill('Kannst du React?');
    await page.getByRole('button', { name: 'Frage senden' }).click();
    await expect(page).toHaveURL(/\/de\/ask\/\?q=Kannst/);
    await expect(
      page.getByText('Bisher beantworte ich nur die vorgeschlagenen Fragen.'),
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Passt du zu unserer Stelle?' })).toBeVisible();
  });
});

test('the home has three blocks: work, about, contact (Requirement 1.4)', async ({ page }) => {
  await page.goto('/en/');
  const ids = await page
    .locator('main > section[id]')
    .evaluateAll((sections) => sections.map((s) => s.id));
  expect(ids).toEqual(['work', 'about', 'contact']);
  // Work: the focus project with two chapters, then the earlier projects.
  await expect(page.locator('#work .project-card--chapter')).toHaveCount(2);
  await expect(page.locator('#earlier .project-card')).toHaveCount(3);
  // About: skills and milestones as parts of the block.
  await expect(page.locator('#about #skills')).toHaveCount(1);
  await expect(page.locator('#about .milestones__item')).toHaveCount(3);
});

test('the skill explorer shows context and evidence for the picked skill', async ({ page }) => {
  await page.goto('/de/#skills');
  const skills = page.locator('#skills');
  await skills.getByRole('button', { name: 'Figma-Plugins' }).click();
  await expect(skills.getByRole('button', { name: 'Figma-Plugins' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  const detail = skills.locator('.skills__detail');
  await expect(detail).toContainText('vier Figma-Plugins');
  await expect(detail.getByRole('link', { name: /Zum Beleg/ })).toHaveAttribute(
    'href',
    /^\/de\/work\/[a-z0-9-]+\/#[a-z0-9-]+$/,
  );
  await skills.getByRole('radio', { name: 'Als Tokens' }).click();
  await expect(skills.locator('.skills__tokens')).toContainText('"figma-plugins"');
});

test('project cards are reachable by keyboard with a visible focus ring', async ({ page }) => {
  await page.goto('/en/');
  const link = page.locator('#work .project-card__link').first();
  await link.focus();
  await expect(link).toBeFocused();
  const outline = await page
    .locator('#work .project-card')
    .first()
    .evaluate((card) => getComputedStyle(card).outlineStyle);
  expect(outline).not.toBe('none');
});
