import { key, press } from '../specimen.js';
import { studio, select, photo, state } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { div } from '../workshop.js';

export const id = 'vanishing-point',
  name = 'Vanishing point',
  about = 'Clear a stack';
export const use = 'Select the prints to remove. They converge on one point. Undo restores the stack.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Two', 'One', 'Three'];
export const settings = (t) => [select(t, 'mode', 'Selected', 'two', modes, 'Choose the starting selected.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#vanishing-point');
mount(demo, pictures, demo.dataset);
demo.addEventListener('vanishingpointchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'vanishingpointchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const group = div('items'),
    selected = [2, 1, 3][index],
    note = state('');
  let gone = false;
  const cards = pictures.slice(0, 3).map((p, i) => {
    const b = key(
      'Print ' + (i + 1),
      photo(p),
      () => {
        press(b, b.getAttribute('aria-pressed') !== 'true');
        update();
      },
      'st-cut',
    );
    press(b, i < selected);
    return b;
  });
  const go = primary(onClose, ['Clear selected', 'Undo'], () => {
    gone = !gone;
    group.classList.toggle('gone', gone);
    cards.forEach((b) => (b.disabled = gone));
    update();
    emit({ cleared: gone });
  });
  function update() {
    const n = cards.filter((b) => b.getAttribute('aria-pressed') === 'true').length;
    note.textContent = n + (gone ? ' removed' : ' selected');
    go.say(gone ? 'Undo' : 'Clear selected');
    go.button.disabled = !n;
  }
  group.append(...cards);
  host.replaceChildren(note, group, go);
  update();
  return { destroy: dispose };
}
