import { key } from '../specimen.js';
import { studio, select, hint, state, reveal } from '../studio.js';
import { captionField } from '../preview-field.js';
import { action as primary } from '../studio-action.js';
import { label, tabbed } from '../workshop.js';

export const id = 'dangerous-settings',
  name = 'Dangerous settings',
  about = 'Confirm deletion';
export const use =
  'Try an incorrect project name before typing the selected one. This example only changes its local state.';
export const keys = [['Keyboard', 'Press Enter to submit the field.']];
const modes = ['Flux', 'Limen', 'Proof'];
export const settings = (t) => [select(t, 'mode', 'Project', 'flux', modes, 'Choose the starting project.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#dangerous-settings');
mount(demo, [], demo.dataset);
demo.addEventListener('dangeroussettingschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'dangeroussettingschange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );

  const field = captionField('Project name'),
    input = field.input;
  onClose(() => field.api.destroy());
  const title = label('Delete a sample project'),
    reply = state(''),
    tabs = tabbed('Project', modes, index, (i) => {
      index = i;
      reply.textContent = '';
    });
  const action = primary(onClose, ['Delete project'], submit);
  function submit() {
    const text = input.value.trim(),
      mode = modes[index];
    if (!text) {
      reply.textContent = 'Enter project name';
      input.focus();
      return;
    }
    if (text !== mode) {
      reply.textContent = 'Type ' + mode + ' to confirm';
      return;
    }
    reply.textContent = mode + ' deleted in demo';
    input.value = '';
    input.dispatchEvent(new Event('input'));
    reveal(reply);
    emit({ text, mode });
  }
  input.onkeydown = (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      submit();
    }
  };

  host.replaceChildren(title, tabs, hint('Type the selected name to confirm.'), field.root, action, reply);
  return { destroy: dispose };
}
