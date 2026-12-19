import { code, rail, row } from '../studio.js';
import { label } from '../workshop.js';
import { studio, select } from '../studio.js';
import { cursor, pigments as modes } from '../workshop.js';

export const id = 'bending-cloth',
  name = 'Bending cloth',
  about = 'Dent the fabric';
export const use =
  'Move over the mesh to push a depression through its threads. Tighten the weave to reduce its sag. Use the arrows to move. Home returns to center.';
export const keys = [['Keyboard', 'Arrow keys to move. Home to center.']];
export const settings = (t) => [select(t, 'mode', 'Weave', 'theme', modes, 'Choose the starting weave.')];
export const variants = modes.slice(1).map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#bending-cloth');
mount(demo, [], demo.dataset);
demo.addEventListener('bendingclothchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'bendingclothchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );

  let tension = 48;
  const rig = cursor(host, index, modes, onClose, emit, 'Weave', (ctx, x, y, i, ink) => {
    const tone = ink;
    ctx.strokeStyle = tone;
    ctx.lineWidth = 0.9;
    for (let k = 0; k < 2; k++)
      for (let j = -20; j <= 44; j++) {
        ctx.beginPath();
        for (let l = -80; l < 470; l += 4) {
          const a = k ? j * 10 : l,
            b = k ? l : j * 10,
            r = (a - x) ** 2 + (b - y) ** 2,
            p = Math.exp(-r / (6500 - tension * 50)) * (1.25 - tension / 100);
          ctx.lineTo(a + (x - a) * p * 0.38, b + (y - b) * p * 0.26 + 37 * p + Math.sin(a / 42 + b / 29) * 3);
        }
        ctx.stroke();
      }
  });
  const amount = code('48%');
  const stretch = rail('Tension', 48, 100, (v) => {
    tension = v;
    amount.textContent = v + '%';
    rig.refresh();
  });
  host.replaceChildren(rig.el, row(label('Tension'), amount), stretch, rig.tab, rig.controls);
  return { destroy: dispose };
}
