import { accepts, falling_words as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { key } from '../specimen.js';
import { studio, select, row, state } from '../studio.js';
import { div } from '../workshop.js';

export const id = 'falling-words',
  name = 'Falling words',
  about = 'Drop the type';
export const use = 'Choose words to drop them into a new stack. Reset the phrase to try another order.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Studio', 'Weather', 'Space'];
export const settings = (t) => [select(t, 'mode', 'Phrase', 'studio', modes, 'Choose the starting phrase.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#falling-words');
mount(demo, [], demo.dataset);
demo.addEventListener('fallingwordschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(host, 'Check the input. Supply four short words in reading order.');

  const { emit, dispose } = studio(host, id, 'fallingwordschange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const words =
      input?.words ?? ['Cut paper by hand', 'Sun after cold rain', 'Out among the stars'][index].split(' '),
    tray = div('fall'),
    note = state('Tap a word');
  let next = 0;
  const buttons = words.map((w, i) =>
    key(w, w, () => {
      const b = buttons[i];
      if (b.dataset.down) return;
      b.dataset.down = '1';
      b.style.top = 168 - 48 * next++ + 'px';
      b.style.left = (i % 2 ? 48 : 8) + '%';
      note.textContent = next + ' dropped';
      emit({ word: w });
    }),
  );
  const reset = key('Reset', 'Reset', () => {
    next = 0;
    buttons.forEach((b) => {
      delete b.dataset.down;
      b.style.top = '6px';
      b.style.left = buttons.indexOf(b) * 24 + '%';
    });
    note.textContent = 'Tap a word';
  });
  tray.append(...buttons);
  host.replaceChildren(tray, row(note, reset));
  reset.click();
  return { destroy: dispose };
}
