import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { openBrowser } from '../gallery/build/browser.mjs';
import catalogue from '../gallery/catalogue.json' with { type: 'json' };

const targets = {
  'print-in-the-light': 'Matte',
  'lit-word': 'Next word',
  globe: 'Next city',
  'arc-picker': 'Increase exposure',
  'seat-map': 'Find a pair',
  'stream-chart': 'Next period',
  'preview-rail': 'Amber',
  'success-sound': 'Play success sound',
  'red-pen-notes': 'Apply edit',
  'ask-your-data': 'Daily avg',
};

async function readEvent(page, name, previous = '') {
  const output = page.locator('#detail');
  if (previous) {
    await page.waitForFunction((text) => document.querySelector('#detail').textContent !== text, previous);
  }
  const text = await output.textContent();
  assert.ok(text.startsWith(name + ' '), text);
  return { text, detail: JSON.parse(text.slice(name.length)) };
}

async function checkUndo(page, host) {
  await host.getByText('2 left', { exact: true }).waitFor();
  const edit = await readEvent(page, 'proofchange');
  assert.equal(edit.detail.decisions[0], true);

  await page.keyboard.press('Control+z');
  const { detail } = await readEvent(page, 'proofchange', edit.text);
  assert.equal(detail.remaining, 3);
  assert.equal(detail.decisions[0], null);
  await host.getByText('3 left', { exact: true }).waitFor();
  const spelling = host.getByRole('button', { name: /Review .*, Spelling/ });
  assert.ok(await spelling.evaluate((el) => el.matches(':focus')), 'Undo should focus the spelling mark');
}

async function checkEscape(page, button) {
  const average = await readEvent(page, 'askyourdatachange');
  assert.equal(average.detail.value, 18000);
  assert.equal(average.detail.metric, 'salesCents');
  assert.match(average.detail.answer, /Thu missing/);

  await button.press('Escape');
  const { detail: week } = await readEvent(page, 'askyourdatachange', average.text);
  assert.equal(week.text, 'This week');
  assert.equal(week.value, 72000);
  assert.equal(week.metric, average.detail.metric);
  assert.match(week.answer, /Thu missing/);
}

const browser = await openBrowser();
const failures = [];
try {
  for (const phone of [false, true]) {
    const width = phone ? 360 : 1280;
    const context = await browser.newContext({
      viewport: { width, height: 840 },
      hasTouch: phone,
      colorScheme: phone ? 'light' : 'dark',
      reducedMotion: phone ? 'reduce' : 'no-preference',
    });
    const p = await context.newPage();
    p.setDefaultTimeout(4000);
    let current,
      visited = 0;
    p.on('pageerror', (e) => failures.push([width, current, e.message]));
    await p.route(/^https?:/, (r) => {
      failures.push([width, current, 'Unexpected network request', r.request().url()]);
      return r.abort();
    });
    await p.setContent('<div class="xpui-line-chart__key"><button class="xpui-line-chart__series">Harbor</button></div>');
    await p.addStyleTag({ path: fileURLToPath(new URL('../dist/line-chart/xpui-line-chart.css', import.meta.url)) });
    const legend = await p.getByRole('button', { name: 'Harbor' }).boundingBox();
    assert.ok(legend.height >= (phone ? 44 : 24), 'Line chart legend target at ' + width + 'px');
    for (const [id, item] of Object.entries(catalogue)) {
      if (item.piece) continue;
      current = id;
      try {
        await p.goto(new URL('../dist/gallery/' + id + '.html', import.meta.url).href);
        if (id === 'daylight') {
          const power = p.locator('#power input');
          await power.press('ArrowRight');
          assert.equal(await power.inputValue(), '81');
          await p.locator('.xpui-slider__number').filter({ hasText: '81%' }).waitFor({ state: 'attached' });
          assert.equal(await p.locator('.xpui-slider__number').textContent(), '81%');
        } else {
          const host = p.locator('xpui-' + id);
          const state = await host.evaluate((el) => ({
            ready: !!el.shadowRoot?.getElementById(el.id)?.childElementCount,
            height: el.getBoundingClientRect().height,
          }));
          assert.ok(state.ready && state.height > 0, JSON.stringify(state));
          if (id === 'payment-card')
            assert.ok(
              await host
                .locator('style')
                .first()
                .textContent()
                .then((s) => s.includes('.xpui-button[')),
            );
          if (targets[id]) {
            const target = host.getByRole('button', { name: targets[id], exact: true });
            if (phone) await target.tap();
            else await target.press('Enter');
            await p.locator('#detail').filter({ hasText: item.event }).waitFor({ state: 'attached' });
            if (id === 'red-pen-notes') await checkUndo(p, host);
            if (id === 'ask-your-data') await checkEscape(p, target);
          }
        }
        const overflow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        assert.ok(overflow <= 1, 'Page overflow ' + overflow + ' px');
        visited++;
      } catch (e) {
        failures.push([width, id, e.message.slice(0, 220)]);
      }
    }
    console.log(width + 'px · ' + visited + ' gallery examples');
    await context.close();
  }
} finally {
  await browser.close();
}
assert.deepEqual(failures, []);
