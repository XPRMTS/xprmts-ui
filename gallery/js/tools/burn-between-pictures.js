import { key, mark, press } from '../specimen.js';
import { photo, row } from '../studio.js';
import { clamp } from '../../pieces/core.js';
import { studio, select, noise } from '../studio.js';
import { swatch } from '../workshop.js';

export const id = 'burn-between-pictures',
  name = 'Burn between pictures',
  about = 'Burn across';
export const use =
  'Sweep a rough glowing edge from one exposure to the next. Swap the prints to reverse their roles. Drag the image or use the slider.';
export const keys = [['Keyboard', 'Arrow keys adjust the slider.']];
const modes = ['Low', 'Medium', 'High'];
export const settings = (t) => [select(t, 'mode', 'Amount', 'low', modes, 'Choose the starting amount.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#burn-between-pictures');
mount(demo, pictures, demo.dataset);
demo.addEventListener('burnbetweenpictureschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'burnbetweenpictureschange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  let reversed = false;
  const print = swatch(
    host,
    [pictures[0], pictures[1]],
    index,
    onClose,
    emit,
    'Transition',
    (a, b, out, w, hgt, f) => {
      if (reversed) [a, b] = [b, a];
      const random = noise(52);
      for (let y = 0; y < hgt; y++)
        for (let x = 0; x < w; x++) {
          const p = (y * w + x) * 4;
          const edge =
            x / w + 0.04 * Math.sin(y / 29) + 0.026 * Math.cos(y / 9) + random() * 0.022 - (f * 1.22 - 0.1);
          const blend = clamp(0.5 - edge * 36, 0, 1);
          for (let j = 0; j < 3; j++)
            out[p + j] =
              a[p + j] * (1 - blend) + b[p + j] * blend + Math.exp(-Math.abs(edge) * 40) * [255, 135, 34][j];
          out[p + 3] = 255;
        }
    },
  );
  const a = photo(pictures[0]),
    b = photo(pictures[1]);
  const swap = key(
    'Swap prints',
    [mark('M4 8h16l-4-4M20 16H4l4 4'), 'Swap'],
    () => {
      reversed = !reversed;
      press(swap, reversed);
      strip.replaceChildren(reversed ? b : a, swap, reversed ? a : b);
      print.refresh();
    },
    'ai-command',
  );
  const strip = row(a, swap, b);
  strip.classList.add('burn-ends');
  host.append(strip);
  return { destroy: dispose };
}
