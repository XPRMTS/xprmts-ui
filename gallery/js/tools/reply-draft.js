import { h } from '../../pieces/core.js';
import { key, mark } from '../specimen.js';
import { studio, select, state, row, icons, reveal } from '../studio.js';
import { captionField } from '../preview-field.js';
import { action as primary } from '../studio-action.js';
import { heading } from '../workshop.js';

export const id = 'reply-draft',
  name = 'Reply draft',
  about = 'Revise a draft';
export const use = 'Edit a suggested reply before sending it in the local conversation.';
export const keys = [['Tab', 'Move to Draft reply.'], ['Typing', 'Edit the proposed response.'], ['Space or Enter', 'Restore the draft or send the reply.']];
const modes = ['Thanks', 'Visit', 'Pickup'];
export const settings = (t) => [select(t, 'mode', 'Reply', 'thanks', modes, 'Choose the starting reply.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#reply-draft');
mount(demo, [], demo.dataset);
demo.addEventListener('replydraftchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'replydraftchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const field = captionField('Draft reply'),
    note = state('Review before sending');
  onClose(() => field.api.destroy());
  field.input.value =
    options.draft ?? ['Thanks for the proof.', 'Can I visit Friday?', 'Pickup at noon works.'][index];
  field.input.dispatchEvent(new Event('input'));
  const incoming =
    options.message ??
    ['I sent two proofs. Did they arrive?', 'When would you like to visit?', 'Can you pick it up at noon?'][
      index
    ];
  const original = field.input.value;
  const undo = key(
    'Restore draft',
    mark(icons.undo),
    () => {
      field.input.value = original;
      field.input.dispatchEvent(new Event('input'));
      field.input.focus();
    },
    'ai-command',
  );
  undo.disabled = true;
  field.input.addEventListener('input', () => {
    undo.disabled = field.input.value === original;
    note.textContent = undo.disabled ? 'Review before sending' : 'Edited draft';
  });
  const bubble = h('div', { class: 'agent-prompt', hidden: true });
  let done = false;
  const go = primary(onClose, ['Send reply', 'Edit'], () => {
    if (!field.input.value.trim()) {
      note.textContent = 'Write a reply';
      return;
    }
    done = !done;
    field.root.hidden = undo.hidden = done;
    bubble.hidden = !done;
    bubble.textContent = field.input.value;
    if (done) reveal(bubble);
    else field.input.focus();
    go.say(done ? 'Edit' : 'Send reply');
    note.textContent = done ? 'Sent in demo' : 'Review before sending';
    emit({ text: field.input.value, sent: done });
  });
  host.replaceChildren(
    heading('Reply to Mina', 'Demo'),
    h('div', { class: 'reply-incoming' }, incoming),
    field.root,
    bubble,
    row(note, undo),
    go,
  );
  return { destroy: dispose };
}
