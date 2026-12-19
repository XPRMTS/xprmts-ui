import { captionField } from '../preview-field.js';
import { studio, select } from '../studio.js';
import { cursor, pigments as modes } from '../workshop.js';

export const id = 'stirred-type',
  name = 'Stirred type',
  about = 'Swirl type';
export const use =
  'Move through a field of letters to stir them. Type your own letters above the field. Use the arrows to move. Home returns to center.';
export const keys = [['Keyboard', 'Arrow keys to move. Home to center.']];
export const settings = (t) => [select(t, 'mode', 'Ink', 'theme', modes, 'Choose the starting ink.')];
export const variants = modes.slice(1).map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#stirred-type');
mount(demo, [], demo.dataset);
demo.addEventListener('stirredtypechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'stirredtypechange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );

  const field = captionField('Letters to stir');
  field.input.maxLength = 12;
  field.input.value = 'STIR';
  onClose(() => field.api.destroy());
  const rig = cursor(host, index, modes, onClose, emit, 'Stir', (ctx, x, y, i, ink) => {
    const tone = ink;
    const letters = Array.from((field.input.value.trim() || 'STIR') + '  ');
    ctx.font = '600 14px monospace';
    ctx.fillStyle = tone;
    ctx.textAlign = 'center';
    for (let j = 0; j < 260; j++) {
      const a = (j % 26) * 15 + 4,
        b = Math.floor(j / 26) * 23 + 16,
        dist = Math.hypot(a - x, b - y),
        spin = 2.1 * Math.exp((-dist * dist) / 4700);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(spin);
      ctx.translate(a - x, b - y);
      ctx.globalAlpha = 0.4 + 0.6 * Math.exp(-dist / 75);
      ctx.fillText(letters[(j + Math.floor(j / 26)) % letters.length], 0, 0);
      ctx.restore();
    }
  });
  field.input.oninput = () => rig.refresh();
  host.prepend(field.root);
  return { destroy: dispose };
}
