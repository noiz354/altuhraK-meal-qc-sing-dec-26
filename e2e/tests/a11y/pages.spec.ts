import { test, expect } from '@playwright/test';
import { checkAccessibility, scanAccessibility } from '../../helpers/a11y';

const BASE = 'http://127.0.0.1:8766';
const SCREENS = Array.from({length:30}, (_,i)=> String(i+1).padStart(2,'0'));

test.describe('mockup a11y — pages (30 screens)', () => {
  for (const id of SCREENS) {
    test(`screen ${id} has no a11y violations`, async ({ page, browser }, testInfo) => {
      // attach via CDP to the existing Chrome on 9227 when available; else use Playwright's browser
      const useCDP = !!process.env.CDP_URL;
      let cdpBrowser: any = null, ctx: any = null, pg: any = page;
      if (useCDP) {
        const { chromium } = await import('@playwright/test');
        cdpBrowser = await chromium.connectOverCDP(process.env.CDP_URL!);
        ctx = await cdpBrowser.newContext();
        pg = await ctx.newPage();
      }
      const expectedURL = BASE + '/';
      await pg.goto(expectedURL);
      await pg.waitForTimeout(400);
      // navigate to the target screen via hash routing (mockup uses .screen.active)
      await pg.evaluate((sid:string) => {
        const a = document.querySelector(`[data-screen="${sid}"]`) as HTMLElement | null;
        if (a) a.click();
      }, id);
      await pg.waitForTimeout(250);
      const run = async (p:any) => {
        await checkAccessibility(p, testInfo, {
          expectedURL,
          ready: async () => {
            await expect(p.locator(`#screen-${id}.active`)).toBeVisible();
            await expect(p.locator('#audit-count')).toBeVisible();
          },
        });
      };
      if (useCDP) { await run(pg); await ctx.close(); await cdpBrowser.close(); }
      else { await run(page); }
    });
  }
});

test.describe('mockup a11y — interactive states', () => {
  test('screen 02 second-tap state still accessible', async ({ page }, testInfo) => {
    const expectedURL = BASE + '/';
    await page.goto(expectedURL);
    await page.waitForTimeout(300);
    await page.evaluate(() => (document.querySelector('[data-screen="02"]') as HTMLElement)?.click());
    await page.waitForTimeout(200);
    // first tap → “Tap lagi” state (reuses same screen, different button label)
    const btn = page.locator('#sinyal-list [data-sinyal]').first();
    await btn.click();
    await page.waitForTimeout(200);
    await checkAccessibility(page, testInfo, {
      expectedURL,
      ready: async () => {
        await expect(page.locator('#screen-02.active')).toBeVisible();
        await expect(btn).toBeVisible();
      },
    });
  });

  test('screen 07 queue after action (sinkron) state', async ({ page }, testInfo) => {
    const expectedURL = BASE + '/';
    await page.goto(expectedURL);
    await page.waitForTimeout(300);
    await page.evaluate(() => (document.querySelector('[data-screen="07"]') as HTMLElement)?.click());
    await page.waitForTimeout(200);
    await page.locator('#btn-sync').click();
    await page.waitForTimeout(800);
    await checkAccessibility(page, testInfo, {
      expectedURL,
      ready: async () => {
        await expect(page.locator('#screen-07.active')).toBeVisible();
        await expect(page.locator('#queue-chip')).toBeVisible();
      },
    });
  });

  test('screen 13 verify interaction (PASS then FAIL)', async ({ page }, testInfo) => {
    const expectedURL = BASE + '/';
    await page.goto(expectedURL);
    await page.waitForTimeout(300);
    await page.evaluate(() => (document.querySelector('[data-screen="13"]') as HTMLElement)?.click());
    await page.waitForTimeout(200);
    await page.locator('#btn-verify').click();
    await page.waitForTimeout(200);
    await checkAccessibility(page, testInfo, {
      expectedURL,
      ready: async () => {
        await expect(page.locator('#screen-13.active')).toBeVisible();
        await expect(page.locator('#verify-result')).toBeVisible();
      },
    });
    await page.locator('#btn-chain-putus').click();
    await page.locator('#btn-verify').click();
    await page.waitForTimeout(200);
    // second state still must be accessible
    await checkAccessibility(page, testInfo, {
      expectedURL,
      ready: async () => {
        await expect(page.locator('#verify-result')).toContainText(/Tidak utuh|Not intact/);
      },
    });
  });
});
