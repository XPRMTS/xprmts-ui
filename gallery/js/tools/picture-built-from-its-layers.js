import { key, press } from '../specimen.js';
import { row } from '../studio.js';
import { studio, select } from '../studio.js';
import { swatch } from '../workshop.js';

export const id = 'picture-built-from-its-layers',
  name = 'Picture built from its layers',
  about = 'Build the print';
export const use =
  'Mix red, green and blue back into a grayscale image. Toggle individual channels to inspect the mix. Drag the image or use the slider.';
export const keys = [['Keyboard', 'Arrow keys adjust the slider.']];
const modes = ['Low', 'Medium', 'High'];
export const settings = (t) => [select(t, 'mode', 'Amount', 'low', modes, 'Choose the starting amount.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#picture-built-from-its-layers');
mount(demo, pictures, demo.dataset);
demo.addEventListener('picturebuiltfromitslayerschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'picturebuiltfromitslayerschange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const channels = [true, true, true];
  const print = swatch(
    host,
    [pictures[2], pictures[3]],
    index,
    onClose,
    emit,
    'Color layers',
    (a, b, out, w, hgt, f) => {
      for (let y = 0; y < hgt; y++)
        for (let x = 0; x < w; x++) {
          const p = (y * w + x) * 4;
          const luma = 0.24 * a[p] + 0.66 * a[p + 1] + 0.1 * a[p + 2];
          for (let j = 0; j < 3; j++) {
            const s = channels[j] ? f : 0;
            out[p + j] = luma * (1 - s) + a[p + j] * s;
          }
          out[p + 3] = 255;
        }
    },
  );
  const toggles = ['Red', 'Green', 'Blue'].map((name, i) => {
    const b = key(
      name,
      name,
      () => {
        channels[i] = !channels[i];
        press(b, channels[i]);
        print.refresh();
      },
      'ai-command',
    );
    b.style.setProperty('--channel', ['#fb795f', '#53d497', '#619dff'][i]);
    press(b, true);
    return b;
  });
  print.el.after(row(...toggles));
  return { destroy: dispose };
}
