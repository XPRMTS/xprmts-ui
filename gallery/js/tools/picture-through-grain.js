import { key, press } from '../specimen.js';
import { studio, select, noise } from '../studio.js';
import { swatch } from '../workshop.js';

export const id = 'picture-through-grain',
  name = 'Picture through grain',
  about = 'Develop from grain';
export const use =
  'Resolve coarse grain into a finished print. Compare the grain on the left against the original on the right. Drag the image or use the slider.';
export const keys = [['Keyboard', 'Arrow keys adjust the slider.']];
const modes = ['Low', 'Medium', 'High'];
export const settings = (t) => [select(t, 'mode', 'Amount', 'low', modes, 'Choose the starting amount.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#picture-through-grain');
mount(demo, pictures, demo.dataset);
demo.addEventListener('picturethroughgrainchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'picturethroughgrainchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  let compare = false;
  const print = swatch(
    host,
    [pictures[3], pictures[2]],
    index,
    onClose,
    emit,
    'Focus',
    (a, b, out, w, hgt, f) => {
      const random = noise(52);
      for (let y = 0; y < hgt; y++)
        for (let x = 0; x < w; x++) {
          const p = (y * w + x) * 4;
          const speck = random() * 255,
            ratio = compare && x >= w / 2 ? 1 : f * f;
          for (let j = 0; j < 3; j++) out[p + j] = ratio * a[p + j] + (1 - ratio) * speck;
          out[p + 3] = 255;
        }
    },
  );
  const proof = key(
    'Compare grain',
    'Compare',
    () => {
      compare = !compare;
      press(proof, compare);
      proof.textContent = compare ? 'Full image' : 'Compare';
      print.refresh();
    },
    'ai-command',
  );
  press(proof, false);
  print.name.replaceWith(proof);
  host.prepend(proof.parentElement);
  return { destroy: dispose };
}
