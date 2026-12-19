import { tabbed } from '../workshop.js';
import { clamp } from '../../pieces/core.js';
import { studio, select } from '../studio.js';
import { swatch } from '../workshop.js';

export const id = 'heat-haze-change',
  name = 'Heat haze change',
  about = 'Adjust image distortion';
export const use =
  'Bend a print through rippling air. Choose short ripples or broad waves. Drag the image or use the slider.';
export const keys = [['Keyboard', 'Arrow keys adjust the slider.']];
const modes = ['Low', 'Medium', 'High'];
export const settings = (t) => [select(t, 'mode', 'Amount', 'low', modes, 'Choose the starting amount.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#heat-haze-change');
mount(demo, pictures, demo.dataset);
demo.addEventListener('heathazechangechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'heathazechangechange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  let wavelength = 1;
  const print = swatch(
    host,
    [pictures[1], pictures[2]],
    index,
    onClose,
    emit,
    'Heat haze',
    (a, b, out, w, hgt, f) => {
      for (let y = 0; y < hgt; y++)
        for (let x = 0; x < w; x++) {
          const p = (y * w + x) * 4;
          const u = clamp(
              x +
                Math.round(
                  f *
                    (12 * Math.sin(y * wavelength * 0.065 + f * 7) +
                      6 * Math.sin(y * wavelength * 0.14 + x * 0.025)),
                ),
              0,
              w - 1,
            ),
            q = (y * w + u) * 4;
          for (let j = 0; j < 3; j++) out[p + j] = a[q + j];
          out[p + 3] = 255;
        }
    },
  );
  const air = tabbed('Air', ['Ripples', 'Waves'], 0, (i) => {
    wavelength = i === 0 ? 1 : 0.42;
    print.refresh();
  });
  host.prepend(air);
  return { destroy: dispose };
}
