import { expect, test } from '@playwright/test';

test.describe('home page without JavaScript (Requirement 1.7, 13.2)', () => {
  test.use({ javaScriptEnabled: false });

  test('shows name, role, intro line and the prompt with four suggestions', async ({ page }) => {
    await page.goto('/de/');
    await expect(
      page.getByText('Ich bin Lea, Design Engineer und Design System Specialist.'),
    ).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Frag LeAI' })).toBeVisible();
    await expect(page.getByText('LeAI ist meine digitale Persona.')).toBeVisible();
    const suggestions = page.getByRole('navigation', { name: 'Vorschläge' }).getByRole('link');
    await expect(suggestions).toHaveCount(4);
  });

  test('suggestions are plain links to their evidence', async ({ page }) => {
    await page.goto('/en/');
    const nav = page.getByRole('navigation', { name: 'Suggestions' });
    await expect(nav.getByRole('link', { name: 'Show me the DB Design System' })).toHaveAttribute(
      'href',
      '/en/work/db-design-system/',
    );
    await expect(
      nav.getByRole('link', { name: 'How do you use AI in your work?' }),
    ).toHaveAttribute('href', '/en/work/working-with-ai/');
    await expect(
      nav.getByRole('link', { name: 'Which role are you looking for?' }),
    ).toHaveAttribute('href', '/en/ask/#job-match');
    await expect(nav.getByRole('link', { name: 'CV as PDF' })).toHaveAttribute('href', '/en/cv/');

    await nav.getByRole('link', { name: 'Show me the DB Design System' }).click();
    await expect(page).toHaveURL(/\/en\/work\/db-design-system\/$/);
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
  // Work: the DB Design System with two chapters, then the other projects (only STIHL direct
  // since STIHL Career and Riese & Müller are hidden drafts, Lea 23.12.2026), then Tides as an
  // inactive card without a link (Lea, 29.12.2026).
  await expect(page.locator('#work .project-card--chapter')).toHaveCount(2);
  await expect(page.locator('#projects .project-card')).toHaveCount(2);
  await expect(page.locator('#projects .project-card__link')).toHaveCount(1);
  await expect(page.locator('#projects .project-card--soon a')).toHaveCount(0);
  await expect(page.locator('#projects .project-card--soon .project-card__soon')).toHaveText(
    'Coming soon',
  );
  // About: skills and milestones as parts of the block.
  await expect(page.locator('#about #skills')).toHaveCount(1);
  await expect(page.locator('#about .milestones__item')).toHaveCount(3);
  // Milestones as in the CV (Lea, 24.12.2026).
  await expect(page.locator('#about .milestones')).toContainText('2022–2026');
  await expect(page.locator('#about .milestones')).toContainText('DB Fernverkehr AG');
  await expect(page.locator('#about .milestones')).toContainText('Junior to Senior Art Director');
});

test('the skill explorer shows context and evidence for the picked skill', async ({ page }) => {
  await page.goto('/de/#skills');
  const skills = page.locator('#skills');
  const skill = skills.getByRole('button', { name: 'KI-Orchestrierung' });
  await skill.click();
  await expect(skill).toHaveAttribute('aria-pressed', 'true');
  const detail = skills.locator('.skills__detail');
  await expect(detail).toContainText('Kiro-Power');
  await expect(detail.getByRole('link', { name: /Zur Case Study/ })).toHaveAttribute(
    'href',
    /^\/de\/work\/[a-z0-9-]+\/#[a-z0-9-]+$/,
  );
  await expect(skills.getByRole('radio')).toHaveCount(0);
  // Only the core skills are on the home page, marked as a selection with a link to all.
  await expect(skills.getByRole('button', { name: 'Zusammenarbeit' })).toHaveCount(0);
  // Tools work like skills, with context, and Soft Skills come last.
  await skills.getByRole('button', { name: 'Git & GitHub' }).click();
  await expect(detail).toContainText('Projektplanung');
  await expect(skills.locator('.skills__field-title')).toHaveText([
    'Design Systems',
    'Design Engineering mit KI',
    'Tools',
    'Soft Skills',
  ]);
  // Order within the groups (Input Lea 20.12.2026).
  const chips = (title: string) =>
    skills.locator('.skills__field', { hasText: title }).getByRole('button');
  await expect(chips('Design Engineering mit KI')).toHaveText([
    'KI-Orchestrierung',
    'Wissensmodellierung',
    'Design-to-Code',
    'Frontend-Entwicklung',
  ]);
  await expect(chips('Tools')).toHaveText([
    'Figma',
    'Figma Code Connect',
    'Git & GitHub',
    'Kiro (Claude)',
    'Storybook',
    'TypeScript',
  ]);
  await expect(page.getByRole('link', { name: 'Gesamter Lebenslauf' })).toHaveAttribute(
    'href',
    '/de/cv/',
  );
});

// Chapter 2 card: the knowledge base next to the documentation (Input Lea 22.12.2026).
for (const locale of ['de', 'en'] as const) {
  test(`the chapter 2 card shows the knowledge base composite (${locale})`, async ({ page }) => {
    await page.goto(`/${locale}/`);
    const media = page
      .locator('#work .project-card--chapter')
      .nth(1)
      .locator('.project-card__media');
    await expect(media).toHaveCount(1);
    for (const mode of ['light', 'dark']) {
      const source = media
        .locator(`.project-card__shot--wide picture.case__visual-picture--${mode} source`)
        .first();
      await expect(source).toHaveAttribute('srcset', new RegExp(`kdb-card-${locale}-${mode}\\.`));
      const narrow = media
        .locator(`.project-card__shot--narrow picture.case__visual-picture--${mode} source`)
        .first();
      await expect(narrow).toHaveAttribute(
        'srcset',
        new RegExp(`kdb-card-mobile-${locale}-${mode}\\.`),
      );
    }

    // Phones: the media area is 4:5, narrower than 9:10, so the stacked view replaces the wide one.
    await page.setViewportSize({ width: 390, height: 844 });
    await media.scrollIntoViewIfNeeded();
    await expect(media.locator('.project-card__shot--narrow')).toBeVisible();
    await expect(media.locator('.project-card__shot--wide')).toBeHidden();
  });
}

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
