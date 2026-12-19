import { h } from '../../pieces/core.js';
import { key, press } from '../specimen.js';
import { studio, photo, select } from '../studio.js';

export const id = 'timeline',
  name = 'Timeline',
  about = 'Trace a print';
export const use =
  'Select an entry to see how the picture changed from a tonal study to a finished print. This is a sample production diary.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'step', 'Stage', 'color', ['Study', 'Color', 'Proof', 'Print'], 'Choose a stage in the process.'),
];
export const variants = [
  ['Tonal study', { step: 'study' }],
  ['Test strip', { step: 'proof' }],
  ['Final print', { step: 'print' }],
];
export const connect = `const demo = document.querySelector('#timeline');
mount(demo, pictures, demo.dataset);
demo.addEventListener('timelinechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'timelinechange');
  const stages = ['Study', 'Color', 'Proof', 'Print'],
    dates = ['8 Apr', '10 Apr', '13 Apr', '18 Apr'];
  const words = [
    'Map the light and dark areas.',
    'Build up the blue and gold.',
    'Check a crop at print size.',
    'Sign the finished edition.',
  ];
  const pic = photo(pictures[0]),
    note = h('span', { role: 'status' });
  const rows = stages.map((s, i) => key(null, [h('i'), h('span', {}, dates[i]), s], () => show(i, true)));
  const frame = h('div', { class: 'st-cut' }, pic);
  host.replaceChildren(
    h('div', { class: 'timeline-sequence' }, h('div', { class: 'studio-dates' }, rows), frame),
    note,
  );
  function show(step, change) {
    host.dataset.stage = stages[step];
    note.textContent = words[step];
    rows.forEach((b, i) => press(b, i === step));
    if (change) emit({ step, date: dates[step], title: stages[step] });
  }
  show(
    Math.max(
      0,
      stages.findIndex((s) => s.toLowerCase() === (options.step ?? 'color')),
    ),
    false,
  );
  return { destroy: dispose };
}
