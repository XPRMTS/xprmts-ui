import { studio, select, head } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { div, label, printFrame, heading } from '../workshop.js';

export const id = 'page-cut',
  name = 'Page cut',
  about = 'Cut to a new page';
export const use = 'Turn the page to reveal the gallery. Reverse the cut to go back.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Slash', 'Iris', 'Lift'];
export const settings = (t) => [select(t, 'mode', 'Cut', 'slash', modes, 'Choose the starting cut.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#page-cut');
mount(demo, pictures, demo.dataset);
demo.addEventListener('pagecutchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'pagecutchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const a = printFrame(pictures[0], label('01 / 02'), head('In the studio')),
    b = printFrame(pictures[2], label('02 / 02'), head('On the wall')),
    stage = div('st-cut ws-scene', a, b);
  stage.dataset.cut = modes[index];
  let next = false;
  b.setAttribute('aria-hidden', 'true');
  const action = primary(onClose, ['Next page', 'Previous page'], () => {
    next = !next;
    action.say(next ? 'Previous page' : 'Next page');
    stage.classList.toggle('next', next);
    a.setAttribute('aria-hidden', String(next));
    b.setAttribute('aria-hidden', String(!next));
    emit({ page: next ? 2 : 1 });
  });
  host.replaceChildren(heading('Studio notes', modes[index]), stage, action);
  return { destroy: dispose };
}
