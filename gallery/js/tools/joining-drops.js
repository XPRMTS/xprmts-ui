import { key } from '../specimen.js';
import { row } from '../studio.js';
import { label } from '../workshop.js';
import { h, clamp } from '../../pieces/core.js';
import { studio, select } from '../studio.js';
import { cursor, pigments as modes } from '../workshop.js';

export const id = 'joining-drops',
  name = 'Joining drops',
  about = 'Pull drops together';
export const use =
  'Drag one drop between the two fixed pools to merge their edges. Add drops and draw them together. Use the arrows to move. Home returns to center.';
export const keys = [['Keyboard', 'Arrow keys to move. Home to center.']];
export const settings = (t) => [
  select(t, 'mode', 'Material', 'theme', modes, 'Choose the starting material.'),
];
export const variants = modes.slice(1).map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#joining-drops');
mount(demo, [], demo.dataset);
demo.addEventListener('joiningdropschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'joiningdropschange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const canvas = h('canvas', { width: 380, height: 228 }),
    buffer = canvas.getContext('2d');
  const pixels = buffer.createImageData(380, 228);
  let previous,
    rgb,
    drops = 2;
  const rig = cursor(
    host,
    index,
    modes,
    onClose,
    (point) => emit({ ...point, count: drops + 1 }),
    'Fuse',
    (ctx, x, y, i, ink) => {
      if (ink !== previous) {
        buffer.fillStyle = previous = ink;
        buffer.fillRect(0, 0, 1, 1);
        rgb = buffer.getImageData(0, 0, 1, 1).data;
      }
      for (let p = 0; p < 380 * 228; p++) {
        const u = p % 380,
          v = (p / 380) | 0;
        const sum =
          1760 / (1 + (u - 97) ** 2 + (v - 65) ** 2) +
          (drops > 1 ? 1320 / (1 + (u - 286) ** 2 + (v - 80) ** 2) : 0) +
          (drops > 2 ? 870 / (1 + (u - 93) ** 2 + (v - 176) ** 2) : 0) +
          (drops > 3 ? 1020 / (1 + (u - 282) ** 2 + (v - 168) ** 2) : 0) +
          1400 / (1 + (u - x) ** 2 + (v - y) ** 2);
        const k = clamp((sum - 1) * 13, 0, 1),
          glint = 74 * Math.exp(-((sum - 1.12) ** 2) * 40) + 35 * Math.sin(v * 0.035);
        for (let j = 0; j < 3; j++) pixels.data[4 * p + j] = 14 + (rgb[j] + glint - 14) * k;
        pixels.data[4 * p + 3] = 255;
      }
      buffer.putImageData(pixels, 0, 0);
      ctx.drawImage(canvas, 0, 0, 380, 228);
    },
  );
  const fewer = key('Remove drop', '−', () => resize(-1), 'sample-arrow');
  const more = key('Add drop', '+', () => resize(1), 'sample-arrow');
  const amount = label('');
  function resize(by) {
    drops += by;
    amount.textContent = drops + 1 + ' drops';
    fewer.disabled = drops === 1;
    more.disabled = drops === 4;
    if (by) rig.move();
    else rig.refresh();
  }
  rig.el.after(row(fewer, amount, more));
  resize(0);
  return { destroy: dispose };
}
