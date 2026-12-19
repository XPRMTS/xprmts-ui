import { key, press } from '../specimen.js';
import { row, studio, select, noise } from '../studio.js';
import { cursor, pigments as modes } from '../workshop.js';

export const id = 'ink-in-water',
  name = 'Ink in water',
  about = 'Stir the ink';
export const use =
  'Move the pointer through translucent pigment. The current bends the contour lines. Change the bloom or reverse its current. Use the arrows to move. Home returns to center.';
export const keys = [['Keyboard', 'Arrow keys to move. Home to center.']];
export const settings = (t) => [select(t, 'mode', 'Pigment', 'theme', modes, 'Choose the starting pigment.')];
export const variants = modes.slice(1).map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#ink-in-water');
mount(demo, [], demo.dataset);
demo.addEventListener('inkinwaterchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'inkinwaterchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );

  let direction = 1,
    lobes = 4;
  const contours = Array.from({ length: 58 }, () => new Float32Array(322));
  function shape() {
    const rand = noise(151);
    contours.forEach((points, j) => {
      for (let n = 0; n <= 160; n++) {
        const a = (n * Math.PI) / 80;
        const r =
          37 + j * 0.97 + Math.cos(lobes * a + j * 0.03) * 17 + Math.sin(7 * a - j * 0.05) * 7 + rand() * 1.5;
        points[2 * n] = 190 + r * Math.cos(a);
        points[2 * n + 1] = 114 + 0.82 * r * Math.sin(a);
      }
    });
  }
  shape();
  const rig = cursor(
    host,
    index,
    modes,
    onClose,
    emit,
    'Bloom',
    (ctx, x, y, i, ink) => {
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = ctx.fillStyle = ink;
      for (let j = 0; j < contours.length; j++) {
        const points = contours[j];
        ctx.beginPath();
        for (let n = 0; n < points.length; n += 2) {
          const u = points[n],
            v = points[n + 1];
          const s = 1.2 * direction * Math.exp(-((u - x) ** 2 + (v - y) ** 2) / 7700);
          // Ease the outer contours toward the rim when a swirl would cut them off.
          const height = v - 114 + (u - x) * s;
          const excess = Math.abs(height) - 88;
          const dy = excess > 0 ? Math.sign(height) * (88 + (22 * excess) / (22 + excess)) : height;
          ctx.lineTo(u + (y - v) * s, 114 + dy);
        }
        ctx.closePath();
        ctx.globalAlpha = 0.17;
        ctx.stroke();
        // Sample the translucent wash once per four outlines, retaining its total opacity.
        if (j % 4 === 1) {
          ctx.globalAlpha = 0.008 * Math.min(4, contours.length - j + 1);
          ctx.fill();
        }
      }
    },
    { adaptive: true },
  );
  const reverse = key(
    'Reverse current',
    'Reverse',
    () => {
      direction *= -1;
      press(reverse, direction < 0);
      rig.refresh();
    },
    'ai-command',
  );
  const bloom = key(
    'New bloom',
    'New bloom',
    () => {
      lobes = (lobes % 8) + 3;
      shape();
      rig.refresh();
    },
    'ai-command',
  );
  host.replaceChildren(rig.tab, rig.el, row(reverse, bloom), rig.controls);
  return { destroy: dispose };
}
