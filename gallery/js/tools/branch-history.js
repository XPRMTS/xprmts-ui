import { accepts, branch_history as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { key, press } from '../specimen.js';
import { studio, select, row, code, head, reveal, drawing } from '../studio.js';

export const id = 'branch-history',
  name = 'Branch history',
  about = 'Trace edits';
export const use =
  'Follow a poster from the main file through a color branch and back to the final print. The dot tracks the selected revision.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'mode', 'Revision', 'start', ['Start', 'Fork', 'Merge'], 'Choose the starting revision.'),
];
export const variants = [
  ['Start', { mode: 'start' }],
  ['Fork', { mode: 'fork' }],
  ['Merge', { mode: 'merge' }],
];
export const connect = `const demo = document.querySelector('#branch-history');
mount(demo, [], demo.dataset);
demo.addEventListener('branchhistorychange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Give five revision titles and two branch names. Revisions alternate between the main and trial branches.',
    );

  const { emit, dispose } = studio(host, id, 'branchhistorychange');
  const names = input?.revisions ?? [
      'First proof',
      'Try blue',
      'Fix margins',
      'Lift shadows',
      'Merge colors',
    ],
    branches = input ? names.map((_, i) => input.branches[i % 2]) : ['Main', 'Blue', 'Main', 'Blue', 'Main'];
  let index = [0, 1, 4][Math.max(0, ['start', 'fork', 'merge'].indexOf(options.mode))];
  const graph = drawing(
    'Two connected revision paths',
    '<path d="M15 30H285" stroke="var(--text-2)"/><path d="M15 30C58 30 40 100 82 100H216C265 100 245 30 285 30" stroke="currentColor"/>' +
      names
        .map((_, i) => '<circle cx="' + (15 + i * 67.5) + '" cy="' + (i % 2 ? 100 : 30) + '" r="8"/>')
        .join(''),
    130,
  );
  const buttons = names.map((s, i) =>
    key(
      '0' + (i + 1) + ' ' + s,
      '0' + (i + 1),
      () => {
        index = i;
        show(true);
      },
      'st-on',
    ),
  );
  const title = head(''),
    lane = code('');
  function show(send) {
    buttons.forEach((b, i) => press(b, i === index));
    graph.querySelectorAll('circle').forEach((c, i) => c.classList.toggle('here', i === index));
    title.textContent = names[index];
    lane.textContent = branches[index];
    if (send) {
      reveal(title);
      emit({ revision: index + 1, branch: branches[index] });
    }
  }
  host.replaceChildren(row(title, lane), graph, row(buttons));
  show(false);
  return { destroy: dispose };
}
