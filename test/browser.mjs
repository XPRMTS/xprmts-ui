import assert from 'node:assert/strict';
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
            if (id === 'red-pen-notes') await host.getByText('2 left').waitFor();
            if (id === 'ask-your-data')
              assert.match(await p.locator('#detail').textContent(), /"value": 18000/);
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
