import { copy } from '../../pieces/core.js';
import { mark, key, press } from '../specimen.js';
import { studio, select, icons, panel, state } from '../studio.js';
import { grid, label, heading } from '../workshop.js';

export const id = 'message-actions',
  name = 'Message actions',
  about = 'Act on a reply';
export const use = 'Copy the text, save a local favorite, or select a message to reply to.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Proof', 'Quote', 'Visit'];
export const settings = (t) => [select(t, 'mode', 'Message', 'proof', modes, 'Choose the starting message.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#message-actions');
mount(demo, [], demo.dataset);
demo.addEventListener('messageactionschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'messageactionschange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const text = options.text ?? ['The proof is ready.', 'The run costs $80.', 'Open Friday at noon.'][index],
    status = state('Choose an action'),
    reply = panel(label(text)),
    items = ['Copy', 'Save', 'Reply'];
  let saved = false;
  const controls = grid(
    ...items.map((name, i) =>
      key(
        name,
        [mark(['M8 8H20V20H8ZM4 16V4H16', icons.save, icons.arrow][i]), name],
        async (e) => {
          if (i === 1) {
            saved = !saved;
            press(e.currentTarget, saved);
          }
          if (!i) status.textContent = (await copy(text)) ? 'Copied' : 'Select the text to copy';
          else status.textContent = i === 1 ? (saved ? 'Saved' : 'Removed') : 'Replying to ' + modes[index];
          emit({ action: name, saved, text });
        },
        'st-on',
      ),
    ),
  );
  host.replaceChildren(heading('Reply', modes[index]), reply, controls, status);
  return { destroy: dispose };
}
