import { accepts, project_timeline as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { h } from '../../pieces/core.js';
import { key, press } from '../specimen.js';
import { studio, select, row, pile, hint, code, head, panel, state, rail } from '../studio.js';
import { div, label } from '../workshop.js';

export const id = 'project-timeline',
  name = 'Project timeline',
  about = 'Move a deadline';
export const use = 'Pick a task. Move its deadline and check whether the tasks still run in order.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const defaultModes = ['Sketch', 'Proof', 'Print'];
export const settings = (t) => [
  select(t, 'mode', 'Task', 'sketch', defaultModes, 'Choose the starting task.'),
];
export const variants = defaultModes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#project-timeline');
mount(demo, [], demo.dataset);
demo.addEventListener('projecttimelinechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Give a month and three tasks with deadlines from day 1 through 10.',
    );
  const modes = input ? input.labels : defaultModes;
  const { emit, dispose } = studio(host, id, 'projecttimelinechange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const due = input ? [...input.days] : [2, 5, 8],
    date = code(''),
    caption = state('');
  const tasks = modes.map((name, i) => {
    const b = key(
      name,
      [label(name), div('track', h('i'))],
      () => {
        index = i;
        paint();
        emit({ task: name, day: due[i] });
      },
      'st-wide',
    );
    return b;
  });
  const days = rail(
    'Deadline',
    due[index],
    10,
    (v) => {
      due[index] = v;
      paint();
      emit({ task: modes[index], day: v });
    },
    1,
  );
  function paint() {
    tasks.forEach((b, i) => {
      press(b, i === index);
      b.querySelector('i').style.left = (due[i] - 1) * 10 + '%';
    });
    days.value = due[index];
    date.textContent = (input?.month ?? 'Jun') + ' ' + due[index];
    caption.textContent = due.some((v, i) => i && v <= due[i - 1])
      ? 'Check the task order'
      : modes[index] + ' deadline';
  }
  host.replaceChildren(
    row(head('Print run'), date),
    pile(tasks),
    panel(caption, days, row(hint('Jun 1'), hint('Jun 10'))),
  );
  paint();
  return { destroy: dispose };
}
