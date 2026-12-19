import { press } from '../specimen.js';
import { studio, select, photo, row, head, state, reveal } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { div, badge, tabbed } from '../workshop.js';

export const id = 'profile-page',
  name = 'Profile page',
  about = 'Browse an artist profile';
export const use =
  'Browse a portfolio by collection. Follow switches the local sample between its two states.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Prints', 'Studies', 'Shows'];
export const settings = (t) => [select(t, 'mode', 'Work', 'prints', modes, 'Choose the starting work.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#profile-page');
mount(demo, pictures, demo.dataset);
demo.addEventListener('profilepagechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, number, dispose, onClose } = studio(host, id, 'profilepagechange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const wall = div('works'),
    total = head(''),
    caption = state('');
  let liked = false;
  const save = primary(onClose, ['Follow', 'Following'], () => {
    liked = !liked;
    save.say(liked ? 'Following' : 'Follow');
    press(save.button, liked);
    emit({ following: liked });
  });
  function show(i, send) {
    const current = modes[i];
    number(total, [32, 84, 12][i]);
    caption.textContent = current + ' by TETRA';
    wall.replaceChildren(...[0, 1, 2].map((j) => photo(pictures[(j + i) % 4])));
    if (send) reveal(wall);
    if (send) emit({ selection: current, index: i });
  }
  const tabs = tabbed('Work', modes, index, (i) => show(i, true));
  host.replaceChildren(row(head('TETRA'), badge('Artist')), wall, tabs, row(caption, total), save);
  show(index, false);
  return { destroy: dispose };
}
