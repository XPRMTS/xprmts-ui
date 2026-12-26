// Compare two independent checkouts using the same browser, viewport and fixtures.
import { observePaint, audit, lighthouse, regressions, range, describe } from './quality.mjs';
import { runJourney } from './journey.mjs';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { appendFileSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { strict as assert } from 'node:assert';

const [base, head, destination] = process.argv.slice(2);
assert(base && head && destination, 'Expected: base checkout, candidate checkout, report directory');
const out = resolve(destination);
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'summary.md'), '');
const tools = process.env.QA_KIT || process.env.QA_TOOLS;
assert(tools, 'Set QA_TOOLS to the directory containing the test dependencies');
const require = createRequire(join(resolve(tools), 'package.json'));
const { PNG } = require('pngjs');
const pixelmatch = require('pixelmatch');
const paths = ['/bookmark-button.html', '/like-button.html'];
const sizes = [
  [1440, 900],
  [390, 844],
];
const failures = [];
const results = {};
const quality = [];
let lab;

const median = (values) => [...values].sort((a, b) => a - b)[2];
const report = (line) => {
  console.log(line);
  appendFileSync(join(out, 'summary.md'), line + '\n');
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, line + '\n');
};

async function start(root) {
  const server = spawn(
    'python3',
    ['-m', 'http.server', '34871', '--bind', '127.0.0.1', '--directory', root],
    { stdio: 'ignore' },
  );
  const url = 'http://127.0.0.1:34871';
  const close = async () => {
    if (server.exitCode === null && server.signalCode === null) {
      const stopped = once(server, 'exit');
      server.kill('SIGTERM');
      await stopped;
    }
  };
  for (let n = 0; n < 60 && server.exitCode === null; n++) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    try {
      if ((await fetch(url, { method: 'HEAD' })).ok && server.exitCode === null) return { url, close };
    } catch {}
  }
  await close();
  throw Error('Local preview did not start');
}

async function openBrowser(width, height, extra = []) {
  const viewport = { width, height };
  const context = {
    locale: 'en-US',
    timezoneId: 'UTC',
    reducedMotion: 'reduce',
    colorScheme: 'light',
    deviceScaleFactor: 1,
    serviceWorkers: 'block',
    hasTouch: width < 500,
    isMobile: width < 500,
  };
  if (process.env.QA_KIT) {
    const kit = await import(join(resolve(tools), 'index.mjs'));
    return kit.open({ fresh: true, args: extra, viewport, context, label: 'pr-comparison' });
  }
  const browser = await require('playwright-core').chromium.launch({
    channel: 'chrome',
    args: ['--mute-audio', ...extra],
  });
  const page = await browser.newPage({ viewport, ...context });
  return { page, close: () => browser.close() };
}

// Keep the full observation window for the reference load and the screenshot/axe load.
// Intermediate cold loads can finish after matching the reference and settling.
// A different payload, late fonts or layout changes fall back to the original window.
async function settle(page, reference) {
  return page.evaluate(async ({ reference, limit }) => {
    const started = performance.now();
    const state = () => {
      const entries = performance.getEntriesByType('resource')
        .filter((entry) => entry.name.startsWith(location.origin + '/'));
      return [
        entries.length,
        entries.reduce((sum, entry) => sum + entry.decodedBodySize, 0),
        document.body.innerText.trim().length,
        document.documentElement.scrollWidth,
        document.documentElement.scrollHeight,
      ].join('/');
    };
    let since;
    while (performance.now() - started < limit) {
      const now = performance.now();
      if (reference && document.fonts.status === 'loaded' && state() === reference) {
        since ??= now;
        if (now - since >= 180) break;
      } else {
        since = undefined;
      }
      const remaining = limit - (now - started);
      await new Promise((resolve) => setTimeout(resolve, reference ? Math.min(60, remaining) : remaining));
    }
    return { signature: state(), observedMs: Math.round(performance.now() - started) };
  }, { reference, limit: 650 });
}

