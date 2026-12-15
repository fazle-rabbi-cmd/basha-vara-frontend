import { test, expect } from '@playwright/test';

const dashboardRoutes = [
  '/tenant/dashboard',
  '/landlord/dashboard',
  '/moderator/dashboard',
  '/admin/dashboard',
];

test.describe('Protected dashboard routes', () => {
  for (const route of dashboardRoutes) {
    test(`redirects unauthenticated ${route} to login`, async ({ page }) => {
      await page.goto(route);
      await expect(page).toHaveURL(/\/login\/?(?:\?.*)?$/);
      await expect(page.locator('form')).toBeVisible();
    });
  }

  test('keeps public property catalog reachable', async ({ page }) => {
    await page.goto('/properties');
    await expect(page).toHaveURL(/\/properties\/?(?:\?.*)?$/);
  });

  test('does not overflow at a mobile viewport', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'Mobile Chrome', 'Mobile smoke assertion');
    await page.goto('/');

    const viewportWidth = page.viewportSize()?.width ?? 0;
    expect(viewportWidth).toBeLessThanOrEqual(430);

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(hasHorizontalOverflow).toBe(false);
  });
});
