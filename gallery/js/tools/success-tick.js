import { action as primary } from '../studio-action.js';
import { h } from '../../pieces/core.js';
import { studio, select } from '../studio.js';

export const id = 'success-tick',
  name = 'Success tick',
  about = 'Sign a proof';
export const use =
  'Approve a sample print proof to draw the check. Undo clears the mark so you can review it again.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'proof', 'Proof', 'ink', ['Ink', 'Paper', 'Trim'], 'Choose a proof to approve.'),
  t.B('done', 'Approved', false, 'Start with a signed proof.'),
];
export const variants = [
  ['Ink', { proof: 'ink' }],
  ['Paper signed', { done: true, proof: 'paper' }],
  ['Final trim', { proof: 'trim', done: true }],
];
export const connect = `const demo = document.querySelector('#success-tick');
mount(demo, [], demo.dataset);
demo.addEventListener('approvalchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, pop, dispose, onClose } = studio(host, id, 'approvalchange');
  const proof = options.proof ?? 'ink';
  let approved = String(options.done) === 'true';
  const seal = h('div', {
    class: 'seal',
    'aria-hidden': true,
    html: '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" pathLength="60"/><path pathLength="1" d="M27 51Q36 58 43 69Q53 49 75 30"/></svg>',
  });
  const state = h('strong', { role: 'status' }),
    label = h('span', { class: 'st-sub' }, proof[0].toUpperCase() + proof.slice(1) + ' proof');
  const button = primary(onClose, ['Approve', 'Undo approval'], () => {
    approved = !approved;
    update();
    pop(seal);
    emit({ approved, proof });
  });
  host.replaceChildren(h('div', { class: 'proof st-surface' }, seal, h('div', {}, label, state)), button);
  function update() {
    seal.classList.toggle('signed', approved);
    state.textContent = approved ? 'Approved' : 'In review';
    button.say(approved ? 'Undo approval' : 'Approve');
  }
  update();
  return { destroy: dispose };
}
