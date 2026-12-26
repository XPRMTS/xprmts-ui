import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const requireTool = createRequire(
  join(resolve(process.env.QA_TOOLS || process.env.QA_KIT), 'package.json'),
);

// Installed before navigation. Use the largest layout-shift session, excluding recent input.
export function observePaint() {
  const metrics = (window.__qaPaint = { lcp: null, cls: null });
  let start,
    last,
    score = 0;
  function watch(type, callback) {
    if (!PerformanceObserver.supportedEntryTypes.includes(type)) return false;
    new PerformanceObserver((list) => list.getEntries().forEach(callback)).observe({
      type,
      buffered: true,
    });
    return true;
  }
  watch('largest-contentful-paint', (entry) => {
    metrics.lcp = Math.round(entry.startTime);
  });
  if (
    watch('layout-shift', (entry) => {
      if (entry.hadRecentInput) return;
      if (last === undefined || entry.startTime - last >= 1000 || entry.startTime - start >= 5000) {
        score = 0;
        start = entry.startTime;
      }
      last = entry.startTime;
      score += entry.value;
      metrics.cls = Math.max(score, metrics.cls);
    })
  )
    metrics.cls = 0;
}

// Scan after the last capture. Keep selectors, never HTML or page content.
export async function audit(page) {
  await page.evaluate(readFileSync(requireTool.resolve('axe-core/axe.min.js'), 'utf8'));
  return page.evaluate(async () => {
    const { violations, incomplete, passes } = await window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
      resultTypes: ['violations', 'incomplete'],
    });
    if (!passes.length && !violations.length)
      throw Error('Accessibility scan did not evaluate the page');
    return {
      version: window.axe.version,
      manual: incomplete.map((v) => v.id),
      issues: violations.flatMap((v) =>
        v.nodes.map((n) => ({ rule: v.id, impact: n.impact || v.impact, target: n.target })),
      ),
    };
  });
}

export function regressions(before, after) {
  const serious = (items) => items.filter((v) => ['critical', 'serious'].includes(v.impact));
  const key = (v) => JSON.stringify([v.rule, v.target]);
  const baseline = new Map(serious(before).map((v) => [key(v), v.impact]));
  return serious(after).filter(
    (v) => !baseline.has(key(v)) || (v.impact === 'critical' && baseline.get(key(v)) !== 'critical'),
  );
}

export function range(samples, metric) {
  const values = samples
    .map((x) => x[metric])
    .filter(Number.isFinite)
    .sort((a, b) => a - b);
  return {
    n: values.length,
    low: values[0] ?? null,
    high: values.at(-1) ?? null,
    median: values.length === 5 ? values[2] : null,
  };
}

export function describe(a, b) {
  const fmt = (x) => x.toFixed(4).replace(/\.?0+$/, '') || '0';
  const cell = (r) =>
    r.median === null
      ? 'unavailable (' + r.n + '/5)'
      : fmt(r.median) + ' [' + fmt(r.low) + '–' + fmt(r.high) + ']';
  return (
    cell(a) +
    ' → ' +
    cell(b) +
    (a.median !== null && b.median !== null ? ' (Δ ' + fmt(b.median - a.median) + ')' : '')
  );
}

// Connect only to this disposable browser. Keep the Playwright request filters in force.
export async function lighthouse(page, url) {
  const { navigation } = await import(pathToFileURL(requireTool.resolve('lighthouse')).href);
  const puppeteer = requireTool('puppeteer-core');
  const cdp = await page.context().newCDPSession(page);
  const info = await cdp.send('Browser.getBrowserCommandLine');
  await cdp.detach();
  const dir = info.arguments
    .find((v) => v.startsWith('--user-data-dir='))
    .slice('--user-data-dir='.length);
  const [port, path] = readFileSync(join(dir, 'DevToolsActivePort'), 'utf8').split(/\r?\n/);
  const browser = await puppeteer.connect({
    browserWSEndpoint: 'ws://127.0.0.1:' + port + path,
    defaultViewport: null,
  });
  try {
    const pages = await browser.pages();
    if (pages.length !== 1) throw Error('Lighthouse requires one isolated tab');
    const { lhr } = await navigation(pages[0], url, {
      flags: {
        logLevel: 'error',
        onlyCategories: ['accessibility', 'performance'],
        formFactor: 'mobile',
        screenEmulation: { disabled: true },
        emulatedUserAgent: false,
        throttlingMethod: 'provided',
        disableStorageReset: true,
        output: 'json',
        maxWaitForLoad: 30000,
      },
    });
    if (lhr.runtimeError) throw Error(lhr.runtimeError.message);
    const tbt = lhr.audits['total-blocking-time'].numericValue;
    const score = lhr.categories.accessibility.score;
    if (!Number.isFinite(score) || !Number.isFinite(tbt))
      throw Error('Incomplete Lighthouse measurement');
    return {
      url: new URL(url).pathname,
      version: lhr.lighthouseVersion,
      tbtMs: Math.round(tbt),
      accessibility: Math.round(score * 100),
    };
  } finally {
    await browser.disconnect();
  }
}
