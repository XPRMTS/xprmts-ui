import { action as primary } from '../studio-action.js';
import { h } from '../../pieces/core.js';
import { key, mark, press } from '../specimen.js';
import { studio, photo, select, icons } from '../studio.js';

export const id = 'launch-checklist',
  name = 'Launch checklist',
  about = 'Prep a drop';
export const use =
  'Check each part of a print release. When all four are ready, preview the finished announcement. Nothing gets published.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'stage', 'Progress', 'proofed', ['Fresh', 'Proofed', 'Ready'], 'Pick a starting stage.'),
];
export const variants = [
  ['Blank', { stage: 'fresh' }],
  ['Almost there', { completed: 3 }],
  ['Announcement', { stage: 'ready', preview: true }],
];
export const connect = `const demo = document.querySelector('#launch-checklist');
mount(demo, pictures, demo.dataset);
demo.addEventListener('readinesschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, pop, dispose, onClose } = studio(host, id, 'readinesschange');
  const tasks = ['Proof the paper', 'Number the edition', 'Write the print notes', 'Check shipping rates'];
  const initial = options.completed ?? { fresh: 0, ready: 4 }[options.stage] ?? 2;
  let open = !!options.preview;
  const text = h('span', { role: 'status' }),
    lines = tasks.map(() => h('i'));
  const rows = tasks.map((t, i) =>
    key(t, [mark(icons.check), t], () => {
      states[i] = !states[i];
      sync(true);
    }),
  );
  const states = tasks.map((_, i) => i < initial);
  const group = h('div', { class: 'launch-list' }, rows),
    poster = h(
      'div',
      { class: 'launch-art st-cut' },
      photo(pictures[3]),
      h('strong', {}, 'Passage'),
      h('span', {}, '25 signed prints'),
    );
  const next = primary(onClose, ['Preview release', 'Edit checklist'], () => {
    open = !open;
    sync(false);
  });
  host.replaceChildren(
    h('div', { class: 'xpui-tool-row' }, 'Print release', text),
    h('div', { class: 'launch-meter' }, lines),
    group,
    poster,
    next,
  );
  function sync(change) {
    const n = states.filter(Boolean).length;
    rows.forEach((row, i) => {
      press(row, states[i]);
      lines[i].toggleAttribute('data-lit', i < n);
    });
    text.textContent = n + ' of 4 ready';
    next.button.disabled = n < 4;
    next.say(open ? 'Edit checklist' : 'Preview release');
    poster.hidden = !open;
    group.hidden = open;
    if (open) pop(poster, 0.97);
    if (change) emit({ states: [...states], ready: n === 4 });
  }
  sync(false);
  return { destroy: dispose };
}
