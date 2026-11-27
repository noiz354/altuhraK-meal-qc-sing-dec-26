import { type Page, type TestInfo, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

export interface A11yOptions {
  expectedURL: string | RegExp;
  ready: () => Promise<void>;
  tags?: string[];
  exclude?: string[];
  disableRules?: string[];
}

export async function scanAccessibility(page: Page, testInfo: TestInfo, options: A11yOptions) {
  if (!options?.expectedURL || typeof options.ready !== 'function')
    throw new Error('Accessibility scan requires expectedURL and readiness assertion');
  await expect(page).toHaveURL(options.expectedURL);
  await options.ready();
  let builder = new AxeBuilder({ page }).withTags(options.tags ?? ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']);
  for (const sel of options.exclude ?? []) builder = builder.exclude(sel);
  if (options.disableRules?.length) builder = builder.disableRules(options.disableRules);
  const results = await builder.analyze();
  await testInfo.attach('a11y-results', { body: JSON.stringify(results, null, 2), contentType: 'application/json' });
  expect(results.passes.length + results.violations.length + results.incomplete.length, 'axe evaluated no rules').toBeGreaterThan(0);
  return results.violations.map(v => ({ rule: v.id, impact: v.impact, description: v.description, helpUrl: v.helpUrl, elements: v.nodes.map(n => n.html).slice(0,5) }));
}

export async function checkAccessibility(page: Page, testInfo: TestInfo, options: A11yOptions): Promise<void> {
  const violations = await scanAccessibility(page, testInfo, options);
  expect(violations, `${violations.length} a11y violations:\n${JSON.stringify(violations,null,2)}`).toHaveLength(0);
}
