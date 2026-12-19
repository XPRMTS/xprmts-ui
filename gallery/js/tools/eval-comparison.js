import { h } from '../../pieces/core.js';
import { key, press } from '../specimen.js';
import { studio, select, row, code, head, hint, reveal } from '../studio.js';
import { compareCases, scenarioIssue } from '../scenarios.js';
import { samples, dataScript } from '../tool-samples.js';

export const id = 'eval-comparison',
  name = 'Eval comparison',
  about = 'Find a regression';
export const use =
  'Compare recorded answers against expected labels. Every character counts. Pick a case to inspect both outputs, including changes that cancel out in the total score.';
export const keys = [['Space or Enter', 'Inspect one case']];
const views = ['Regression', 'Fixed', 'Passed'];
export const settings = (t) => [
  select(t, 'mode', 'Find', 'regression', views, 'Start with a matching case when available.'),
];
export const variants = views.map((label) => [label, { mode: label.toLowerCase() }]);
export const connect = dataScript(id, 'evalcomparisonchange');

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'evalcomparisonchange');
  const data = options.cases === undefined ? samples[id][1] : options;
  const issue = scenarioIssue(id, data);
  if (issue) {
    host.replaceChildren(hint(issue));
    return { destroy: dispose };
  }
  const { results, before, after, regressions, fixes } = compareCases(data.cases);
  const score = (n) => h('strong', {}, n, h('small', {}, ' / ' + results.length));
  const result = h('div', { class: 'case-body', role: 'status' });
  const symbols = { Regression: '↘', Fixed: '↗', Passed: '✓', 'Still failing': '×' };
  const buttons = results.map((c, i) => {
    const button = key(
      c.id + ' · ' + c.outcome,
      [h('span', { 'aria-hidden': true }, symbols[c.outcome]), h('span', {}, c.id)],
      () => show(i, true),
      'case-key',
    );
    button.dataset.outcome = c.outcome;
    return button;
  });
  function show(index, send) {
    const c = results[index];
    buttons.forEach((b, i) => press(b, i === index));
    const answer = (name, text) =>
      row(hint(name), h('strong', {}, (text === c.expected ? '✓ ' : '× ') + text));
    result.replaceChildren(
      row(code(c.id), h('strong', {}, c.outcome)),
      h('p', {}, c.prompt),
      row(hint('Expected'), h('strong', {}, c.expected)),
      answer('Baseline', c.baseline),
      answer('Candidate', c.candidate),
    );
    if (send) {
      reveal(result);
      emit({ id: c.id, outcome: c.outcome, before, after, total: results.length, regressions, fixes });
    }
  }
  host.replaceChildren(
    row(head('Exact match'), code(data === options ? 'CASES' : 'SAMPLE')),
    row(
      h('div', {}, hint('Baseline'), score(before)),
      hint('→'),
      h('div', {}, hint('Candidate'), score(after)),
    ),
    row(hint(regressions + ' regressed'), hint(fixes + ' fixed')),
    h('div', { class: 'case-list' }, buttons),
    result,
  );
  show(
    Math.max(
      0,
      results.findIndex((c) => c.outcome.toLowerCase() === (options.mode || 'regression')),
    ),
    false,
  );
  return { destroy: dispose };
}
