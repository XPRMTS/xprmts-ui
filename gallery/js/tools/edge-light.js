import { key, press } from '../specimen.js';
import { studio, select, plate, aim, head } from '../studio.js';
import { div, tabbed, pigments as modes } from '../workshop.js';

export const id = 'edge-light',
  name = 'Edge light',
  about = 'Trace the edge';
export const use = 'Aim the light and lock its position to compare tints.';
export const keys = [['Keyboard', 'Arrow keys to move. Home to center.']];
export const settings = (t) => [select(t, 'mode', 'Tint', 'theme', modes, 'Choose the starting tint.')];
export const variants = modes.slice(1).map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#edge-light');
mount(demo, [], demo.dataset);
demo.addEventListener('edgelightchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'edgelightchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const board = plate('Edge light'),
    frame = div('edge', board.el, head('After hours')),
    group = tabbed('Tint', modes, index, (i) => {
      index = i;
      move();
    });
  const move = aim(board, 'Light position', onClose, (x, y, send) => {
    frame.style.setProperty('--light', x / 3.8 + '% ' + y / 2.28 + '%');
    frame.style.setProperty('--tint', ['var(--xpui-accent)', '#aa91ff', '#ff936d', '#80ebce'][index]);
    if (send) emit({ x, y, color: modes[index] });
  });
  let locked = false;
  const freeze = key(
    'Lock light',
    'Lock light',
    () => {
      locked = !locked;
      press(freeze, locked);
      freeze.textContent = locked ? 'Move light' : 'Lock light';
      board.el.inert = locked;
    },
    'ai-command',
  );
  press(freeze, false);
  host.replaceChildren(frame, group, freeze);
  move(54, 24, false);
  return { destroy: dispose };
}
