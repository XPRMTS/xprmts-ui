import { studio, select, photo, code, head } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { div } from '../workshop.js';

export const id = 'picture-that-flies-to-its-page',
  name = 'Picture that flies to its page',
  about = 'Follow a photo';
export const use = 'Open a print and follow its thumbnail as it fills the reading view.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['First', 'Second', 'Third'];
export const settings = (t) => [select(t, 'mode', 'Print', 'first', modes, 'Choose the starting print.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#picture-that-flies-to-its-page');
mount(demo, pictures, demo.dataset);
demo.addEventListener('picturethatfliestoitspagechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'picturethatfliestoitspagechange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  let open = false;

  const stage = div(
    'ws-stage',
    photo(pictures[index]),
    div('details', code(pictures[index].title), head(pictures[index].name)),
  );
  const action = primary(onClose, ['Open print', 'Back'], () => {
    open = !open;
    stage.classList.toggle('changed', open);
    action.say(open ? 'Back' : 'Open print');
    emit({ open, style: modes[index] });
  });
  host.replaceChildren(stage, action);
  return { destroy: dispose };
}
