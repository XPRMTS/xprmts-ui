import { studio, select, photo, hint, code, head, panel } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { div } from '../workshop.js';

export const id = 'picture-that-tips-open',
  name = 'Picture that tips open',
  about = 'Tip a cover';
export const use = 'Tip the cover open to read a description of the work.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Flux', 'Limen', 'Passage'];
export const settings = (t) => [select(t, 'mode', 'Work', 'flux', modes, 'Choose the starting work.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#picture-that-tips-open');
mount(demo, pictures, demo.dataset);
demo.addEventListener('picturethattipsopenchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'picturethattipsopenchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  let open = false;
  const pic = pictures[[0, 1, 3][index]];
  const stage = div('ws-stage', panel(code(pic.title), head(pic.name), hint(pic.alt)), photo(pic));
  const action = primary(onClose, ['Tip open', 'Close print'], () => {
    open = !open;
    stage.classList.toggle('changed', open);
    action.say(open ? 'Close print' : 'Tip open');
    emit({ open, style: modes[index] });
  });
  host.replaceChildren(stage, action);
  return { destroy: dispose };
}
