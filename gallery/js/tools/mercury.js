import { key, press } from '../specimen.js';
import { row } from '../studio.js';
import { label } from '../workshop.js';
import { clamp } from '../../pieces/core.js';
import { studio, select } from '../studio.js';
import { cursor } from '../workshop.js';

export const id = 'mercury',
  name = 'Mercury',
  about = 'Pool silver';
export const use =
  'Collect the satellite beads under the pointer. Move away to let them separate. Repel reverses the attraction. Use the arrows to move. Home returns to center.';
export const keys = [['Keyboard', 'Arrow keys to move. Home to center.']];
const modes = ['Three', 'Five', 'Seven'];
export const settings = (t) => [select(t, 'mode', 'Beads', 'three', modes, 'Choose the starting beads.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#mercury');
mount(demo, [], demo.dataset);
demo.addEventListener('mercurychange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'mercurychange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );

  let repel = false;
  const rig = cursor(
    host,
    index,
    modes,
    onClose,
    emit,
    'Mercury',
    (ctx, x, y, i, ink, time) => {
      const n = 3 + 2 * i;
      for (let j = 0; j < n; j++) {
        const a = (j * Math.PI * 2) / n + time * 0.3,
          r = 78 + Math.sin(3 * a) * 12,
          u = 190 + r * Math.cos(a),
          v = 114 + r * Math.sin(a),
          w = (repel ? -1 : 1) * clamp(1 - Math.hypot(u - x, v - y) / 155, 0, 1);
        sphere(u + (x - u) * w, v + (y - v) * w, 14 + 10 * (j % 2) + w * 3);
      }
      sphere(x, y, 42);
      function sphere(x, y, r) {
        const g = ctx.createRadialGradient(x - r * 0.33, y - r * 0.44, 0, x, y, r);
        ['#fff', '#c0c8df', '#74778e', '#191825', '#5f6977', '#e0e6f8'].forEach((v, j) =>
          g.addColorStop([0, 0.13, 0.42, 0.51, 0.84, 1][j], v),
        );
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, 7);
        ctx.fill();
      }
    },
    { animated: true },
  );
  const polarity = key(
    'Repel beads',
    'Repel',
    () => {
      repel = !repel;
      press(polarity, repel);
      rig.refresh();
    },
    'ai-command',
  );
  press(polarity, false);
  host.replaceChildren(row(label('Beads'), polarity), rig.el, rig.tab, rig.controls);
  return { destroy: dispose };
}
