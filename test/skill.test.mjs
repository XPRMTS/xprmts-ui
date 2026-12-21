import test from 'node:test';
import assert from 'node:assert/strict';
import catalogue from '../gallery/catalogue.json' with { type: 'json' };
import { find } from '../skills/xprmts-ui/scripts/find.mjs';

test('skill resolves each component and page slug to the right integration', () => {
  for (const [id, { page, piece, family, event }] of Object.entries(catalogue)) {
    for (const key of new Set([id, page])) {
      const [item] = find(key, true);
      assert.equal(item.id, id, key);
      assert.equal(item.guide, 'https://ui.xprmts.com/components/' + id + '.md');
      assert.equal(item.preview, 'https://ui.xprmts.com/' + page);
      assert.equal(item.event, event);
      assert.equal(!!item.script, !!family && family !== 'page', id);
      assert.equal(!!item.source, !!piece, id);
    }
  }
});

test('skill looks up everyday tasks across the library', () => {
  const queries = [
    ['hotel arrival and departure dates', 'date-range-picker'],
    ['a keyboard command palette', 'command'],
    ['an input to pick a color', 'colour-picker'],
    ['let someone draw their signature', 'signature-pad'],
    ['edit inventory quantities in a table', 'editable-data-grid'],
    ['show daily ticket sales online and at the door', 'stream-chart'],
    ['trade bids and asks', 'order-book'],
    ['play a chime after a save', 'success-sound'],
    ['choose adjacent seats', 'seat-map'],
    ['a kanban board for my project', 'task-board'],
    ['how many requests can I still make', 'usage-limits'],
    ['a breakdown of my stock holdings', 'portfolio-allocation'],
    ['see the LLM token budget', 'context-meter'],
    ['compare two images with a slider', 'before'],
    ['let users vote for ideas and plan a roadmap', 'product-feedback'],
    ['send a magic link to log in', 'email-sign-in-link'],
    ['sort a list by dragging rows', 'reorder'],
  ];
  for (const [query, id] of queries) assert.equal(find(query)[0]?.id, id, query);
  assert.deepEqual(find('quasarxyz'), []);
  assert.deepEqual(find('show current exchange rates'), []);
  assert.deepEqual(find('a way to save a seat and pay for it with real money'), []);
  assert.deepEqual(find(''), []);
});

test('skill distinguishes a connected block, a sample object and a TypeScript event', () => {
  assert.deepEqual(find('product-feedback')[0].parts, ['feedback-board', 'feature-voting', 'project-timeline']);
  const [chart] = find('ticket sales JSON', true);
  assert.equal(chart.event, 'periodchange');
  assert.equal(chart.sample.labels.length, chart.sample.series[0].values.length);
  assert.equal(find('xpui-date-range-picker-change')[0].format, 'TypeScript');
  assert.equal(find('date-range-picker', true)[0].script, undefined);
  assert.equal(find('daylight-demo')[0].format, 'standalone HTML');
  assert.equal(find('typescript slider')[0].format, 'TypeScript');
  assert.equal(find('js chart')[0].format, 'JS element');
});
