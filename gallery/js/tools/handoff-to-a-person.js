import { h } from '../../pieces/core.js';
import { key, press } from '../specimen.js';
import { studio, select, row, hint, state, reveal } from '../studio.js';
import { action } from '../studio-action.js';
import { label, tabbed } from '../workshop.js';

export const id = 'handoff-to-a-person',
  name = 'Handoff to a person',
  about = 'Transfer a chat';
export const use =
  'Pick a support team and preview what it will receive. Exclude the earlier conversation before handing off. This demo contacts nobody.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Prints', 'Orders', 'Site'];
export const settings = (t) => [select(t, 'mode', 'Team', 'prints', modes, 'Choose the starting team.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#handoff-to-a-person');
mount(demo, [], demo.dataset);
demo.addEventListener('handofftoapersonchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'handofftoapersonchange');
  let index = Math.max(
      0,
      modes.findIndex((m) => m.toLowerCase() === options.mode),
    ),
    sent = false,
    include = true;
  const message = options.message ?? 'Can I collect order 82 on Friday?';
  const history = options.history ?? 'The assistant found the order but could not change the pickup date.';
  const note = state('');
  const context = hint(history);
  const toggle = key(
    'Include chat history',
    ['Include chat history', h('i', { class: 'ws-toggle' })],
    () => {
      include = !include;
      paint();
    },
    'transfer-switch',
  );
  const teams = tabbed('Team', modes, index, (i) => {
    index = i;
    paint();
  });
  const send = action(onClose, ['Hand off', 'Reset'], () => {
    sent = !sent;
    paint();
    emit({ choice: sent ? modes[index] : null, message, history: sent && include ? history : null });
  });
  function paint() {
    send.say(sent ? 'Reset' : 'Hand off');
    press(toggle, include);
    toggle.disabled = sent;
    teams.hidden = sent;
    context.hidden = !include;
    note.textContent = sent
      ? modes[index] + ' team notified in demo'
      : include
        ? 'Message and history'
        : 'Message only';
    reveal(note);
  }
  host.replaceChildren(
    row(label('Support handoff'), hint('Demo')),
    h('div', { class: 'agent-prompt' }, message),
    teams,
    toggle,
    context,
    note,
    send,
  );
  paint();
  return { destroy: dispose };
}
