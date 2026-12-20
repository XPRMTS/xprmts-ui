import { accepts, hidden_text as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { h } from '../../pieces/core.js';
import { key } from '../specimen.js';
import { studio, select } from '../studio.js';

export const id = 'hidden-text',
  name = 'Hidden text',
  about = 'Reveal a clue';
export const use =
  'Tap the speckled line to read the answer. This hides a spoiler visually. Never use it to protect a password.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'clue', 'Riddle', 'night', ['Night', 'Sea', 'Time'], 'Choose the question and answer.'),
  t.B('open', 'Solved', false, 'Show the answer at the start.'),
];
export const variants = [
  ['At sea', { clue: 'sea' }],
  ['Solved', { open: true }],
  ['Time', { clue: 'time', open: true }],
];
export const connect = `const demo = document.querySelector('#hidden-text');
mount(demo, [], demo.dataset);
demo.addEventListener('spoilerchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Give a question and short answer. This only hides the answer visually.',
    );

  const { emit, dispose } = studio(host, id, 'spoilerchange');
  const clue = input ? 'custom' : (options.clue ?? 'night');
  const [question, answer] = input
    ? [input.question, input.answer]
    : {
        night: ['What follows you until the lights go out?', 'Your shadow'],
        sea: ['What breaks without falling?', 'A wave'],
        time: ['What only moves forward?', 'Time'],
      }[clue];
  let revealed = String(options.open) === 'true';
  const dust = h('span', { class: 'dust', 'aria-hidden': true }),
    text = h('strong', {}, answer);
  const line = key(
    'Show answer',
    [text, dust],
    () => {
      revealed = !revealed;
      paint();
      emit({ revealed, clue });
    },
    'veil',
  );
  const hint = h('span', { class: 'st-sub' });
  function paint() {
    line.setAttribute('aria-expanded', revealed);
    text.setAttribute('aria-hidden', !revealed);
    hint.textContent = revealed ? 'Hide answer' : 'Show answer';
    line.setAttribute('aria-label', hint.textContent + (revealed ? ' · ' + answer : ''));
  }
  host.replaceChildren(h('strong', {}, question), line, hint);
  paint();
  return { destroy: dispose };
}