async function sample(server, root, path, width, height, screenshot, lab = false, reference) {
  const session = await openBrowser(
    width,
    height,
    lab ? ['--remote-debugging-port=0', '--enable-automation'] : [],
  );
  const { page } = session;
  try {
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message.slice(0, 150)));
    await page.context().route('**/*', (route) => {
      const request = route.request();
      const u = new URL(request.url());
      if (u.origin !== server.url || !['GET', 'HEAD'].includes(request.method())) return route.abort();
      return route.continue();
    });
    await page.addInitScript(() => {
      try {
        localStorage.setItem('tetra.sound', 'off');
      } catch {}
      performance.setResourceTimingBufferSize(3000);
      let state = 12345;
      Math.random = () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
    });
    if (lab) return await lighthouse(page, server.url + path);
    await page.addInitScript(observePaint);
    const response = await page.goto(server.url + path, { waitUntil: 'load', timeout: 45000 });
    assert(response?.ok(), path + ' did not load: ' + response?.status());
    await page.locator('body').first().waitFor({ state: 'attached', timeout: 10000 });
    await page.evaluate(() => document.fonts.ready);
    const settled = await settle(page, reference);
    const button = page.locator('#' + path.slice(1, -5) + ' button').first();
    await button.click({ timeout: 5000 });
    await page.locator('#detail:not(:empty)').waitFor({ timeout: 3000 });
    const stats = await page.evaluate(() => {
      const nav = performance.getEntriesByType('navigation')[0];
      const files = [nav, ...performance.getEntriesByType('resource')].filter((x) =>
        x.name.startsWith(location.origin + '/'),
      );
      return {
        ...window.__qaPaint,
        bytes: files.reduce((sum, x) => sum + x.decodedBodySize, 0),
        dom: Math.round(nav.domContentLoadedEventEnd),
        overflow: document.documentElement.scrollWidth - innerWidth,
        text: document.body.innerText.trim().length,
      };
    });
    assert(stats.bytes > 0 && stats.text > 0, 'Missing page or resource evidence: ' + path);
    assert(errors.length === 0, 'Page errors: ' + errors.join(', '));
    if (screenshot) {
      await page.screenshot({ path: screenshot, animations: 'disabled', caret: 'hide' });
    }
    if (screenshot) stats.axe = await audit(page);
    return { ...stats, ...settled };
  } finally {
    await session.close();
  }
}

