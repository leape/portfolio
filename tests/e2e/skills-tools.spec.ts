import { expect, test, type Locator } from '@playwright/test';

// Skills and tools look the same everywhere (Lea, 23.12.2026). Interactive chips on the
// home page are outlined, static chips on the CV and case pages are filled.
const look = (chip: Locator) =>
  chip.evaluate((el) => {
    const s = getComputedStyle(el);
    return {
      height: Math.round(el.getBoundingClientRect().height),
      padding: s.padding,
      borderRadius: s.borderRadius,
      borderWidth: s.borderWidth,
      borderColor: s.borderColor,
      background: s.backgroundColor,
      color: s.color,
      fontSize: s.fontSize,
      fontWeight: s.fontWeight,
      fontFamily: s.fontFamily,
      whiteSpace: s.whiteSpace,
    };
  });

for (const scheme of ['light', 'dark'] as const) {
  test(`skills and tools share one chip look (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });

    // CV: tools are a field of chips like the skills, before Soft Skills. Two groups: target
    // role first, then further skills and tools (CV questions Q40, Lea 23.12.2026).
    await page.goto('/de/cv/');
    const cv = page.locator('#skills');
    await expect(cv.locator('dl, dt, dd')).toHaveCount(0);
    await expect(cv.locator('.cv__group-title')).toHaveText([
      'Kern-Skills und -Tools',
      'Weitere Skills und Tools',
    ]);
    // Design Systems and Design Engineering with AI as two fields, both whole in the core
    // group (Lea, 24.12.2026, round 4).
    await expect(cv.locator('.cv__subtitle')).toHaveText([
      'Design Systems',
      'Design Engineering mit KI',
      'Tools',
      'UX/UI-Design',
      'Leadership und Strategie',
      'Tools',
      'Soft Skills',
    ]);
    const cvSkill = cv.locator('.skill-chip', { hasText: 'Research' });
    const cvTool = cv.locator('.skill-chip', { hasText: /^Jira$/ });
    await expect(cvTool).toBeVisible();
    const staticLook = await look(cvSkill);
    expect(await look(cvTool)).toEqual(staticLook);

    // Case page: skills, then the tools on a new row (Lea, 24.12.2026), same static chips as
    // on the CV.
    await page.goto('/de/work/db-design-system/');
    const used = page.locator('#skills-used');
    const rows = used.locator('.skill-summary__skills');
    await expect(rows).toHaveCount(2);
    await expect(rows.nth(0).locator('.skill-chip', { hasText: /^Figma$/ })).toHaveCount(0);
    await expect(rows.nth(1).locator('.skill-chip', { hasText: /^Figma$/ })).toHaveCount(1);
    expect(await look(used.locator('.skill-chip', { hasText: 'Research' }))).toEqual(staticLook);
    expect(await look(used.locator('.skill-chip', { hasText: /^Figma$/ }))).toEqual(staticLook);

    // Home: interactive chips, outlined; skills and tools alike, same size as the static ones.
    await page.goto('/de/');
    const home = page.locator('#skills');
    await home.scrollIntoViewIfNeeded();
    const homeSkill = home.getByRole('button', { name: 'Wissensmodellierung' });
    const homeTool = home.getByRole('button', { name: 'Storybook' });
    await expect(homeTool).toBeVisible();
    const interactiveLook = await look(homeSkill);
    expect(await look(homeTool)).toEqual(interactiveLook);
    for (const key of ['height', 'padding', 'borderRadius', 'borderWidth', 'fontSize'] as const) {
      expect(interactiveLook[key], key).toEqual(staticLook[key]);
    }
  });
}
