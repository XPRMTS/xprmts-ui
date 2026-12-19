import { h } from '../../pieces/core.js';
import { key, press } from '../specimen.js';
import { studio, pile, photo, select, code, state } from '../studio.js';

export const id = 'blind-comparison',
  name = 'Blind comparison',
  about = 'Pick a line';
export const use =
  'Choose the stronger caption before seeing the draft numbers. Each round uses sample captions. Compare again to switch sides.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'mode', 'Prompt', 'light', ['Light', 'Time', 'Rain'], 'Choose the starting prompt.'),
];
export const variants = [
  ['Light', { mode: 'light' }],
  ['Time', { mode: 'time' }],
  ['Rain', { mode: 'rain' }],
];
export const connect = `const demo = document.querySelector('#blind-comparison');
mount(demo, pictures, demo.dataset);
demo.addEventListener('blindcomparisonchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, pop, dispose } = studio(host, id, 'blindcomparisonchange');
  const pairs = [
    ['Blue light spills over the last train.', 'The platform after midnight.'],
    ['The summer we stayed up.', 'Three minutes before morning.'],
    ['A city drawn in puddles.', 'Rain softened the skyline.'],
  ];
  const pair = pairs[Math.max(0, ['light', 'time', 'rain'].indexOf(options.mode))],
    authors = ['Draft 1', 'Draft 2'];
  let vote = -1,
    reverse = false;
  const optionsList = pair.map((_, i) =>
    key(
      null,
      [code(''), h('span')],
      () => {
        vote = i;
        show();
        pop(optionsList[i], 0.97);
        emit({ choice: i, caption: pair[+reverse ^ i] });
      },
      'st-wide',
    ),
  );
  const note = state(''),
    again = key('Compare again', 'Compare again', () => {
      vote = -1;
      reverse = !reverse;
      show();
    });
  function show() {
    optionsList.forEach((b, i) => {
      const j = +reverse ^ i;
      b.firstChild.textContent = vote < 0 ? ['A', 'B'][i] : authors[j];
      b.lastChild.textContent = pair[j];
      press(b, vote === i);
      b.disabled = vote >= 0;
    });
    note.textContent = vote < 0 ? 'Choose the stronger caption' : 'You picked ' + authors[+reverse ^ vote];
    again.hidden = vote < 0;
  }
  host.replaceChildren(
    h(
      'div',
      { class: 'sample-art st-cut' },
      photo(pictures[Math.max(0, ['light', 'time', 'rain'].indexOf(options.mode))]),
    ),
    note,
    pile(optionsList),
    again,
  );
  show();
  return { destroy: dispose };
}
