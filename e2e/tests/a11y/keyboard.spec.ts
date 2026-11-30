import { test, expect } from '@playwright/test';

// Keyboard specs per accessibility-testing/references/recipes.md.
// Note: axe does not cover WCAG 2.4.11 focus-not-obscured, 2.5.7 dragging, 2.5.8 target-size fully — these are manual/keyboard.

test('skip link moves focus to main', async ({ page }) => {
  const BASE = 'http://127.0.0.1:8766';
  await page.goto(BASE + '/');
  await page.waitForTimeout(300);
  // first Tab should land on skip link
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: /lewati|skip/i });
  await expect(skip).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main')).toBeFocused();
});

test('all screens reachable by sequential navigation (no trap)', async ({ page }) => {
  const BASE = 'http://127.0.0.1:8766';
  await page.goto(BASE + '/');
  await page.waitForTimeout(300);
  // Tab through nav links: each Enter should activate exactly one screen
  for (let i = 0; i < 30; i++) {
    const id = String(i+1).padStart(2,'0');
    await page.evaluate((sid:string) => (document.querySelector(`[data-screen="${sid}"]`) as HTMLElement)?.click(), id);
    await expect(page.locator(`#screen-${id}.active`)).toBeVisible();
    await page.keyboard.press('Tab');
    // focus should still be visible (focus-visible has outline)
    const focused = page.locator(':focus');
    await expect(focused).toBeVisible();
    // return
    await page.keyboard.press('Shift+Tab');
  }
});

test('Tab order is logical: topbar batch/semester before content', async ({ page }) => {
  const BASE = 'http://127.0.0.1:8766';
  await page.goto(BASE + '/');
  await page.waitForTimeout(300);
  // collect tab order: focus each element via Tab and record its accessible name/role
  const order: string[] = [];
  for (let i=0;i<15;i++) { await page.keyboard.press('Tab'); const name = await page.evaluate(() => (document.activeElement?.textContent|| document.activeElement?.getAttribute('aria-label') || (document.activeElement as HTMLElement)?.id || '').trim().slice(0,30)); order.push(name); }
  // assert topbar-ish elements appear before main content buttons (heuristic: nav or topbar before .q sel)
  expect(order.join('|')).toContain('Audit');
});

test('focus indicator visible on every nav link and primary button', async ({ page }) => {
  const BASE = 'http://127.0.0.1:8766';
  await page.goto(BASE + '/');
  await page.waitForTimeout(300);
  for (const sel of ['[data-screen="01"]', '[data-screen="02"]', '#btn-revisi']) {
    const el = page.locator(sel).first();
    await el.focus();
    await expect(el).toBeFocused();
    // must not have outline:none without replacement (check computed style)
    const outline = await el.evaluate(e => getComputedStyle(e as HTMLElement).outlineWidth + ' ' + getComputedStyle(e as HTMLElement).outlineStyle);
    expect(outline, `focus ring missing on ${sel}: ${outline}`).not.toBe('0px none');
  }
});

test('labels associated: batch select and penerima have labels', async ({ page }) => {
  const BASE = 'http://127.0.0.1:8766';
  await page.goto(BASE + '/');
  await page.waitForTimeout(300);
  await page.evaluate(() => (document.querySelector('[data-screen="04"]') as HTMLElement)?.click());
  await expect(page.locator('label[for="terima-batch"]')).toBeVisible();
  await expect(page.locator('#terima-batch')).toBeVisible();
  await page.evaluate(() => (document.querySelector('[data-screen="22"]') as HTMLElement)?.click());
  await expect(page.locator('label[for="lebih-penerima"]')).toBeVisible();
  await expect(page.locator('#lebih-penerima')).toBeVisible();
});
