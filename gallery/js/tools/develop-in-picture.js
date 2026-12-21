import { action as primary } from '../studio-action.js';
import { h, run, still } from '../../pieces/core.js';

import { studio, photo, select, row, code, rail } from '../studio.js';

export const id = 'develop-in-picture',
  name = 'Develop-in picture',
  about = 'Develop';
export const use =
  'Use the exposure slider to bring the print into focus. Play the development or stop on any frame.';
export const keys = [['Tab', 'Move to Exposure.'], ['Arrow keys', 'Adjust exposure before developing the image.'], ['Space or Enter', 'Choose Develop, then Keep frame.']];
export const settings = (t) => [
  select(t, 'mode', 'Exposure', 'half', ['Half', 'Blank', 'Full'], 'Choose the starting exposure.'),
];
export const variants = [
  ['Half', { mode: 'half' }],
  ['Blank', { mode: 'blank' }],
  ['Full', { mode: 'full' }],
];
export const connect = `const demo = document.querySelector('#develop-in-picture');
mount(demo, pictures, demo.dataset);
demo.addEventListener('developinpicturechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'developinpicturechange');
  let value = [50, 0, 100][Math.max(0, ['half', 'blank', 'full'].indexOf(options.mode))],
    active = false,
    version = 0;
  const stamp = h('span', { role: 'status' }),
    keep = h(
      'button',
      {
        type: 'button',
        class: 'sample-key',
        onclick: () => {
          active = false;
          version++;
          paint(false);
          stamp.textContent = 'Kept ' + value + '%';
          emit({ exposure: value, seconds: value / 42, kept: true });
        },
      },
      'Keep frame',
    );
  const elapsed = code('');
  const img = photo(pictures[3]),
    amount = code('');
  const slider = rail('Exposure', value, 100, (v) => {
    active = false;
    value = v;
    paint(true);
  });
  const button = primary(onClose, ['Develop', 'Stop', 'Replay'], () => {
    if (active) {
      active = false;
      paint(true);
      return;
    }
    if (value >= 100) value = 0;
    let start = value,
      time = 0;
    const token = ++version;
    active = true;
    paint(false);
    run((dt) => {
      if (token !== version || !active) return false;
      time += dt;
      value = still.matches ? 100 : Math.min(100, Math.round(start + time * 42));
      if (value === 100) active = false;
      paint(!active);
      return active;
    });
  });
  function paint(send) {
    const k = value / 100;
    img.style.opacity = k;
    img.style.filter =
      'blur(' + (1 - k) ** 3 * 18 + 'px) grayscale(' + (1 - k) + ') contrast(' + (1 + k * (1 - k)) + ')';
    slider.value = value;
    amount.textContent = value + '%';
    elapsed.textContent = (value / 42).toFixed(2) + ' s';
    button.say(active ? 'Stop' : value === 100 ? 'Replay' : 'Develop');
    if (send) emit({ exposure: value, seconds: value / 42, kept: false });
  }
  host.replaceChildren(
    h('div', { class: 'tray' }, h('div', { class: 'st-cut' }, img)),
    slider,
    row(amount, elapsed, button),
    row(keep, stamp),
  );
  paint(false);
  onClose(() => (active = false));
  return { destroy: dispose };
}
