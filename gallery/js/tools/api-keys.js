import { copy } from '../../pieces/core.js';
import { key } from '../specimen.js';
import { studio, select, state } from '../studio.js';
import { captionField } from '../preview-field.js';
import { action as primary } from '../studio-action.js';
import { heading } from '../workshop.js';

export const id = 'api-keys',
  name = 'API keys',
  about = 'Create a test key';
export const use = 'Create, copy or revoke an inert sample key. It does not grant access.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Read', 'Write', 'All'];
export const settings = (t) => [select(t, 'mode', 'Scope', 'read', modes, 'Choose the starting scope.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#api-keys');
mount(demo, [], demo.dataset);
demo.addEventListener('apikeyschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'apikeyschange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const field = captionField('Sample key'),
    note = state('Local sample only');
  onClose(() => field.api.destroy());
  field.input.readOnly = true;
  field.root.hidden = true;
  const copyKey = key('Copy sample', 'Copy sample', async () => {
    const ok = await copy(field.input.value);
    if (!ok) field.input.select();
    note.textContent = ok ? 'Copied' : 'Select and copy';
  });
  copyKey.hidden = true;
  const action = primary(onClose, ['Create sample', 'Revoke'], () => {
    const creating = field.root.hidden;
    field.root.hidden = copyKey.hidden = !creating;
    field.input.value = creating
      ? 'demo_' +
        modes[index].toLowerCase() +
        '_' +
        Array.from(crypto.getRandomValues(new Uint8Array(6)), (v) => v.toString(16).padStart(2, '0')).join('')
      : '';
    note.textContent = creating ? 'Demo key ready' : 'Revoked';
    action.say(creating ? 'Revoke' : 'Create sample');
    emit({ scope: modes[index], active: creating });
  });
  host.replaceChildren(heading('Test key', modes[index]), field.root, copyKey, action, note);
  return { destroy: dispose };
}
