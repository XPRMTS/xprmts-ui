import { studio, select } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { div, printFrame, tabbed } from '../workshop.js';

export const id = 'small-showpiece',
  name = 'Small showpiece',
  about = 'Stamp a proof';
export const use = 'Apply a proof mark to the corner of a print. Lift it to use the stamp again.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Edition', 'Proof', 'Sold'];
export const settings = (t) => [select(t, 'mode', 'Stamp', 'edition', modes, 'Choose the starting stamp.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#small-showpiece');
mount(demo, pictures, demo.dataset);
demo.addEventListener('smallshowpiecechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, pop, dispose, onClose } = studio(host, id, 'smallshowpiecechange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const card = printFrame(pictures[index]),
    seal = div('seal', modes[index]),
    action = primary(onClose, ['Stamp print', 'Lift stamp'], () => {
      placed = !placed;
      seal.classList.toggle('placed', placed);
      action.say(placed ? 'Lift stamp' : 'Stamp print');
      if (placed) pop(seal, 1.7);
      emit({ placed, mark: placed ? modes[index] : null });
    });
  let placed = false;
  card.append(seal);
  const stamps = tabbed('Proof mark', modes, index, (i) => {
    index = i;
    seal.textContent = modes[i];
    if (placed) pop(seal);
    emit({ placed, mark: placed ? modes[i] : null });
  });
  host.replaceChildren(card, stamps, action);
  return { destroy: dispose };
}
