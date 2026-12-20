import { accepts, word_that_keeps_heat as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { T } from '../../pieces/core.js';
import { key } from '../specimen.js';
import { studio, select, state } from '../studio.js';
import { div } from '../workshop.js';

export const id = 'word-that-keeps-heat',
  name = 'Word that keeps heat',
  about = 'Leave a glow';
export const use = 'Tap several letters in succession and see their warmth fade independently.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Heat', 'Noon', 'Glow'];
export const settings = (t) => [select(t, 'mode', 'Word', 'heat', modes, 'Choose the starting word.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#word-that-keeps-heat');
mount(demo, [], demo.dataset);
demo.addEventListener('wordthatkeepsheatchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(host, 'Check the input. Enter a word with up to seven English letters.');

  const { emit, pop, dispose, onClose } = studio(host, id, 'wordthatkeepsheatchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const tray = div('type'),
    note = state('Press a letter'),
    timers = [];
  const buttons = (input?.word ?? modes[index])
    .toUpperCase()
    .split('')
    .map((ch, i) =>
      key('Letter ' + (i + 1), ch, () => {
        clearTimeout(timers[i]);
        const node = buttons[i];
        node.classList.add('hot');
        pop(node);
        timers[i] = setTimeout(() => node.classList.remove('hot'), T(850));
        note.textContent = 'Warmed ' + ch;
        emit({ letter: ch });
      }),
    );
  tray.append(...buttons);
  host.replaceChildren(tray, note);
  onClose(() => timers.forEach(clearTimeout));
  return { destroy: dispose };
}
