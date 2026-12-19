import { studio, select, head } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { div } from '../workshop.js';

export const id = 'crumpled-paper',
  name = 'Crumpled paper',
  about = 'Scrap a note';
export const use = 'Scrunch up a sample sheet and unfold it again.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Draft', 'List', 'Memo'];
export const settings = (t) => [select(t, 'mode', 'Sheet', 'draft', modes, 'Choose the starting sheet.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#crumpled-paper');
mount(demo, [], demo.dataset);
demo.addEventListener('crumpledpaperchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'crumpledpaperchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  let open = false;

  const stage = div('ws-stage', div('sheet', head(modes[index]), 'Test two weights of paper before Friday.'));
  const action = primary(onClose, ['Crumple', 'Unfold'], () => {
    open = !open;
    stage.classList.toggle('changed', open);
    action.say(open ? 'Unfold' : 'Crumple');
    emit({ open, style: modes[index] });
  });
  host.replaceChildren(stage, action);
  return { destroy: dispose };
}