report('## Visual and page weight comparison');
report('Cold Chromium, five samples per side. Requests outside loopback are blocked.');
report('Bookmark and like examples from the generated gallery.');
report('');
report(
  '| Page | Width | Changed pixels | Decoded bytes, base → head | Byte limit | Median DOM ready (ms), base → head |',
);
report('|---|---:|---:|---:|---:|---:|');
for (const [side, dir] of [
  ['base', base],
  ['head', head],
]) {
  const root = resolve(dir, 'dist/gallery');
  const server = await start(root);
  try {
    for (const path of paths)
      for (const [width, height] of sizes) {
        const key = (path === '/' ? 'home' : path.slice(1).replace(/[^a-z0-9-]/gi, '_')) + '-' + width;
        const measurements = [];
        const image = (suffix) => join(out, key + '-' + suffix + '.png');
        for (let i = 0; i < 5; i++)
          measurements.push(
            await sample(
              server, root, path, width, height, i === 4 ? image(side) : null, false,
              i > 0 && i < 4 ? measurements[0].signature : undefined,
            ),
          );
        const data = (results[key] ??= {});
        const summary = (data[side] = {
          measurements,
          lcp: range(measurements, 'lcp'),
          cls: range(measurements, 'cls'),
          bytes: median(measurements.map((m) => m.bytes)),
          dom: median(measurements.map((m) => m.dom)),
          overflow: Math.max(...measurements.map((m) => m.overflow)),
        });
        if (side === 'base') continue;
        const before = data.base.measurements[4].axe;
        const after = summary.measurements[4].axe;
        data.newIssues = regressions(before.issues, after.issues);
        for (const finding of data.newIssues) {
          failures.push(
            key +
              ' new ' +
              finding.impact +
              ' axe finding: ' +
              finding.rule +
              '. See measurements.json for selectors.',
          );
        }
        quality.push(
          '| ' +
            [
              key,
              describe(data.base.lcp, summary.lcp),
              describe(data.base.cls, summary.cls),
              before.issues.length + ' → ' + after.issues.length,
              data.newIssues.length,
              after.manual.length,
            ].join(' | ') +
            ' |',
        );
        const a = PNG.sync.read(readFileSync(image('base')));
        const b = PNG.sync.read(readFileSync(image('head')));
        assert(a.width === width && b.width === width && a.height === height && b.height === height);
        const diff = new PNG({ width, height });
        const changed = pixelmatch(a.data, b.data, diff.data, width, height, { threshold: 0.15 });
        writeFileSync(image('diff'), PNG.sync.write(diff));
        data.fraction = changed / (width * height);
        data.limit = data.base.bytes + Math.max(16384, Math.ceil(data.base.bytes * 0.05));
        report(
          '| ' +
            [
              path,
              width,
              (100 * data.fraction).toFixed(3) + '%',
              data.base.bytes + ' → ' + summary.bytes,
              data.limit,
              data.base.dom + ' → ' + summary.dom,
            ].join(' | ') +
            ' |',
        );
        if (data.fraction > 0.005)
          failures.push(key + ' changed over 0.5% of pixels. Inspect the images.');
        if (summary.bytes > data.limit) failures.push(key + ' exceeded its page weight budget.');
        if (summary.overflow > Math.max(1, data.base.overflow))
          failures.push(key + ' gained horizontal overflow.');
      }
    if (side === 'head') {
      lab = await sample(server, root, paths[0], 390, 844, null, true);
      results[Object.keys(results)[0].replace(/-1440$/, '-390')].lighthouse = lab;
      report('');
      report('### Interaction checks');
      for (const [width, height] of sizes) {
        const session = await openBrowser(width, height);
        const { page } = session;
        try {
          page.setDefaultTimeout(12000);
          const errors = [];
          page.on('pageerror', (e) => errors.push(e.message));
          await page.context().route('**/*', (route) => {
            const request = route.request();
            if (
              new URL(request.url()).origin !== server.url ||
              !['GET', 'HEAD'].includes(request.method())
            )
              return route.abort();
            return route.fallback();
          });
          const summary = await runJourney(page, server.url, root);
          assert.deepEqual(errors, [], 'Unexpected browser errors: ' + errors.join(', '));
          report('- ' + width + ' px passed · ' + summary);
        } finally {
          try {
            await page.screenshot({
              path: join(out, 'journey-' + width + '.png'),
              animations: 'disabled',
            });
          } finally {
            await session.close();
          }
        }
      }
    }
  } finally {
    await server.close();
  }
}
writeFileSync(join(out, 'measurements.json'), JSON.stringify(results, null, 2));
report('');
report(
  'Limits: 0.5% changed pixels, no new horizontal overflow, and at most 5% or 16 KiB extra decoded page weight, whichever is greater. DOM timing is diagnostic.',
);
report('');
report('### Loading and accessibility');
report(
  'Five cold samples per side, median [min–max] and change. Observed through the initial capture. Phone emulation and local requests only. Timings are diagnostic.',
);
report('');
report('| View | LCP (ms) | CLS | Axe nodes | New serious or critical | Manual rules |');
report('|---|---|---|---:|---:|---:|');
quality.forEach(report);
report('');
report(
  'Lighthouse on ' +
    lab.url +
    ' at 390 px, one unthrottled candidate sample. Total blocking time ' +
    lab.tbtMs +
    ' ms. Accessibility ' +
    lab.accessibility +
    '/100. Diagnostic only.',
);
for (const message of failures) report('- ' + message);
if (failures.length) process.exitCode = 1;
