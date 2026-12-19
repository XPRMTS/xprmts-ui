import { still, T } from '../../pieces/core.js';
import { studio, select, row, code, head, state } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { div } from '../workshop.js';

export const id = 'slide-game',
  name = 'Slide game',
  about = 'Match three reels';
export const use = 'Spin for two or three matching symbols. The game has no stakes or prizes.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Marks', 'Type', 'Numbers'];
export const settings = (t) => [select(t, 'mode', 'Set', 'marks', modes, 'Choose the starting set.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#slide-game');
mount(demo, [], demo.dataset);
demo.addEventListener('slidegamechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'slidegamechange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const marks = [
      ['◆', '●', '✳', '✦'],
      ['A', 'B', 'C', 'D'],
      ['7', '3', '1', '9'],
    ][index],
    slots = marks.slice(0, 3).map((text) => head(text)),
    note = state('Match two or three');
  const action = primary(onClose, ['Spin', 'Spin again'], () => {
    const result = slots.map((s, i) => {
      const icon = marks[Math.floor(Math.random() * marks.length)];
      s.textContent = icon;
      if (!still.matches) {
        s.getAnimations().forEach((a) => a.cancel());
        s.animate([{ translate: '0 -100%' }, { translate: '0 8%' }, { translate: '0 0' }], {
          duration: T(330 + i * 130),
          easing: 'ease-out',
        });
      }
      return icon;
    });
    note.textContent = ['', 'Triple', 'Pair', 'Try again'][new Set(result).size];
    action.say('Spin again');
    emit({ result, matches: [0, 3, 2, 0][new Set(result).size] });
  });
  host.replaceChildren(
    row(code('Reels · ' + modes[index]), note),
    div(
      'reels',
      slots.map((s) => div('window', s)),
    ),
    action,
  );
  return { destroy: dispose };
}
