import { key } from '../specimen.js';
import { studio, select, hint, state, reveal } from '../studio.js';
import { previewField } from '../preview-field.js';
import { action as primary } from '../studio-action.js';
import { label, tabbed } from '../workshop.js';

export const id = 'email-sign-in-link',
  name = 'Email sign-in link',
  about = 'Preview sign-in';
export const use = 'Try the email validation and local confirmation. This sample sends no email.';
export const keys = [['Keyboard', 'Press Enter to submit the field.']];
const modes = ['Desktop', 'Phone', 'Tablet'];
export const settings = (t) => [select(t, 'mode', 'Device', 'desktop', modes, 'Choose the starting device.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#email-sign-in-link');
mount(demo, [], demo.dataset);
demo.addEventListener('emailsigninlinkchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'emailsigninlinkchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );

  const field = previewField({ label: 'Email address', placeholder: 'you@example.com' }),
    input = field.input;
  onClose(() => field.api.destroy());
  const title = label('Email sign-in'),
    reply = state(''),
    tabs = tabbed('Device', modes, index, (i) => {
      index = i;
      reply.textContent = '';
    });
  const action = primary(onClose, ['Send link'], submit);
  function submit() {
    const text = input.value.trim(),
      mode = modes[index];
    if (!text) {
      reply.textContent = 'Enter email address';
      input.focus();
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) {
      reply.textContent = 'Check the email address';
      return;
    }
    reply.textContent = 'Demo link ready for ' + mode;
    reveal(reply);
    emit({ text, mode });
  }
  input.onkeydown = (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      submit();
    }
  };
  input.inputMode = 'email';
  input.autocapitalize = 'none';
  input.autocomplete = 'off';
  host.replaceChildren(title, tabs, field.root, action, reply, hint('Preview only. No email is sent.'));
  return { destroy: dispose };
}
