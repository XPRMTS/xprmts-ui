import { studio, select, code, head, state, reveal } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { tabbed } from '../workshop.js';

export const id = 'question-card',
  name = 'Question card',
  about = 'Answer a question';
export const use = 'Choose the paper finish and confirm the answer.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Matte', 'Gloss', 'Silk'];
export const settings = (t) => [select(t, 'mode', 'Choice', 'matte', modes, 'Choose the starting choice.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#question-card');
mount(demo, [], demo.dataset);
demo.addEventListener('questioncardchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'questioncardchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const choices = options.choices ?? modes;
  index = Math.min(index, choices.length - 1);
  const results = choices.map((choice) => choice + ' selected'),
    note = state(''),
    prompt = head(options.question ?? 'Which finish should I use?'),
    tokens = tabbed('Choice', choices, index, (i) => {
      index = i;
      note.textContent = '';
      action.say('Confirm');
    });
  const action = primary(onClose, ['Confirm', 'Reset'], () => {
    const active = !note.textContent;
    note.textContent = active ? results[index] : '';
    action.say(active ? 'Reset' : 'Confirm');
    if (active) reveal(note);
    emit({ choice: active ? choices[index] : null });
  });
  host.replaceChildren(code(options.label ?? 'Paper · 01'), prompt, tokens, action, note);
  return { destroy: dispose };
}
