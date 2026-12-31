import { key } from '../specimen.js';
import { row, rail, studio, select, noise } from '../studio.js';
import { label, cursor, pigments as modes } from '../workshop.js';

export const id = 'dust-in-a-beam',
  name = 'Dust in a beam',
  about = 'Move the light';
export const use =
  'Sweep a shaft of light across floating specks. Adjust the beam width and pause the dust. Use the arrows to move. Home returns to center.';
export const keys = [['Keyboard', 'Arrow keys to move. Home to center.']];
export const settings = (t) => [select(t, 'mode', 'Light', 'theme', modes, 'Choose the starting light.')];
export const variants = modes.slice(1).map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#dust-in-a-beam');
mount(demo, [], demo.dataset);
demo.addEventListener('dustinabeamchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'dustinabeamchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );

  let width = 112;
  const rig = cursor(
    host,
    index,
    modes,
    onClose,
    emit,
    'Dust',
    (ctx, x, y, i, ink, time) => {
      const tone = ink;
      const random = noise(208);
      ctx.fillStyle = tone;
      ctx.globalAlpha = 0.11;
      ctx.beginPath();
      ctx.moveTo(x - 14, -1);
      ctx.lineTo(x + 14, -1);
      ctx.lineTo(x + width, 228);
      ctx.lineTo(x - width, 228);
      ctx.fill();
      for (let j = 0; j < 500; j++) {
        const u = random() * 380 + 5 * Math.sin(j + time),
          v = (random() * 228 + time * 9) % 228,
          f = Math.max(0, 1 - Math.abs(u - x) / ((v * (width - 14)) / 228 + 14)),
          p = Math.max(0.1, 1 - Math.abs(y - v) / 240);
        ctx.globalAlpha = 0.07 + 0.87 * f * p;
        ctx.fillStyle = j % 3 ? tone : '#ffffff';
        ctx.beginPath();
        ctx.arc(u, v, random() * (1.1 + f * 1.7) + 0.25, 0, 7);
        ctx.fill();
      }
    },
    { animated: true },
  );
  const aperture = rail(
    'Beam width',
    112,
    170,
    (v) => {
      width = v;
      rig.refresh();
    },
    24,
  );
  const still = key(
    'Pause dust',
    'Pause',
    () => {
      const paused = still.textContent === 'Pause';
      still.textContent = paused ? 'Resume' : 'Pause';
      still.setAttribute('aria-label', still.textContent + ' dust');
      rig.play(!paused);
    },
    'ai-command',
  );
  host.replaceChildren(rig.el, row(label('Beam width'), still), aperture, rig.controls, rig.tab);
  return { destroy: dispose };
}
