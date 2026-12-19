import { Spring } from '../../pieces/core.js';
import { studio, select } from '../studio.js';
import { ticker } from '../workshop.js';

export const id = 'springs-and-finger-tracking',
  name = 'Springs and finger tracking',
  about = 'Tune a spring';
export const use = 'Choose a response in settings, then drag, tap or use the slider to feel the lag.';
export const keys = [['Keyboard', 'Use Enter to move or the arrow keys on the slider.']];
const modes = ['Soft', 'Glide', 'Snap'];
export const settings = (t) => [
  select(t, 'mode', 'Response', 'soft', modes, 'Choose the starting response.'),
];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#springs-and-finger-tracking');
mount(demo, [], demo.dataset);
demo.addEventListener('springsandfingertrackingchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'springsandfingertrackingchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const spring = new Spring(0.5, [7, 15, 28][index]);
  ticker(host, onClose, emit, index, modes, spring, 'Spring');
  return { destroy: dispose };
}
