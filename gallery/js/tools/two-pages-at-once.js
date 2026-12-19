import { studio, select, head } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { div, printFrame } from '../workshop.js';

export const id = 'two-pages-at-once',
  name = 'Two pages at once',
  about = 'Turn a spread';
export const use = 'Shift the reading space to the next page while keeping the previous one visible.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['One', 'Two', 'Three'];
export const settings = (t) => [select(t, 'mode', 'Spread', 'one', modes, 'Choose the starting spread.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#two-pages-at-once');
mount(demo, pictures, demo.dataset);
demo.addEventListener('twopagesatoncechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'twopagesatoncechange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  let open = false;

  const stage = div(
    'ws-stage',
    ...pictures.slice(index, index + 2).map((p, i) => printFrame(p, head('0' + (i + index + 1)))),
  );
  const action = primary(onClose, ['Next page', 'Previous'], () => {
    open = !open;
    stage.classList.toggle('changed', open);
    action.say(open ? 'Previous' : 'Next page');
    emit({ open, style: modes[index] });
  });
  host.replaceChildren(stage, action);
  return { destroy: dispose };
}
