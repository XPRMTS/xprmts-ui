import { applause as validateRecords, showIssue } from '../record-inputs.js';
import { h } from '../../pieces/core.js';
import { key, mark } from '../specimen.js';
import { studio, stack, select, icons } from '../studio.js';

export const id = 'clap-button',
  name = 'Clap button',
  about = 'Applaud a story';
export const use = 'Clap up to ten times. Each press lights another ray. Undo removes just your applause.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'start', 'Your applause', 'none', ['None', 'Five', 'Ten'], 'Choose a starting score.'),
];
export const variants = [
  ['First clap', { n: 1 }],
  ['Halfway', { start: 'five' }],
  ['All ten', { start: 'ten' }],
];
export const connect = `const demo = document.querySelector('#clap-button');
mount(demo, [], demo.dataset);
demo.addEventListener('applause', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  if (
    Object.hasOwn(options, 'title') ||
    Object.hasOwn(options, 'byline') ||
    Object.hasOwn(options, 'others')
  ) {
    const issue = validateRecords(options);
    if (issue) return showIssue(host, issue);
  }
  const { emit, number, pop, dispose } = studio(host, id, 'applause');
  let n = options.n ?? { ten: 10, five: 5 }[options.start] ?? 0;
  const rays = Array.from({ length: 10 }, (_, i) => h('i', { style: '--i:' + i }));
  const total = h('strong'),
    label = h('span', { class: 'st-sub', role: 'status' });
  const hand = mark(
    'M7 12V5a1.5 1.5 0 0 1 3 0v6M10 5V3a1.5 1.5 0 0 1 3 0v8M13 5a1.5 1.5 0 0 1 3 0v7M16 8a1.5 1.5 0 0 1 3 0v7a7 7 0 0 1-13 4L2 13a1.6 1.6 0 0 1 2-2l3 3v-3',
  );
  const clap = key(
    'Clap',
    [rays, hand],
    () => {
      if (n < 10) {
        n++;
        pop(hand);
        show(true);
      }
    },
    'clap',
  );
  const undo = key(
    'Undo applause',
    mark(icons.undo),
    () => {
      n = 0;
      show(true);
    },
    'st-icon',
  );
  host.replaceChildren(
    h(
      'div',
      { class: 'st-row' },
      stack(options.title ?? 'After the last train', options.byline ?? 'Field notes · 6 min'),
      undo,
    ),
    clap,
    total,
    label,
  );
  function show(change) {
    number(total, (options.others ?? 994) + n);
    undo.disabled = !n;
    clap.setAttribute('aria-disabled', String(n === 10));
    rays.forEach((el, i) => el.toggleAttribute('data-hit', i < n));
    label.textContent = n ? n + ' of 10 claps given' : 'Tap to applaud';
    if (change) emit({ total: (options.others ?? 994) + n, claps: n });
  }
  show(false);
  return { destroy: dispose };
}
