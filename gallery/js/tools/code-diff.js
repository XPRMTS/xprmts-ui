import { action as primary } from '../studio-action.js';
import { h } from '../../pieces/core.js';

import { studio, select, row, pile, code, state } from '../studio.js';

export const id = 'code-diff',
  name = 'Code diff',
  about = 'Review CSS';
export const use =
  'Toggle between the original and proposed CSS. Apply or undo the changes to the sample button and compare the shape.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'mode', 'Change', 'corners', ['Corners', 'Padding', 'Both'], 'Choose the starting change.'),
];
export const variants = [
  ['Corners', { mode: 'corners' }],
  ['Padding', { mode: 'padding' }],
  ['Both', { mode: 'both' }],
];
export const connect = `const demo = document.querySelector('#code-diff');
mount(demo, [], demo.dataset);
demo.addEventListener('codediffchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'codediffchange');
  const mode = Math.max(0, ['corners', 'padding', 'both'].indexOf(options.mode));
  let applied = false;
  const demo = h('span', { class: 'chip' }, 'Proof 08');
  const rows = [
    ['border-radius', '4px', '24px'],
    ['padding', '6px', '18px'],
  ];
  const changes = rows.filter((_, i) => i === mode || mode === 2);
  const lines = changes.flatMap(([prop, a, b]) => [
    h('del', {}, '− ' + prop + ': ' + a + ';'),
    h('ins', {}, '+ ' + prop + ': ' + b + ';'),
  ]);
  const toggle = primary(onClose, ['Apply changes', 'Undo changes'], () => {
    applied = !applied;
    paint(true);
  });
  const label = state('');
  function paint(send) {
    demo.style.borderRadius = applied && mode !== 1 ? '24px' : '4px';
    demo.style.padding = applied && mode !== 0 ? '18px' : '6px';
    lines.forEach((l, i) => l.classList.toggle('selected', i % 2 === +applied));
    toggle.say(applied ? 'Undo changes' : 'Apply changes');
    label.textContent = applied ? 'Changes applied' : 'Original';
    if (send) emit({ applied, radius: demo.style.borderRadius });
  }
  host.replaceChildren(
    row(code('label.css'), label),
    h('div', { class: 'chip-box' }, demo),
    pile(...lines),
    toggle,
  );
  paint(false);
  return { destroy: dispose };
}
