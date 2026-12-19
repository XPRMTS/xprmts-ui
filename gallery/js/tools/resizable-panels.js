import { h, clamp } from '../../pieces/core.js';
import { key } from '../specimen.js';
import { studio, photo, select, row, code } from '../studio.js';

export const id = 'resizable-panels',
  name = 'Resizable panels',
  about = 'Size panes';
export const use =
  'Drag the divider or use arrow keys to set each print width. Choose Equal to reset the split.';
export const keys = [
  ['Left or right', 'Resize the panels'],
  ['Home or End', 'Move to either limit'],
];
export const settings = (t) => [
  select(t, 'mode', 'Split', 'equal', ['Equal', 'Left', 'Right'], 'Choose the starting split.'),
];
export const variants = [
  ['Equal', { mode: 'equal' }],
  ['Left', { mode: 'left' }],
  ['Right', { mode: 'right' }],
];
export const connect = `const demo = document.querySelector('#resizable-panels');
mount(demo, pictures, demo.dataset);
demo.addEventListener('resizablepanelschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'resizablepanelschange');
  let value = [50, 70, 30][Math.max(0, ['equal', 'left', 'right'].indexOf(options.mode))];
  const split = h('div', { class: 'panes' }, photo(pictures[0]), photo(pictures[1]));
  const grip = h(
    'div',
    {
      role: 'separator',
      tabindex: 0,
      'aria-label': 'Print width',
      'aria-orientation': 'vertical',
      'aria-valuemin': 20,
      'aria-valuemax': 80,
    },
    h('i'),
  );
  split.append(grip);
  const a = code(''),
    b = code('');
  function show(v, send = true) {
    value = clamp(Math.round(v), 20, 80);
    split.style.setProperty('--left', value + '%');
    grip.setAttribute('aria-valuenow', value);
    a.textContent = value + '%';
    b.textContent = 100 - value + '%';
    if (send) emit({ left: value, right: 100 - value });
  }
  grip.onkeydown = (e) => {
    const x = { ArrowLeft: value - 5, ArrowRight: value + 5, Home: 20, End: 80 }[e.key];
    if (x !== undefined) {
      e.preventDefault();
      show(x);
    }
  };
  grip.onpointerdown = (e) => grip.setPointerCapture(e.pointerId);
  grip.onpointermove = (e) => {
    if (!grip.hasPointerCapture(e.pointerId)) return;
    const r = split.getBoundingClientRect();
    show(((e.clientX - r.left) / r.width) * 100);
  };
  host.replaceChildren(
    split,
    row(
      a,
      key('Equal', 'Equal', () => show(50)),
      b,
    ),
  );
  show(value, false);
  return { destroy: dispose };
}
