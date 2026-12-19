import { h } from '../../pieces/core.js';
import { key } from '../specimen.js';
import { studio, select, row, code, state, reveal } from '../studio.js';
import { captionField } from '../preview-field.js';
import { action } from '../studio-action.js';

export const id = 'ai-setup-steps',
  name = 'AI setup steps',
  about = 'Set up an agent';
export const use =
  'Name the assistant, choose its read-only sources and check the permissions. Finish emits the setup without granting access.';
export const keys = [
  ['Enter', 'Continue from the name field.'],
  ['Space', 'Toggle a source.'],
];
const modes = ['Name', 'Sources', 'Review'];
export const settings = (t) => [select(t, 'mode', 'Step', 'name', modes, 'Choose the first step.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `document.querySelector('#ai-setup-steps').addEventListener('aisetupstepschange', e=>{
  reviewSetup(e.detail.name, e.detail.sources);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'aisetupstepschange');
  let step = Math.max(
    0,
    modes.findIndex((m) => m.toLowerCase() === options.mode),
  );
  const editor = captionField('Assistant name');
  editor.input.value = 'Scout';
  onClose(() => editor.api.destroy());
  const title = h('strong'),
    position = code(''),
    message = state('');
  const sources = ['Catalog', 'Paper guide', 'Shipping FAQ'].map((name, i) =>
    h('input', { type: 'checkbox', value: name, checked: !i }),
  );
  const pages = [
    editor.root,
    h(
      'div',
      { class: 'st-gridline' },
      sources.map((el) => h('label', {}, el, el.value)),
    ),
    h('div', { class: 'st-surface st-gridline' }),
  ];
  const back = key('Back', 'Back', () => {
    step--;
    show();
  });
  const go = action(onClose, ['Choose sources', 'Review access', 'Finish', 'Edit'], () => {
    if (!editor.input.value.trim()) {
      message.textContent = 'Add a name first.';
      editor.input.focus();
      return;
    }
    if (step === 1 && !selected().length) {
      message.textContent = 'Choose a source.';
      return;
    }
    step = (step + 1) % 4;
    show();
    if (step === 3) emit({ name: editor.input.value.trim(), sources: selected(), access: 'read' });
  });
  const selected = () => sources.filter((el) => el.checked).map((el) => el.value);
  function show() {
    title.textContent = modes[step] || 'Setup ready';
    position.textContent = step === 3 ? 'Done' : '0' + (step + 1) + ' / 03';
    message.textContent = [
      'Choose a name for your assistant.',
      'Allow read-only access to these sources.',
      'Other files stay private.',
      'Sample configuration only.',
    ][step];
    pages.forEach((page, i) => (page.hidden = i !== Math.min(step, 2)));
    if (step >= 2)
      pages[2].replaceChildren(
        h('strong', {}, editor.input.value.trim()),
        ...selected().map((name) => row(name, code('Read only'))),
      );
    back.hidden = step === 0 || step === 3;
    go.say(['Choose sources', 'Review access', 'Finish', 'Edit'][step]);
    reveal(pages[Math.min(step, 2)]);
  }
  editor.input.onkeydown = (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      go.button.click();
    }
  };
  host.replaceChildren(
    row(title, position),
    message,
    ...pages,
    h('div', { class: 'setup-actions' }, back, go),
  );
  show();
  return { destroy: dispose };
}
