import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { render } from '../src/core/index.ts';
import { piece as numberField } from '../src/pieces/number-field/piece.ts';
import { openBrowser } from '../gallery/build/browser.mjs';
import catalogue from '../gallery/catalogue.json' with { type: 'json' };

const chartData = JSON.parse(execFileSync(process.execPath, ['scripts/catalogue-data.mjs'], { encoding: 'utf8' }));

async function checkNumberField(page) {
  const snippet = render(numberField, {}, 'html', { base: new URL('../dist/', import.meta.url).href });
  await page.setContent(`<!doctype html><html lang="en"><form>${snippet}</form>`);
  const input = page.getByRole('spinbutton');
  const roll = page.locator('.xpui-number-field__roll');
  await page.locator('.xpui-number-field[data-xpui-ready]').waitFor();
  const opacity = () => roll.evaluate(async el => {
    await Promise.allSettled(el.getAnimations().map(animation => animation.finished));
    return getComputedStyle(el).opacity;
  });

  await input.fill('99');
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt) {
      await input.press('End');
      await input.press('Backspace');
      await input.press('9');
    }
    await input.press('Tab');
    assert.equal(await input.inputValue(), '99');
    assert.equal(await input.getAttribute('aria-invalid'), 'true');
    assert.equal(await input.evaluate(el => new FormData(el.form).get('width')), '');
    assert.equal(await opacity(), '0', 'The last valid number must not cover the rejected value');
    assert.notEqual(await input.evaluate(el => getComputedStyle(el).color), 'rgba(0, 0, 0, 0)');
  }
  await input.fill('15.2');
  await input.press('Tab');
  assert.equal(await input.getAttribute('aria-invalid'), null);
  assert.equal(await input.evaluate(el => new FormData(el.form).get('width')), '15');
  assert.equal(await opacity(), '1');

  await input.fill('99');
  assert.equal(await input.getAttribute('aria-invalid'), null);
  const submitted = await input.evaluate(el => {
    let sent = false;
    el.form.onsubmit = event => {
      event.preventDefault();
      sent = true;
    };
    el.form.requestSubmit();
    return sent;
  });
  assert.equal(submitted, false);
  assert.equal(await input.getAttribute('aria-invalid'), 'true');
  assert.equal(await input.evaluate(el => new FormData(el.form).get('width')), '');
}

async function checkCatalogue(page, host) {
  await host.evaluate((el, data) => el.configure({ data }), chartData);
  const slider = host.getByRole('slider');
  await slider.press('Home');
  const all = await readEvent(page, 'periodchange');
  assert.equal(all.detail.total, Object.keys(catalogue).length);
  assert.equal(all.detail.label, 'All');
  assert.equal(await host.locator('.ec-title').textContent(), chartData.title);
  assert.equal(await host.locator('.ec-detail .ec-text').textContent(), '2 series');
  await slider.press('ArrowRight');
  const next = await readEvent(page, 'periodchange', all.text);
  assert.equal(next.detail.label, chartData.labels[1]);
  assert.equal(next.detail.total, Object.values(catalogue).filter((entry) => entry.group === next.detail.label).length);
}

async function checkActivity(page, host, phone) {
  const start = '2024-02-27';
  const input = { start, unit: 'Visits', counts: [18, 7, null, 0, 3] };
  await host.evaluate((el, data) => el.configure(data), input);
  const days = host.locator('.proof-days');
  const selected = days.locator('[aria-pressed=true]');
  const choose = async (key, isoDate, count) => {
    await selected.press(key);
    const { detail } = await readEvent(page, 'activityday');
    assert.deepEqual([detail.isoDate, detail.count, detail.unit], [isoDate, count, input.unit]);
    assert.equal(await selected.evaluate((node) => node.matches(':focus')), true);
    assert.equal(await days.locator('button[tabindex="0"]').count(), 1);
  };
  await choose('ArrowLeft', '2024-03-01', 0);
  await choose('ArrowLeft', '2024-02-29', null);
  assert.match(await selected.getAttribute('aria-label'), /No report/);
  await choose('Home', '2024-02-27', 18);
  await choose('End', '2024-02-29', null);
  await choose('PageDown', '2024-03-02', 3);
  await choose('PageUp', '2024-02-29', null);
  await choose('Home', '2024-02-27', 18);
  const second = days.getByRole('button', { name: /February 28/ });
  if (!phone) {
    await second.hover();
    assert.equal(await host.locator('.proof-readout .ec-text').textContent(), '7');
    await host.locator('.proof-heading').hover();
    assert.equal(await host.locator('.proof-readout .ec-text').textContent(), '18');
    assert.equal((await readEvent(page, 'activityday')).detail.count, 18);
    await second.click();
  } else await second.tap();
  assert.equal((await readEvent(page, 'activityday')).detail.count, 7);
  const peak = host.getByRole('button', { name: 'Select peak day' });
  if (phone) await peak.tap();
  else await peak.press('Enter');
  assert.equal((await readEvent(page, 'activityday')).detail.count, 18);
}

