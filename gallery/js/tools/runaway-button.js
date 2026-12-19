import { still } from '../../pieces/core.js';
import { studio, select, row, code, state } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { div } from '../workshop.js';

export const id = 'runaway-button',
  name = 'Runaway button',
  about = 'Play a chase game';
export const use =
  'This is a game. Chase the button until it runs out of moves. Click once more to catch it.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Two', 'Three', 'One'];
export const settings = (t) => [select(t, 'mode', 'Dodges', 'two', modes, 'Choose the starting dodges.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#runaway-button');
mount(demo, [], demo.dataset);
demo.addEventListener('runawaybuttonchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'runawaybuttonchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const field = div('arena'),
    note = state(''),
    count = code('');
  let left = [2, 3, 1][index],
    step = 0;
  const catchMe = primary(onClose, ['Catch me', 'Caught', 'Replay'], () => {
    if (left < 0) {
      left = [2, 3, 1][index];
      step = 0;
      move();
      return;
    }
    if (left > 0) {
      dodge();
      return;
    }
    left = -1;
    note.textContent = 'Caught';
    catchMe.say('Replay');
    emit({ caught: true });
  });
  function dodge() {
    if (left <= 0) return;
    left--;
    step++;
    move();
  }
  function move() {
    catchMe.say('Catch me');
    count.textContent = Math.max(0, left) + ' left';
    note.textContent = left ? 'Game · Follow the button' : 'Now tap';
    field.style.setProperty('--x', [0, 1, -1, 1][step]);
    field.style.setProperty('--y', [0, -1, 1, 1][step]);
    emit({ remaining: left });
  }
  catchMe.button.addEventListener('pointerenter', (e) => {
    if (e.pointerType === 'mouse' && !still.matches) dodge();
  });
  field.append(catchMe);
  host.replaceChildren(row(note, count), field);
  move();
  return { destroy: dispose };
}
