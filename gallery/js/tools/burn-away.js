import { studio, select, hint, code, head, state } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { div } from '../workshop.js';

export const id = 'burn-away',
  name = 'Burn away',
  about = 'Burn a draft';
export const use = 'Remove a sample draft with a moving, uneven edge. Restore brings it back.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Note', 'Flyer', 'Proof'];
export const settings = (t) => [select(t, 'mode', 'Draft', 'note', modes, 'Choose the starting draft.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#burn-away');
mount(demo, [], demo.dataset);
demo.addEventListener('burnawaychange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'burnawaychange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  let open = false;

  const stage = div(
    'ws-stage',
    state('Draft removed'),
    div(
      'paper',
      code(modes[index]),
      head(['Studio visit', 'Open Friday', 'Edition 04'][index]),
      hint('Local sample'),
    ),
  );
  const action = primary(onClose, ['Burn draft', 'Restore'], () => {
    open = !open;
    stage.classList.toggle('changed', open);
    action.say(open ? 'Restore' : 'Burn draft');
    emit({ open, style: modes[index] });
  });
  host.replaceChildren(stage, action);
  return { destroy: dispose };
}
