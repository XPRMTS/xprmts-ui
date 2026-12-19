import { key, press } from '../specimen.js';
import { h } from '../../pieces/core.js';
import { studio, select } from '../studio.js';
import { cursor, pigments as modes } from '../workshop.js';

export const id = 'wet-ink',
  name = 'Wet ink',
  about = 'Drag a smear';
export const use =
  'Drag across wet letters to stretch the strokes. Blot the ink to compare the dry imprint. Use the arrows to move. Home returns to center.';
export const keys = [['Keyboard', 'Arrow keys to move. Home to center.']];
export const settings = (t) => [select(t, 'mode', 'Ink', 'theme', modes, 'Choose the starting ink.')];
export const variants = modes.slice(1).map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#wet-ink');
mount(demo, [], demo.dataset);
demo.addEventListener('wetinkchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'wetinkchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const strip = h('canvas', { width: 760, height: 456 });
  const source = strip.getContext('2d');
  source.scale(2, 2);
  source.font = '900 112px sans-serif';
  source.textAlign = 'center';
  const ridges = Array.from(
    { length: 380 },
    (_, j) => 0.65 + 0.25 * Math.sin(j / 3) + 0.12 * Math.sin(j * 31),
  );
  const falloff = Array.from({ length: 80 }, (_, d) => Math.exp((-d * d) / 900));
  let dry = false,
    color;
  const rig = cursor(host, index, modes, onClose, emit, 'Wet ink', (ctx, x, y, i, ink) => {
    if (color !== ink) {
      color = ink;
      source.fillStyle = '#0e0e16';
      source.fillRect(0, 0, 380, 228);
      source.fillStyle = ink;
      source.fillText('INK', 190, 154);
    }
    ctx.drawImage(strip, 0, 0, 380, 228);
    if (dry || y === 75) return;
    // Outside the smear the displacement falls below a tenth of a pixel.
    for (let j = Math.max(0, x - 79); j < Math.min(380, x + 80); j++) {
      const pull = falloff[Math.abs(j - x)] * (y - 75) * ridges[j];
      if (Math.abs(pull) < 0.1) continue;
      ctx.drawImage(strip, j * 2, 0, 2, 456, j, pull * 0.35, 1, 228 + pull * 0.7);
    }
  });
  const absorb = key(
    null,
    'Blot ink',
    () => {
      dry = !dry;
      press(absorb, dry);
      absorb.textContent = dry ? 'Wet again' : 'Blot ink';
      rig.refresh();
    },
    'ai-command',
  );
  press(absorb, false);
  rig.tab.after(absorb);
  return { destroy: dispose };
}
