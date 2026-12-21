import { mark, key } from '../specimen.js';
import { studio, select, icons, hint, head, panel, state } from '../studio.js';
import { captionField } from '../preview-field.js';
import { action as primary } from '../studio-action.js';
import { heading } from '../workshop.js';

export const id = 'support-page',
  name = 'Support page',
  about = 'Draft a reply';
export const use =
  'Check the customer’s last order. Use or edit a suggested response. The preview sends nothing.';
export const keys = [['Tab', 'Move to Reply.'], ['Typing', 'Edit the suggested response or type your own.'], ['Space or Enter', 'Use the suggestion or save your reply.']];
const modes = ['Paper', 'Parcel', 'Size'];
export const settings = (t) => [select(t, 'mode', 'Ticket', 'paper', modes, 'Choose the starting ticket.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#support-page');
mount(demo, [], demo.dataset);
demo.addEventListener('supportpagechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'supportpagechange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const data = [
    ['Mae', 'Bought a proof', 'Which paper?', 'Natural cotton, 310 gsm.'],
    ['Lou', 'Order 201 shipped', 'Is it on the way?', 'Yes, it left on Tuesday.'],
    ['Jae', 'Framed edition', 'How wide is it?', 'The frame is 32 cm wide.'],
  ][index];
  const field = captionField('Reply'),
    notice = state('Local draft');
  onClose(() => field.api.destroy());
  const suggest = key('Use suggestion', [mark(icons.plus), 'Use suggestion'], () => {
    field.input.value = data[3];
    field.input.dispatchEvent(new Event('input'));
    field.input.focus();
  });
  const action = primary(onClose, ['Save reply', 'Saved'], () => {
    const value = field.input.value.trim();
    if (!value) {
      notice.textContent = 'Add a reply';
      return;
    }
    notice.textContent = 'Saved locally for ' + data[0];
    action.say('Saved');
    emit({ ticket: modes[index], value });
  });
  field.input.oninput = () => {
    notice.textContent = 'Local draft';
    action.say('Save reply');
  };
  host.replaceChildren(
    heading(data[0], modes[index]),
    panel(hint(data[1]), head(data[2])),
    suggest,
    field.root,
    action,
    notice,
  );
  return { destroy: dispose };
}
