import { promptField } from '../preview-field.js';
import { h } from '../../pieces/core.js';
import { studio, select, row, state, reveal } from '../studio.js';
import { action } from '../studio-action.js';
import { tabbed } from '../workshop.js';

export const id = 'agent-builder',
  name = 'Agent builder',
  about = 'Set instructions and tools';
export const use =
  'Start with a role, edit its instructions and choose which tools it may use. Review the configuration before passing it to your app. The preview grants no access.';
export const keys = [['Space', 'Toggle a tool or create the configuration.']];
const modes = ['Editor', 'Guide', 'Curator'];
const prompts = [
  'Review the draft for clarity. Flag unclear phrases and suggest edits.',
  'Answer visitors using only published catalog entries. Cite each entry.',
  'Choose three prints for the brief and explain each choice.',
];
const tools = ['Search catalog', 'Read drafts'];
export const settings = (t) => [select(t, 'mode', 'Role', 'editor', modes, 'Choose an assistant preset.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `document.querySelector('#agent-builder').addEventListener('agentbuilderchange', e => {
  reviewAgentConfiguration(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, onClose, dispose } = studio(host, id, 'agentbuilderchange');
  let index = Math.max(
      0,
      modes.findIndex((m) => m.toLowerCase() === options.mode),
    ),
    review = false;
  const editor = promptField('Instructions', 4);
  const field = editor.input;
  onClose(() => editor.api.destroy());
  const picks = tools.map((tool) => h('input', { type: 'checkbox', value: tool }));
  const message = state('');
  const output = h('pre', { hidden: true });
  const session = options.session;
  const drafts = session?.drafts ?? new Map();
  if (session) {
    index = session.role ?? index;
    onClose(() => {
      drafts.set(index, { prompt: field.value, enabled: picks.map((b) => b.checked) });
      Object.assign(session, { role: index, drafts });
    });
  }
  const roles = tabbed('Role', modes, index, (i) => {
    drafts.set(index, { prompt: field.value, enabled: picks.map((b) => b.checked) });
    index = i;
    reset();
  });
  const form = h(
    'div',
    { class: 'st-gridline' },
    roles,
    h('div', { class: 'agent-compose' }, editor.root),
    tools.map((tool, i) => h('label', {}, picks[i], tool)),
  );
  const go = action(onClose, ['Create agent', 'Edit'], () => {
    if (review) {
      show(false);
      field.focus();
      return;
    }
    if (!field.value.trim()) {
      message.textContent = 'Add instructions first.';
      field.focus();
      return;
    }
    const config = {
      role: modes[index],
      instructions: field.value.trim(),
      tools: picks.filter((b) => b.checked).map((b) => b.value),
    };
    output.textContent = JSON.stringify(config, null, 2);
    show(true);
    emit(config);
  });
  function show(next) {
    review = next;
    form.hidden = next;
    output.hidden = !next;
    go.say(next ? 'Edit' : 'Create agent');
    message.textContent = next ? 'Configuration ready' : '';
    reveal(next ? output : form);
  }
  function reset() {
    const draft = drafts.get(index);
    field.value = draft?.prompt ?? prompts[index];
    field.dispatchEvent(new Event('input', { bubbles: true }));
    picks.forEach((b, i) => {
      b.checked = draft?.enabled[i] ?? (i === 0 ? index !== 0 : index === 0);
    });
    message.textContent = '';
  }
  reset();
  host.replaceChildren(row(h('strong', {}, 'Instructions'), message), form, output, go);
  return { destroy: dispose };
}
