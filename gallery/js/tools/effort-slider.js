import { h } from '../../pieces/core.js';
import { studio, select, row, head, state, rail, code, reveal } from '../studio.js';
import { key, press } from '../specimen.js';
import { levels, review, sample, report, testsOf } from '../agent-review.js';

export const id = 'effort-slider',
  name = 'Effort slider',
  about = 'Choose review depth';
export const use =
  'Set the effort for a gallery review. Move from two title checks to all six checks. Open the result to inspect each test. Pass records and two or three levels in order from low to high. These checks run locally.';
export const keys = [
  ['Arrows', 'Change effort'],
  ['Home or End', 'Jump to either end'],
];
export const settings = (t) => [
  select(
    t,
    'effort',
    'Effort',
    'medium',
    levels.map((l) => l.name),
    'Choose the initial review depth.',
  ),
];
export const variants = levels.map((l) => [l.name, { effort: l.id }]);
export const connect = `document.querySelector('#effort-slider').addEventListener('effortchange', e => {
  console.log(e.detail.effort, e.detail.checks);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'effortchange');
  const choices = options.levels ?? levels.map((l) => l.id);
  const data = options.records ?? sample;
  if (
    !Array.isArray(choices) ||
    choices.length < 2 ||
    choices.length > 3 ||
    !choices.every(
      (v, i) =>
        levels.some((l) => l.id === v) &&
        (!i || levels.findIndex((l) => l.id === v) > levels.findIndex((l) => l.id === choices[i - 1])),
    ) ||
    !Array.isArray(data) ||
    !data.length ||
    !data.every((r) => r && typeof r === 'object')
  ) {
    host.replaceChildren(state('Supply records and two or three levels in order from low to high.'));
    return { destroy: dispose };
  }
  const steps = levels.filter((l) => choices.includes(l.id));
  const range = rail('Review depth', 0, steps.length - 1, (n) => draw(n, true));
  const buttons = steps.map((l, i) => key(l.name, l.name, () => draw(i, true)));
  const scope = state(''),
    count = code(''),
    delta = state('');
  const summary = h('summary'),
    checks = h('div', { class: 'agent-preview' });
  const suites = review(data, steps.at(-1).id);
  const coverage = suites.map((s) =>
    h(
      'div',
      {},
      s.tests.map(() => h('i')),
      h('span', {}, s.name),
    ),
  );
  const measure = h('div', { class: 'effort-coverage', 'aria-hidden': true }, coverage);
  host.replaceChildren(
    row(head('Effort'), count),
    measure,
    range,
    row(buttons),
    scope,
    delta,
    h('details', {}, summary, checks),
  );
  function draw(n, send) {
    const level = steps[n],
      suites = review(data, level.id);
    const tests = testsOf(suites);
    range.value = n;
    range.setAttribute('aria-valuetext', level.name);
    scope.textContent = level.scope;
    const next = steps[n + 1];
    const added = next ? review(data, next.id).slice(suites.length) : [];
    delta.textContent = next
      ? next.name + ' adds ' + testsOf(added).length + ' checks · ' + added.map((s) => s.name).join(' + ')
      : 'All available checks included';
    delta.classList.add('effort-more');
    buttons.forEach((b, i) => press(b, i === n));
    count.textContent = tests.length + ' checks';
    summary.textContent = (options.records ? 'Your records' : 'gallery.json') + ' · ' + report(suites);
    checks.replaceChildren(...tests.map((t) => h('span', {}, (t.error ? '× ' : '✓ ') + t.title)));
    coverage.forEach((el, i) => {
      el.toggleAttribute('data-active', i < suites.length);
      [...el.querySelectorAll('i')].forEach((b, j) =>
        b.toggleAttribute('data-error', !!suites[i]?.tests[j].error),
      );
    });
    if (send) {
      reveal(scope);
      emit({
        effort: level.id,
        level: level.name,
        scope: level.scope,
        checks: tests.length,
        nextChecks: testsOf(added).map((t) => t.title),
        failed: tests.filter((t) => t.error).length,
        groups: suites.map((s) => s.name),
      });
    }
  }
  draw(
    Math.max(
      0,
      steps.findIndex((l) => l.id === (options.effort || 'medium')),
    ),
  );
  return { destroy: dispose };
}
