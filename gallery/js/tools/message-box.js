import { composer } from '../agent-compose.js';
import { h } from '../../pieces/core.js';
import { key } from '../specimen.js';
import { studio, select, state, row, reveal } from '../studio.js';
import { tabbed } from '../workshop.js';

export const id = 'message-box',
  name = 'Message box',
  about = 'Compose a prompt';
export const use =
  'Choose what the assistant should do. Edit a suggested prompt or write your own. Use one nonempty attachment up to 5 MB. Inspect its type and size before passing the preview to your application. The sample never uploads files.';
export const keys = [
  ['Enter', 'Submit a prompt.'],
  ['Shift + Enter', 'Start another line.'],
];
const modes = ['Ask', 'Draft', 'Review'];
const starts = [
  'Which gallery tests failed?',
  'Write a release note for the gallery fix.',
  'Check this change for accessibility issues.',
];
export const settings = (t) => [select(t, 'mode', 'Task', 'ask', modes, 'Choose the initial task.')];
export const variants = modes.map((text, i) => [text, { mode: text.toLowerCase(), text: starts[i] }]);
export const connect = `document.querySelector('#message-box').addEventListener('messageboxchange', e => {
  sendPrompt(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'messageboxchange');
  let index = Math.max(
    0,
    modes.findIndex((mode) => mode.toLowerCase() === options.mode),
  );
  const editor = composer({
    onClose,
    label: 'Prompt',
    rows: 2,
    sendLabel: 'Send prompt',
    submit,
    options,
    onFileChange: update,
  });
  const field = editor.input;
  field.maxLength = 2000;
  const count = h('span', { class: 'st-sub' });
  const issue = state(''),
    manifest = h('div', { class: 'prompt-manifest' });
  const meta = h('span', { class: 'agent-meta' });
  const result = state('');
  const prompt = h('div', { class: 'agent-prompt' });
  const edit = key('Edit prompt', 'Edit', () => {
    index = last.index;
    tabs.querySelectorAll('button')[index].click();
    editor.restore(last);
    preview.hidden = true;
    update();
    field.focus();
  });
  let last;
  const preview = h('div', { class: 'st-gridline', hidden: true }, row(result, edit), prompt, meta, manifest);
  const example = h('button', {
    type: 'button',
    class: 'sample-key prompt-example',
    'aria-description': 'Use this suggestion',
    onclick: () => {
      field.value = starts[index];
      update();
      field.focus();
    },
  });
  const tabs = tabbed('Task', modes, index, (i) => {
    index = i;
    update();
  });
  function update() {
    field.placeholder = ['Ask a question…', 'What should I write?', 'Paste text to review…'][index];
    count.textContent = field.value.length + ' / 2000';
    editor.sync();
    const file = editor.read().files[0];
    issue.textContent =
      file?.size === 0
        ? 'Empty file. Replace or remove it.'
        : file?.size > 5 * 1024 * 1024
          ? 'Over 5 MB. Replace or remove the file.'
          : '';
    issue.hidden = !issue.textContent;
    if (!issue.hidden) editor.send.disabled = true;
    example.textContent = starts[index];
    example.hidden = !!field.value;
    edit.disabled = !!field.value || !!editor.read().files.length;
  }
  function submit() {
    const draft = editor.read();
    if (!issue.hidden || (!draft.text && !draft.files.length)) return;
    const attachments = draft.files.map(({ name, size, type }) => ({ name, size, type }));
    manifest.replaceChildren(
      ...attachments.map((f) =>
        h('span', {}, (f.type || 'Unknown type') + ' · ' + f.size.toLocaleString('en-US') + ' bytes'),
      ),
    );
    manifest.hidden = !attachments.length;
    last = { index, ...draft };
    prompt.textContent = draft.text;
    meta.textContent = [...editor.labels, ...draft.files.map((f) => f.name)].join(' · ');
    result.textContent = modes[index] + ' · Request preview';
    editor.clear();
    preview.hidden = false;
    update();
    reveal(preview);
    emit({ ...draft, mode: modes[index], attachments });
    field.focus();
  }
  field.oninput = update;
  host.replaceChildren(preview, tabs, editor.file, editor.files, issue, editor.box, row(count), example);
  update();
  return { destroy: dispose };
}
