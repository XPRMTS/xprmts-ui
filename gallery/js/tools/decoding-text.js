import { accepts, decoding_text as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { action as primary } from '../studio-action.js';
import { h, run, still } from '../../pieces/core.js';
import { studio, select } from '../studio.js';

export const id = 'decoding-text',
  name = 'Decoding text',
  about = 'Decode it';
export const use =
  'Press Decode to resolve the headline from left to right. Replay reads the same word without moving the type around.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'word', 'Word', 'limen', ['Limen', 'Flux', 'Passage'], 'Choose a series title.'),
  t.B('clear', 'Decoded', false, 'Show the resolved title.'),
];
export const variants = [
  ['Four letters', { word: 'flux' }],
  ['Seven letters', { word: 'passage' }],
  ['Complete', { clear: true }],
];
export const connect = `const demo = document.querySelector('#decoding-text');
mount(demo, [], demo.dataset);
demo.addEventListener('decoded', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(host, 'Check the input. Enter a word with up to seven English letters.');

  const { emit, dispose, onClose } = studio(host, id, 'decoded');
  const word = (input?.word ?? options.word ?? 'limen').toUpperCase(),
    alphabet = '0123456789#%&/+=*?';
  const letters = [...word].map(() => h('span'));
  let solved = String(input ? true : options.clear) === 'true',
    playing = false,
    dead = false;
  const output = h('div', { class: 'decode-line', 'aria-hidden': true }, letters);
  const status = h('span', { role: 'status', class: 'st-sub' });
  const action = primary(onClose, ['Decode', 'Decoding', 'Replay'], start);
  const meter = h(
    'div',
    { class: 'decode-meter' },
    letters.map(() => h('i')),
  );
  host.replaceChildren(
    h('div', { class: 'decode-panel st-surface' }, output, meter),
    h('div', { class: 'xpui-tool-row' }, status, action),
  );
  function paint(n, t) {
    letters.forEach((l, i) => {
      l.textContent = i < n ? word[i] : alphabet[(i * 7 + Math.floor(t * 18) + 4) % alphabet.length];
      l.toggleAttribute('data-clear', i < n);
      meter.children[i].toggleAttribute('data-clear', i < n);
    });
  }
  function settle() {
    paint(solved ? word.length : 0, 0);
    status.textContent = solved ? word + ' decoded' : 'Encoded title';
    action.say(solved ? 'Replay' : 'Decode');
  }
  function start() {
    if (playing) return;
    const finish = () => {
      playing = false;
      action.button.removeAttribute('aria-busy');
      solved = true;
      settle();
      emit({ word });
    };
    if (still.matches) {
      finish();
      return;
    }
    playing = true;
    action.say('Decoding');
    action.button.setAttribute('aria-busy', 'true');
    status.textContent = 'Decoding';
    let t = 0;
    run((dt) => {
      if (dead) return false;
      t += dt;
      if (t >= 1.25 || still.matches) {
        finish();
        return false;
      }
      paint(Math.floor((t * word.length) / 1.25), t);
      return true;
    });
  }
  onClose(() => (dead = true));
  settle();
  return { destroy: dispose };
}
