import { h } from '../../pieces/core.js';
import { key } from '../specimen.js';
import { studio, select, row, state, reveal } from '../studio.js';
import { captionField } from '../preview-field.js';
import { action as primary } from '../studio-action.js';
import { label, tabbed } from '../workshop.js';

export const id = 'two-step-sign-in-setup',
  name = 'Two-step sign-in setup',
  about = 'Try verification';
export const use = 'Enter the displayed demo code. This local example does not enroll your device.';
export const keys = [['Keyboard', 'Press Enter to submit the field.']];
const modes = ['App', 'Email', 'SMS'];
export const settings = (t) => [select(t, 'mode', 'Method', 'app', modes, 'Choose the starting method.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#two-step-sign-in-setup');
mount(demo, [], demo.dataset);
demo.addEventListener('twostepsigninsetupchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'twostepsigninsetupchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );

  const field = captionField('Sample code'),
    input = field.input;
  onClose(() => field.api.destroy());
  const digits = Array.from({ length: 6 }, () => h('span'));
  const codeStrip = h('div', { class: 'sample-digits', 'aria-label': 'Demo code · 246810' }, digits);
  const instruction = state('');
  function reset() {
    input.value = '';
    digits.forEach((el, i) => {
      el.textContent = '246810'[i];
      el.removeAttribute('data-match');
    });
    instruction.textContent = ['From the authenticator', 'From your inbox', 'From a text message'][index];
    reply.textContent = '';
    action.button.disabled = false;
  }
  const title = label('Two-step setup'),
    reply = state(''),
    tabs = tabbed('Method', modes, index, (i) => {
      index = i;
      reset();
    });
  const action = primary(onClose, ['Verify'], submit);
  const copy = key(
    'Use code from demo',
    'Use code',
    () => {
      input.value = '246810';
      input.dispatchEvent(new Event('input'));
      input.focus();
    },
    'ai-command',
  );
  input.oninput = () => {
    input.value = input.value.replace(/[^0-9]/g, '').slice(0, 6);
    digits.forEach((el, i) => el.toggleAttribute('data-match', input.value[i] === el.textContent));
    reply.textContent = '';
    action.button.disabled = false;
  };
  function submit() {
    if (action.button.disabled) return;
    const text = input.value.trim(),
      mode = modes[index];
    if (!text) {
      reply.textContent = 'Enter sample code';
      input.focus();
      return;
    }
    reply.textContent = text === '246810' ? 'Verified · ' + mode : 'Try the sample code again';
    action.button.disabled = text === '246810';
    reveal(reply);
    emit({ text, mode });
  }
  input.onkeydown = (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      submit();
    }
  };
  input.inputMode = 'numeric';
  input.maxLength = 6;
  host.replaceChildren(title, tabs, row(instruction, copy), codeStrip, field.root, action, reply);
  reset();
  return { destroy: dispose };
}
