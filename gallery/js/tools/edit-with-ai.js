import { action as primary } from '../studio-action.js';
import { h } from '../../pieces/core.js';
import { key } from '../specimen.js';
import { studio, select, row, pile, code, state, reveal } from '../studio.js';

export const id = 'edit-with-ai',
  name = 'Edit with AI',
  about = 'Review a rewrite';
export const use =
  'Compare a sample assistant rewrite with the draft. Accept the edit or keep the original, then reopen the comparison.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'mode', 'Edit', 'shorten', ['Shorten', 'Warm', 'Direct'], 'Choose the starting edit.'),
];
export const variants = [
  ['Shorten', { mode: 'shorten' }],
  ['Warm', { mode: 'warm' }],
  ['Direct', { mode: 'direct' }],
];
export const connect = `const demo = document.querySelector('#edit-with-ai');
mount(demo, [], demo.dataset);
demo.addEventListener('editwithaichange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'editwithaichange');
  const draft = 'We are pleased to announce that the new prints are now available for purchase.';
  const suggestion = [
    'The new prints are here.',
    'I just put the new prints up. Take a look.',
    'Shop the new prints.',
  ][Math.max(0, ['shorten', 'warm', 'direct'].indexOf(options.mode))];
  let choice = null;
  const status = state(''),
    before = h('div', { class: 'original' }, draft),
    after = h('div', { class: 'proposal' }, suggestion);
  const keep = key('Keep draft', 'Keep draft', () => decide(false, true));
  const accept = primary(onClose, ['Accept', 'Reopen'], () => decide(choice === null ? true : null, true));
  function decide(value, send) {
    choice = value;
    status.textContent = value === null ? 'Suggested edit' : value ? 'Accepted' : 'Original kept';
    before.hidden = value === true;
    after.hidden = value === false;
    keep.disabled = value !== null;
    accept.say(value === null ? 'Accept' : 'Reopen');
    if (send) {
      reveal(value ? after : before);
      emit({ accepted: value, text: value ? suggestion : draft });
    }
  }
  host.replaceChildren(
    row(code('Sample edit'), status),
    pile(before, after),
    h('div', { class: 'st-grid' }, keep, accept),
  );
  decide(null, false);
  return { destroy: dispose };
}
