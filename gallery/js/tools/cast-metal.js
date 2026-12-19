import { key, press } from '../specimen.js';
import { studio, select } from '../studio.js';
import { cursor } from '../workshop.js';

export const id = 'cast-metal',
  name = 'Cast metal',
  about = 'Shift reflections';
export const use =
  'Drag the reflection across a metal XPRMTS mark. Switch between fine and heavy casts. Use the arrows to move. Home returns to center.';
export const keys = [['Keyboard', 'Arrow keys to move. Home to center.']];
const modes = ['Chrome', 'Gold', 'Ice'];
export const settings = (t) => [select(t, 'mode', 'Metal', 'chrome', modes, 'Choose the starting metal.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#cast-metal');
mount(demo, [], demo.dataset);
demo.addEventListener('castmetalchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'castmetalchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );

  let thin = false;
  const rig = cursor(host, index, modes, onClose, emit, 'Cast', (ctx, x, y, i, ink) => {
    const gradient = ctx.createLinearGradient(x - 366, y - 219, x - 30, y - 20);
    const palettes = [
      ['#384166', '#faffff', '#646981'],
      ['#793926', '#fff4ae', '#dd8049'],
      ['#214661', '#bffcff', '#4ea4dc'],
    ][i];
    [0, 0.22, 0.27, 0.43, 0.49, 0.52, 0.55, 0.81, 1].forEach((stop, j) =>
      gradient.addColorStop(stop, palettes[[0, 1, 2, 0, 1, 2, 0, 1, 0][j]]),
    );
    ctx.lineWidth = thin ? 8 : 22;
    ctx.lineJoin = 'round';
    for (let n = 0; n < 2; n++) {
      ctx.save();
      ctx.translate(190, 110 + (1 - n) * 5);
      ctx.strokeStyle = n ? gradient : '#363449';
      for (const a of [-0.79, 0.79]) {
        ctx.beginPath();
        ctx.ellipse(0, 0, 96, 32, a, 0, 7);
        ctx.stroke();
      }
      ctx.restore();
    }
  });
  const finish = key(
    'Fine casting',
    'Fine casting',
    () => {
      thin = !thin;
      press(finish, thin);
      rig.refresh();
    },
    'ai-command',
  );
  press(finish, false);
  rig.controls.firstChild.replaceWith(finish);
  return { destroy: dispose };
}
