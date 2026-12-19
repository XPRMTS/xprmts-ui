import { h } from '../../pieces/core.js';
import { key, mark, press } from '../specimen.js';
import { studio, select, code, head, panel, state, reveal } from '../studio.js';

export const id = 'helpful-or-not',
  name = 'Helpful or not',
  about = 'Rate an answer';
export const use =
  'Say whether a print care tip helped. Choose No to see a more specific answer. Tap the same choice again to undo.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'mode', 'Vote', 'unrated', ['Unrated', 'Yes', 'No'], 'Choose the starting vote.'),
];
export const variants = [
  ['Unrated', { mode: 'unrated' }],
  ['Yes', { mode: 'yes' }],
  ['No', { mode: 'no' }],
];
export const connect = `const demo = document.querySelector('#helpful-or-not');
mount(demo, [], demo.dataset);
demo.addEventListener('helpfulornotchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, pop, dispose } = studio(host, id, 'helpfulornotchange');
  let selected = Math.max(0, ['unrated', 'yes', 'no'].indexOf(options.mode)) - 1;
  const answer = h('div'),
    message = state('');
  const path = 'M8 10l4-8q4 0 2 7h6q2 0 1 3l-2 7q-.4 2-3 2H8ZM3 10h5v11H3Z';
  const buttons = ['Yes', 'No'].map((text, i) =>
    key(
      text,
      [mark(path), text],
      () => {
        selected = selected === i ? -1 : i;
        show();
        pop(buttons[i].firstChild);
        emit({ helpful: selected === -1 ? null : !selected });
      },
      'st-on',
    ),
  );
  function show() {
    answer.textContent =
      selected === 1
        ? 'Use a soft, dry brush. Start at the top and sweep down without pressing.'
        : 'Dust the print gently with a soft brush.';
    message.textContent = ['Was this helpful?', 'Thanks for the feedback', 'Try this instead'][selected + 1];
    buttons.forEach((b, i) => press(b, i === selected));
    reveal(answer);
  }
  host.replaceChildren(
    panel(code('Print care'), head('How do I remove dust?'), answer),
    message,
    h('div', { class: 'st-grid' }, buttons),
  );
  show();
  return { destroy: dispose };
}
