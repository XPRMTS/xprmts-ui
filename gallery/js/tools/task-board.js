import { h, still, T } from '../../pieces/core.js';
import { key, press } from '../specimen.js';
import { studio, photo, select, row, code, head, state } from '../studio.js';

export const id = 'task-board',
  name = 'Task board',
  about = 'Move jobs';
export const use =
  'Select a task to move it between the two columns. You can also drag a task to the other column.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'mode', 'Stage', 'started', ['Started', 'Halfway', 'Complete'], 'Choose the starting stage.'),
];
export const variants = [
  ['Started', { mode: 'started' }],
  ['Halfway', { mode: 'halfway' }],
  ['Complete', { mode: 'complete' }],
];
export const connect = `const demo = document.querySelector('#task-board');
mount(demo, pictures, demo.dataset);
demo.addEventListener('taskboardchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'taskboardchange');
  const tasks = ['Crop', 'Proof', 'Sign', 'Pack'],
    done = tasks.map(
      (_, i) => i < [1, 2, 4][Math.max(0, ['started', 'halfway', 'complete'].indexOf(options.mode))],
    );
  const status = state('');
  const zones = ['To do', 'Done'].map((s, i) =>
    h(
      'div',
      {
        class: 'jobs',
        ondragover: (e) => e.preventDefault(),
        ondrop: (e) => {
          const n = cards.indexOf(host.querySelector('[data-drag]'));
          if (n >= 0 && +done[n] !== i) {
            e.preventDefault();
            move(n);
          }
        },
      },
      head(s),
    ),
  );
  const cards = tasks.map((s, i) => {
    const b = key(s, [photo(pictures[i]), s], () => move(i), 'job');
    b.draggable = true;
    b.ondragstart = (e) => {
      b.setAttribute('data-drag', '');
      e.dataTransfer.setData('text/plain', s);
    };
    b.ondragend = () => b.removeAttribute('data-drag');
    return b;
  });
  function move(i) {
    const b = cards[i],
      from = b.getBoundingClientRect();
    done[i] = !done[i];
    render();
    b.focus({ preventScroll: true });
    const to = b.getBoundingClientRect();
    if (!still.matches)
      b.animate(
        [
          { transform: 'translate(' + (from.x - to.x) + 'px,' + (from.y - to.y) + 'px)' },
          { transform: 'none' },
        ],
        { duration: T(270), easing: 'cubic-bezier(.18,.8,.25,1)' },
      );
    emit({ task: tasks[i], done: done[i] });
  }
  function render() {
    cards.forEach((b, i) => {
      zones[+done[i]].append(b);
      press(b, done[i]);
    });
    status.textContent = done.filter(Boolean).length + ' of 4 done';
  }
  host.replaceChildren(row(code('Edition 02'), status), h('div', { class: 'st-grid' }, zones));
  render();
  return { destroy: dispose };
}
