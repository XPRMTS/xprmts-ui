import { h } from '../../pieces/core.js';
import { studio, select, row, head, state, code, reveal } from '../studio.js';
import { action } from '../studio-action.js';
import { sample, review, report, testsOf, correction } from '../agent-review.js';

export const id = 'test-suite-for-ai',
  name = 'Test suite for AI',
  about = 'Inspect a test run';
export const use =
  'Open a suite to inspect its checks. Compare the failing value with the expected result. Apply the suggested description and run the checks again.';
export const keys = [['Enter or Space', 'Expand a suite or inspect a failure.']];
const modes = ['Failure', 'Fixed', 'Summary'];
export const settings = (t) => [select(t, 'mode', 'Run', 'failure', modes, 'Choose the initial result.')];
export const variants = modes.map((label) => [label, { mode: label.toLowerCase() }]);
export const connect = `document.querySelector('#test-suite-for-ai').configure({
  suites: [{name:'Build', tests:[
    {title:'Compiles'},
    {title:'Loads gallery',error:'Expected 200',actual:'404',location:'gallery.test.js:18'}
  ]}]
});
document.querySelector('#test-suite-for-ai').addEventListener('testsuiteforaichange', e => console.log(e.detail));`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'testsuiteforaichange');
  if (options.suites !== undefined && (!Array.isArray(options.suites) || !options.suites.length)) {
    host.replaceChildren(code('No tests reported.'));
    return { destroy: dispose };
  }
  let fixed = options.mode === 'fixed';
  const summary = h('summary'),
    tree = h('div', { class: 'suite-tree' }),
    answer = state('');
  const result = h('details', { open: options.mode !== 'summary' }, summary, tree);
  const fix = action(onClose, ['Apply fix and rerun', 'Replay failure'], () => {
    fixed = !fixed;
    draw(true);
    result.open = true;
    reveal(tree);
  });
  host.replaceChildren(row(head('Test results'), code(options.suites ? '' : 'gallery.json')), result, answer);
  if (!options.suites) host.append(fix);
  function draw(send) {
    const records = sample.map((r, i) => (fixed && i === 1 ? { ...r, alt: correction } : r));
    const suites = options.suites || review(records),
      tests = testsOf(suites);
    const errors = tests.filter((t) => t.error);
    summary.textContent = report(suites);
    tree.replaceChildren(
      ...suites.map((s) => {
        const failed = s.tests.filter((t) => t.error).length;
        return h(
          'details',
          { open: !!failed },
          h('summary', {}, s.name + ' · ' + s.tests.length + (failed ? ' · ' + failed + ' failed' : '')),
          s.tests.map((t) =>
            t.error
              ? h(
                  'details',
                  { open: true, class: 'suite-error' },
                  h('summary', {}, '× ' + t.title),
                  h(
                    'pre',
                    { class: 'agent-code' },
                    [t.location, t.error, t.actual != null ? 'Received ' + t.actual : '']
                      .filter(Boolean)
                      .join('\n'),
                  ),
                )
              : h('div', { class: 'passed' }, '✓ ' + t.title),
          ),
        );
      }),
    );
    answer.textContent = options.suites
      ? errors[0]?.error || 'All checks passed.'
      : fixed
        ? 'Saved the description in the sample. All checks passed.'
        : 'For Light Me Up, use the alt text “' + correction + '”';
    fix.say(fixed ? 'Replay failure' : 'Apply fix and rerun');
    if (send) emit({ passed: tests.length - errors.length, failed: errors.length, suites });
  }
  draw(false);
  return { destroy: dispose };
}
