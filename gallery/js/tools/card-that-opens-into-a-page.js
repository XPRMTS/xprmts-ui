import { studio, select, hint, head } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { div, printFrame } from '../workshop.js';

export const id = 'card-that-opens-into-a-page',
  name = 'Card that opens into a page',
  about = 'Open a story';
export const use = 'Expand a cover into a reading view without losing the image.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Tide', 'Light', 'Ink'];
export const settings = (t) => [select(t, 'mode', 'Story', 'tide', modes, 'Choose the starting story.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#card-that-opens-into-a-page');
mount(demo, pictures, demo.dataset);
demo.addEventListener('cardthatopensintoapagechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'cardthatopensintoapagechange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  let open = false;

  const stage = div(
    'ws-stage',
    printFrame(pictures[index], head(pictures[index].name)),
    div(
      'fold',
      div(
        'type',
        hint(
          [
            'I kept the white streak where the wave broke.',
            'The doorway came first. The figure came much later.',
            'The red crosses the blue in a single pass.',
          ][index],
        ),
      ),
    ),
  );
  const action = primary(onClose, ['Read story', 'Close story'], () => {
    open = !open;
    stage.classList.toggle('changed', open);
    action.say(open ? 'Close story' : 'Read story');
    emit({ open, style: modes[index] });
  });
  host.replaceChildren(stage, action);
  return { destroy: dispose };
}
