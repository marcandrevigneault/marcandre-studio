import { expect, test } from '@playwright/test';

// The site is light-only; the login field used to switch to a dark surface when the
// OS was in dark mode, leaving dark text on a black box.
test('password field stays readable when the OS is in dark mode', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/admin/login');
  const field = page.locator('#pw');
  const [bg, ink] = await field.evaluate((el) => {
    const s = getComputedStyle(el);
    return [s.backgroundColor, s.color];
  });
  expect(bg).toBe('rgb(255, 255, 255)');
  expect(ink).not.toBe(bg);
});
