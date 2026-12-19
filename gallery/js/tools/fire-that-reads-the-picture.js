import { key, press } from '../specimen.js';
import { studio, select, noise } from '../studio.js';
import { swatch } from '../workshop.js';

export const id = 'fire-that-reads-the-picture',
  name = 'Fire that reads the picture',
  about = 'Light the contours';
export const use =
  'Trace the strongest changes in brightness with sparks. Isolate edges to see where the fire starts. Drag the image or use the slider.';
export const keys = [['Keyboard', 'Arrow keys adjust the slider.']];
const modes = ['Low', 'Medium', 'High'];
export const settings = (t) => [select(t, 'mode', 'Amount', 'low', modes, 'Choose the starting amount.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#fire-that-reads-the-picture');
mount(demo, pictures, demo.dataset);
demo.addEventListener('firethatreadsthepicturechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'firethatreadsthepicturechange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  let edges = false;
  const print = swatch(
    host,
    [pictures[2], pictures[0]],
    index,
    onClose,
    emit,
    'Flame height',
    (a, b, out, w, hgt, f) => {
      const random = noise(52);
      for (let y = 0; y < hgt; y++)
        for (let x = 0; x < w; x++) {
          const p = (y * w + x) * 4;
          const behind = p >= w * 4 ? p - w * 4 : p,
            edge = Math.abs(a[p] - a[behind]) + Math.abs(a[p + 1] - a[behind + 1]);
          const glow = Math.min(1, edge / 40) * (0.63 + random() * 0.5) * f;
          for (let j = 0; j < 3; j++)
            out[p + j] = a[p + j] * (edges ? 0 : 1 - f * 0.86) + glow * [255, 123, 12][j];
          if (y > 0 && glow > 0.5) {
            const q = p - 4 * w * Math.min(y, Math.floor((6 + 12 * random()) * f));
            out[q] = 255;
            out[q + 1] = 142;
            out[q + 2] = 30;
          }
          out[p + 3] = 255;
        }
    },
  );
  const outline = key(
    'Edges only',
    'Edges only',
    () => {
      edges = !edges;
      press(outline, edges);
      print.refresh();
    },
    'ai-command',
  );
  press(outline, false);
  print.name.parentElement.append(outline);
  return { destroy: dispose };
}