async function checkUptime(page, host, phone) {
  const input = {start:'2024-02-28',services:[
    {name:'Delivery',minutes:[null,36,0]},
    {name:'Edge',minutes:[null,null,null]},
  ]};
  await host.evaluate((el, data) => el.configure(data), input);
  const slider = host.getByRole('slider');
  const score = host.locator('strong .ec-text');
  assert.equal(await slider.getAttribute('aria-valuemin'),'0');
  assert.equal(await slider.getAttribute('aria-valuemax'),'2');
  assert.equal(await slider.getAttribute('aria-valuenow'),'2');
  const next = host.getByRole('button', { name:'Next incident' });
  assert.equal(await score.textContent(), '98.75%');
  assert.equal(await host.locator('i.missing').count(), 1);
  if (phone) await next.tap();
  else await next.press('Enter');
  const pinned = await readEvent(page, 'uptimeselect');
  assert.deepEqual(pinned.detail,{service:'Delivery',day:2,minutes:36,isoDate:'2024-02-29'});
  await slider.press('Home');
  assert.match(await slider.getAttribute('aria-valuetext'), /No report/);
  assert.equal((await readEvent(page,'uptimeselect')).text,pinned.text);
  await slider.press('Enter');
  assert.equal((await readEvent(page,'uptimeselect')).detail.minutes,null);
  await slider.press('Escape');
  assert.equal(await slider.getAttribute('data-inspect'),'idle');
  if (phone) await slider.tap({position:{x:Math.floor((await slider.boundingBox()).width * 0.85),y:30}});
  else {
    await slider.press('End');
    await slider.press('Space');
  }
  assert.equal((await readEvent(page,'uptimeselect')).detail.minutes,0);
  await host.getByRole('button',{name:'Edge'}).click();
  assert.equal(await score.textContent(),'N/A');
  assert.equal(await next.isDisabled(),true);
  assert.equal((await readEvent(page,'uptimeselect')).detail.service,'Edge');
  await host.evaluate(el=>el.configure({start:'2025-01-01',services:[{name:'One',minutes:[1,...Array(30).fill(0)]}]}));
  assert.equal(await score.textContent(),'99.998%');
}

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

const narrowInputs = {
  'uptime-history': {start:'2025-01-01',services:['W','K','P'].map(c=>({name:c.repeat(24), minutes:Array(31).fill(1440)}))},
  'editable-data-grid': { items: [{ name: 'W'.repeat(36), copies: 999 }] },
  'savings-target': { goals: [{ name: 'New studio', savedCents: 100000000, targetCents: 100000000, monthlyCents: 5000 }] },
  'pivot-table': { orders: [{ size: 'W'.repeat(16), channel: 'Pickup', day: 'Sat', copies: 999999 }] },
  'dividend-income': { positions: [{ symbol: 'WWWWWW', shares: 100000, income: [100000, 100000, 100000, 100000] }] },
};

async function checkToggle(host, phone, first, second) {
  const button = (name) => host.getByRole('button', { name, exact: true });
  for (const [action, next] of [[first, second], [second, first]]) {
    if (phone) await button(action).tap();
    else await button(action).press('Enter');
    assert.equal(await button(next).count(), 1, next);
  }
}

async function checkNarrow(host, input) {
  const overflow = await host.evaluate(async (el, data) => {
    el.style.width = '276px';
    el.configure(data);
    await document.fonts.ready;
    const root = el.shadowRoot.getElementById(el.id);
    const targets = [root, ...root.querySelectorAll('button,.st-row,.fin-price')];
    return Math.max(...targets.map(node => node.scrollWidth - node.clientWidth));
  }, input);
  assert.ok(overflow <= 1, 'Large records overflow by ' + overflow + 'px');
}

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
          if (id === 'dust-in-a-beam') await checkToggle(host, phone, 'Pause dust', 'Resume dust');
          if (id === 'sourced-draft') await checkToggle(host, phone, 'Verify claim', 'Undo verification');
          if (id === 'feature-voting') {
            const option = host.getByRole('button', { name: 'Batch export Vote', exact: true });
            if (phone) await option.tap();
            else await option.press('Enter');
            const voted = host.getByRole('button', { name: 'Batch export Voted', exact: true });
            assert.equal(await voted.getAttribute('aria-description'), '44 votes');
          }
          if (id === 'activity-calendar') await checkActivity(p, host, phone);
          if (id === 'uptime-history') await checkUptime(p, host, phone);
          if (id === 'single-split-bar') await checkCatalogue(p, host);
          if (phone && narrowInputs[id]) await checkNarrow(host, narrowInputs[id]);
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
    current = 'Product feedback';
    await p.goto(new URL('../examples/feedback.html', import.meta.url).href);
    for (const name of [/Preview a print on my wall/, /Save a proof as a PDF/]) {
      const idea = p.getByRole('button', { name });
      if (phone) await idea.tap();
      else await idea.press('Enter');
    }
    await p.getByText('All 5 days planned', { exact: true }).waitFor();
    assert.ok(await p.getByRole('button', { name: 'Save release brief' }).isEnabled());
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

    current = 'Number field';
    await checkNumberField(p);
    await p.goto('about:blank');
    const ids = ['feedback-board', 'feature-voting', 'project-timeline'];
    const tags = ids.map(id => `<xpui-${id}></xpui-${id}>`).join('');
    await p.setContent(`<section data-feature="roadmap">${tags}</section>`.repeat(2));
    for (const id of ids) {
      await p.addScriptTag({ path: fileURLToPath(new URL('../dist/gallery/' + id + '.js', import.meta.url)) });
    }
    const first = p.locator('body > section').first();
    const second = p.locator('body > section').last();
    const design = first.getByRole('button', { name: /Design\s*2/ });
    assert.equal(await design.getAttribute('aria-description'), 'Deadline Jun 2');
    await first.locator('input').first().fill('Delivery updates');
    await first.getByRole('button', { name: 'Post request' }).click();
    const vote = first.getByRole('button', { name: /Delivery updates/ });
    if (phone) await vote.tap();
    else await vote.press('Enter');
    await first.getByText('4 days available', { exact: true }).waitFor();
    await second.getByText('5 days available', { exact: true }).waitFor();
    assert.equal(await second.getByText('Delivery updates').count(), 0);
    console.log(width + 'px · ' + visited + ' gallery examples');
    await context.close();
  }
} finally {
  await browser.close();
}
assert.deepEqual(failures, []);
