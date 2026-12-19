import { h } from '../../pieces/core.js';
import { key, mark, press } from '../specimen.js';
import { studio, photo, select, icons, row, code, state } from '../studio.js';

export const id = 'toolbar',
  name = 'Toolbar',
  about = 'Edit a print';
export const use = 'Turn, mirror or desaturate a print. Reset restores the original in one press.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(
    t,
    'mode',
    'Starting view',
    'original',
    ['Original', 'Mirrored', 'Mono'],
    'Choose the first edit to apply to the print.',
  ),
];
export const variants = [
  ['Original', { mode: 'original' }],
  ['Mirrored', { mode: 'mirrored' }],
  ['Mono', { mode: 'mono' }],
];
export const connect = `const demo = document.querySelector('#toolbar');
mount(demo, pictures, demo.dataset);
demo.addEventListener('toolbarchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'toolbarchange');
  let turns = 0,
    mirror = Math.max(0, ['original', 'mirrored', 'mono'].indexOf(options.mode)) === 1,
    mono = Math.max(0, ['original', 'mirrored', 'mono'].indexOf(options.mode)) === 2;
  const image = photo(pictures[0]),
    info = state('');
  const tools = [
    ['Rotate', 'M20 11a8 8 0 1 0-2 6M20 4v7h-7', () => (turns = (turns + 1) % 4)],
    ['Mirror', 'M12 3v18M8 5L2 19h6ZM16 5l6 14h-6Z', () => (mirror = !mirror)],
    ['Monochrome', 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 3v18M8 5v14M5 8v8', () => (mono = !mono)],
    [
      'Reset print',
      icons.undo,
      () => {
        mirror = mono = false;
        turns = 0;
      },
    ],
  ].map(([label, path, act]) =>
    key(
      label,
      mark(path),
      () => {
        act();
        show(true);
      },
      'st-icon st-on',
    ),
  );
  const bar = h('div', { class: 'bar', role: 'group', 'aria-label': 'Print tools' }, tools);
  host.replaceChildren(h('div', { class: 'st-cut' }, image), bar, row(code(pictures[0].title), info));
  function show(send) {
    image.style.transform = 'rotate(' + turns * 90 + 'deg) scaleX(' + (mirror ? -1 : 1) + ')';
    image.style.filter = mono ? 'grayscale(1)' : 'none';
    press(tools[1], mirror);
    press(tools[2], mono);
    tools[3].disabled = !(turns || mirror || mono);
    info.textContent = [turns * 90 + '°', mirror ? 'Mirrored' : '', mono ? 'Mono' : '']
      .filter(Boolean)
      .join(' · ');
    if (send) emit({ turns, mirror, mono });
  }
  show(false);
  return { destroy: dispose };
}
