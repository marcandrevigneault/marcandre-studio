import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { createHmac } from 'node:crypto';

// The admin used to have no entry point for a signed-out visitor: its address had to be
// typed by hand on every new device. The footer now carries a quiet door on public pages.
const door = (page: Page) => page.locator('.site-footer .admin-door');

// A local-only session for the isolated test server; never uses production credentials.
async function signIn(context: BrowserContext) {
  const payload = String(Math.floor(Date.now() / 1000) + 3600);
  const signature = createHmac('sha256', 'frontend-tests-only-not-a-production-secret').update(payload).digest('base64url');
  await context.addCookies([{ name: 'mas_session', value: `${payload}.${signature}`, url: 'http://127.0.0.1:4340' }]);
}

// Astro's dev-server toolbar floats over the bottom of small screens and swallows taps
// there. Production has no such toolbar, so it is taken out of the way.
const hideDevToolbar = (page: Page) => page.addStyleTag({ content: 'astro-dev-toolbar { display: none !important; }' });

for (const path of ['/', '/projects/', '/about/']) {
  test(`footer door on ${path} takes a signed-out visitor to the login`, async ({ page }, testInfo) => {
    await page.goto(path);
    await hideDevToolbar(page);
    await expect(door(page)).toHaveText('Connexion');
    await expect(door(page)).toHaveAttribute('href', '/admin');
    await door(page).scrollIntoViewIfNeeded();
    const box = await door(page).boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
    expect(box!.width).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await testInfo.attach('footer-door', { body: await page.screenshot(), contentType: 'image/png' });
    await door(page).click();
    await expect(page).toHaveURL(/\/admin\/login$/);
    await expect(page.locator('#pw')).toBeVisible();
  });
}

test('footer door follows the site language', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-set-language="en"]').click();
  await expect(door(page)).toHaveText('Sign in');
  await page.locator('[data-set-language="fr"]').click();
  await expect(door(page)).toHaveText('Connexion');
});

test('footer door names the admin once signed in, in either language', async ({ page, context }) => {
  await signIn(context);
  await page.goto('/');
  await expect(door(page)).toHaveText('Administration');
  await expect(door(page)).toHaveAttribute('href', '/admin');
  await page.locator('[data-set-language="en"]').click();
  await expect(door(page)).toHaveText('Administration');
});

// Signed in, the visitor toggle and the page editor float over the bottom corners. On a
// phone they used to sit on top of the footer's last line.
for (const path of ['/', '/?visitor=1']) {
  test(`floating admin controls leave the footer door uncovered on ${path}`, async ({ page, context }, testInfo) => {
    await signIn(context);
    await page.goto(path);
    await hideDevToolbar(page);
    await expect(page.locator('.visitor-return')).toBeVisible();
    if (!path.includes('visitor')) await expect(page.getByRole('button', { name: 'Modifier la page' })).toBeVisible();
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    const covered = await door(page).evaluate(element => {
      const d = element.getBoundingClientRect();
      return [...document.querySelectorAll<HTMLElement>('.visitor-return, .pb-launcher button, .page-builder-retry')]
        .filter(control => control.getClientRects().length > 0)
        .some(control => {
          const c = control.getBoundingClientRect();
          return c.left < d.right && c.right > d.left && c.top < d.bottom && c.bottom > d.top;
        });
    });
    await testInfo.attach('footer-door-signed-in', { body: await page.screenshot(), contentType: 'image/png' });
    expect(covered).toBe(false);
    await door(page).click({ trial: true });
  });
}

test('visitor preview shows the door exactly as a visitor sees it', async ({ page, context }) => {
  await signIn(context);
  await page.goto('/?visitor=1');
  await expect(page.locator('.visitor-return')).toBeVisible();
  await expect(door(page)).toHaveText('Connexion');
});

test('the login screen does not offer a door to itself', async ({ page }) => {
  await page.goto('/admin/login');
  await expect(page.locator('.site-footer')).toBeVisible();
  await expect(page.locator('.admin-door')).toHaveCount(0);
});
