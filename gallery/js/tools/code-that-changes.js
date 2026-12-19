import { h } from '../../pieces/core.js';
import { choices } from '../specimen.js';
import { studio, photo, select, row } from '../studio.js';

export const id = 'code-that-changes',
  name = 'Code that changes',
  about = 'Rules';
export const use =
  'Step through three CSS rules. Each step updates the print and shows the code responsible for the change.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'mode', 'Step', 'crop', ['Crop', 'Round', 'Tilt'], 'Choose the starting step.'),
];
export const variants = [
  ['Crop', { mode: 'crop' }],
  ['Round', { mode: 'round' }],
  ['Tilt', { mode: 'tilt' }],
];
export const connect = `const demo = document.querySelector('#code-that-changes');
mount(demo, pictures, demo.dataset);
demo.addEventListener('codethatchangeschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'codethatchangeschange');
  const names = ['Crop', 'Round', 'Tilt'];
  const rules = ['object-fit: cover;', 'border-radius: 12px;', 'transform: rotate(-8deg);'];
  const frame = photo(pictures[1]),
    lines = rules.map((s) => h('span', {}, s));
  const group = choices('Rule', names, (i) => selectRule(i, true));
  function selectRule(step, send) {
    group.show(step);
    frame.style.borderRadius = step ? '12px' : '0';
    frame.style.transform = step === 2 ? 'rotate(-8deg)' : 'none';
    lines.forEach((el, j) => {
      el.hidden = j > step;
      el.classList.toggle('hot', j === step);
    });
    if (send) emit({ step, css: rules.slice(0, step + 1).join(' ') });
  }
  host.replaceChildren(
    h('div', { class: 'css-stage' }, frame),
    h('div', { class: 'css-lines' }, 'img {', lines, '}'),
    group.row,
  );
  selectRule(Math.max(0, ['crop', 'round', 'tilt'].indexOf(options.mode)), false);
  return { destroy: dispose };
}
