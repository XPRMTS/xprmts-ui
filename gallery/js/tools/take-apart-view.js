import { studio, select, photo, head } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { div } from '../workshop.js';

export const id = 'take-apart-view',
  name = 'Take-apart view',
  about = 'Separate layers';
export const use = 'Pull the image, guide grid and headline apart to inspect the composition.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Print', 'Cover', 'Card'];
export const settings = (t) => [select(t, 'mode', 'Sheet', 'print', modes, 'Choose the starting sheet.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#take-apart-view');
mount(demo, pictures, demo.dataset);
demo.addEventListener('takeapartviewchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'takeapartviewchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  let open = false;

  const stage = div('ws-stage', photo(pictures[index]), div('mesh'), head(modes[index]));
  const action = primary(onClose, ['Separate', 'Reassemble'], () => {
    open = !open;
    stage.classList.toggle('changed', open);
    action.say(open ? 'Reassemble' : 'Separate');
    emit({ open, style: modes[index] });
  });
  host.replaceChildren(stage, action);
  return { destroy: dispose };
}
