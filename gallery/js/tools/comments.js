import { captionField, previewField } from '../preview-field.js';
import { action as primary } from '../studio-action.js';
import { h } from '../../pieces/core.js';
import { key, press } from '../specimen.js';
import { studio, photo, select, pile, reveal } from '../studio.js';

export const id = 'comments',
  name = 'Comments',
  about = 'Mark a print';
export const use =
  'Select a pin on the proof. Write a reply for that spot, then switch between the two threads. Replies stay in this example.';
export const keys = [['Tab', 'Move to Write a reply.'], ['Typing', 'Choose a pin, then type a reply.'], ['Space or Enter', 'Activate Reply to add the comment.']];
export const settings = (t) => [
  select(t, 'mode', 'Thread', 'light', ['Light', 'Edge', 'Color'], 'Choose the starting thread.'),
];
export const variants = [
  ['Light', { mode: 'light' }],
  ['Edge', { mode: 'edge' }],
  ['Color', { mode: 'color' }],
];
export const connect = `const demo = document.querySelector('#comments');
mount(demo, pictures, demo.dataset);
demo.addEventListener('commentschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'commentschange');
  let index = Math.max(0, ['light', 'edge', 'color'].indexOf(options.mode));
  const notes = [['Kai · Keep this highlight.'], ['Jo · Crop a little closer?'], ['Ari · Love that blue.']];
  const field = captionField('Write a reply');
  onClose(() => field.api.destroy());
  const drafts = ['', '', ''];
  const pins = notes.map((_, i) =>
    key(
      'Pin ' + (i + 1),
      String(i + 1),
      () => {
        drafts[index] = field.input.value;
        index = i;
        field.input.value = drafts[i];
        render();
      },
      'pin-key',
    ),
  );
  const thread = pile(),
    reply = primary(onClose, ['Reply'], send);
  function send() {
    const text = field.input.value.trim();
    if (!text) return;
    notes[index].push('You · ' + text);
    field.input.value = '';
    drafts[index] = '';
    render();
    field.input.focus();
    emit({ pin: index + 1, reply: text });
  }
  function render() {
    pins.forEach((b, i) => press(b, i === index));
    thread.replaceChildren(...notes[index].map((t) => h('span', {}, t)));
    reveal(thread);
    reply.button.disabled = !field.input.value.trim();
  }
  field.input.oninput = () => (reply.button.disabled = !field.input.value.trim());
  field.input.onkeydown = (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      send();
    }
  };
  host.replaceChildren(
    h('div', { class: 'st-cut proof-area' }, photo(pictures[0]), pins),
    thread,
    field.root,
    reply,
  );
  render();
  return { destroy: dispose };
}
