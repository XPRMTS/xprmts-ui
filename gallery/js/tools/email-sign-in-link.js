import { h } from '../../pieces/core.js';
import { choices, key } from '../specimen.js';
import { accessSession } from '../board-session.js';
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
  const session = accessSession(host, onClose);
  if (session) {
    studioPass(host, session, field, emit, onClose);
    return { destroy: dispose };
  }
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

function studioPass(host, {data, watch, update}, {root, input}, emit, onClose) {
  host.classList.add('pass-desk');
  const paths = Array.from({length:42}, (_,i) =>
    `<ellipse cx="80" cy="80" rx="76" ry="38" transform="rotate(${i*180/42} 80 80)"/>`).join('');
  const seal = h('span', {class:'pass-seal','aria-hidden':true,
    html:`<svg viewBox="0 0 160 160" fill="none" stroke="currentColor" stroke-width=".65">${paths}</svg>`});
  const serial = h('span');
  const type = h('strong');
  const pass = h('div',{class:'pass-stock'}, serial, type, seal);
  const note = state('');
  let role = 1;
  const roles = choices('New member access', ['Can edit','Can view'], i => {
    role = i;
    paint();
  });
  input.type = 'email';
  input.maxLength = 80;
  input.autocomplete = 'off';
  input.placeholder = 'guest@example.com';
  const sample = key('Use sample email', 'Use sample', () => {
    input.value = 'guest' + (data.members.length + 1) + '@example.com';
    input.dispatchEvent(new Event('input'));
    input.focus();
    input.select();
  }, 'pass-example');
  root.querySelector('.xpui-form-field__top').append(sample);
  const action = primary(onClose,['Create pass','Cancel pass'],submit);
  function submit() {
    if (data.pending) {
      data.pending = null;
      update();
      input.focus();
      return;
    }
    const name = input.value.trim();
    const duplicate = data.members.some(m => m.name.toLowerCase() === name.toLowerCase());
    if (duplicate || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(name)) {
      note.textContent = duplicate ? 'Already listed. Change their access in Studio members.' : 'Enter a valid email address.';
      input.focus();
      return;
    }
    data.pending = {name, role, team:'Guest'};
    note.textContent = '';
    update();
    emit({text:name,mode:'Studio pass'});
  }
  input.oninput = () => { note.textContent = ''; };
  input.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) {e.preventDefault(); submit();} };
  function paint() {
    const pending = Boolean(data.pending);
    if (input.disabled && !pending && data.members.some(m => m.name === input.value.trim())) {
      input.value = '';
      input.dispatchEvent(new Event('input'));
    }
    input.disabled = sample.disabled = pending;
    roles.row.querySelectorAll('button').forEach(b => b.disabled = pending);
    roles.show(role);
    action.say(pending ? 'Cancel pass' : 'Create pass');
    serial.textContent = 'STUDIO / ' + String(data.members.length + 1).padStart(3,'0');
    type.textContent = role ? 'Viewer pass' : 'Editor pass';
    pass.dataset.role = role;
    pass.toggleAttribute('data-pending', pending);
  }
  host.replaceChildren(pass,root,roles.row,action,note);
  watch(paint);
}
