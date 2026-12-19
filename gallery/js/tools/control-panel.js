import { h } from '../../pieces/core.js';
import { key, mark, press } from '../specimen.js';
import { studio, photo, select } from '../studio.js';

export const id = 'control-panel',
  name = 'Control panel',
  about = 'Tune a print';
export const use =
  'Switch color, contrast and the paper border independently. Adjust brightness while keeping the other settings.';
export const keys = [
  ['Space or Enter', 'Toggle a setting'],
  ['Arrows', 'Adjust brightness'],
];
export const settings = (t) => [
  select(t, 'preset', 'Preset', 'print', ['Print', 'Mono', 'Punch'], 'Choose a proofing preset.'),
];
export const variants = [
  ['In color', { preset: 'punch' }],
  ['Black and white', { preset: 'mono' }],
  ['Low light', { brightness: 55 }],
];
export const connect = `const demo = document.querySelector('#control-panel');
mount(demo, pictures, demo.dataset);
demo.addEventListener('adjustments', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'adjustments');
  const states = { mono: [false, true, true], punch: [true, true, false] }[options.preset] ?? [
    true,
    false,
    true,
  ];
  const art = photo(pictures[1]),
    view = h('div', { class: 'proof-display' }, art);
  const iconsFor = [
    'M12 2C8 8 5 11 5 15a7 7 0 0 0 14 0c0-4-3-7-7-13ZM9 15q0 3 3 3',
    'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20M12 2v20M15 4v16M18 6v12',
    'M3 3h18v18H3ZM7 7h10v10H7Z',
  ];
  const toggles = ['Color', 'Contrast', 'Border'].map((text, i) =>
    key(
      text,
      [mark(iconsFor[i]), text],
      () => {
        states[i] = !states[i];
        show(true);
      },
      'st-on',
    ),
  );
  const slider = h('input', {
    type: 'range',
    min: 40,
    max: 130,
    value: options.brightness ?? 100,
    'aria-label': 'Brightness',
    oninput: () => show(true),
  });
  const value = h('span');
  host.replaceChildren(
    view,
    h('div', { class: 'st-row' }, toggles),
    h(
      'div',
      { class: 'st-row' },
      mark('M12 2v3m0 14v3M2 12h3m14 0h3M8 12a4 4 0 1 0 8 0a4 4 0 0 0-8 0'),
      slider,
      value,
    ),
  );
  function show(change) {
    const [color, contrast, border] = states,
      brightness = +slider.value;
    toggles.forEach((b, i) => press(b, states[i]));
    value.textContent = brightness + '%';
    art.style.filter =
      'grayscale(' +
      Number(!color) +
      ') contrast(' +
      (contrast ? 1.5 : 1) +
      ') brightness(' +
      brightness +
      '%)';
    view.style.padding = border ? '4cqi' : '0px';
    if (change) emit({ color, contrast, border, brightness });
  }
  show(false);
  return { destroy: dispose };
}
