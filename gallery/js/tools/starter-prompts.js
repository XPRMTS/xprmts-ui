import { h } from '../../pieces/core.js';
import { key, mark, press } from '../specimen.js';
import { navigate } from '../agent-ui.js';
import { studio, select, row, code, icons } from '../studio.js';
import { captionField, promptField } from '../preview-field.js';
import { action } from '../studio-action.js';

export const id = 'starter-prompts',
  name = 'Starter prompts',
  about = 'Start a chat';
export const use =
  'Choose a starter, edit the question and use it as your prompt. Add {{topic}} to create a required field. Each starter keeps its own edits. Select Use prompt to pass the text to your app.';
export const keys = [
  ['Arrow keys', 'Change the selection.'],
  ['Space or Enter', 'Choose the focused item.'],
];
const modes = ['Plan a visit', 'Choose a size', 'Find a gift'];
export const settings = (t) => [
  select(t, 'mode', 'Idea', 'plan a visit', modes, 'Choose the starting idea.'),
];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const starters = document.querySelector('#starter-prompts');
starters.configure({prompts:[
  {name:'Review',topic:'Changes',text:'Review my latest edits.'},
  {name:'Explain',topic:'Tests',text:'Explain why the build failed.'}
]});
starters.addEventListener('starterpromptschange', e => {
  if (e.detail.action === 'use') fillComposer(e.detail.prompt);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'starterpromptschange');
  const prompts = options.prompts ?? [
    { name: modes[0], topic: 'Hours', text: 'When can I visit the studio this week?' },
    { name: modes[1], topic: 'Dimensions', text: 'Which size fits a desk?' },
    { name: modes[2], topic: 'Editions', text: 'Which editions would make a gift under $50?' },
  ];
  if (!prompts.length) {
    host.replaceChildren(code('No prompts yet'));
    return { destroy: dispose };
  }
  const drafts = prompts.map((p) => p.text);
  let index = Math.max(
    0,
    prompts.findIndex((p) => p.name.toLowerCase() === options.mode),
  );
  const field = promptField('Starter prompt', 3);
  onClose(() => field.api.destroy());
  const slots = prompts.map(() => new Map());
  const fields = h('div', { class: 'starter-fields' });
  const preview = h('output', { class: 'st-sub' });
  const inputs = new Map();
  const names = () => [
    ...new Set([...drafts[index].matchAll(/\{\{([a-zA-Z][\w -]{0,35})\}\}/g)].map((m) => m[1])),
  ];
  const expanded = () =>
    drafts[index].replace(
      /\{\{([a-zA-Z][\w -]{0,35})\}\}/g,
      (token, key) => slots[index].get(key)?.trim() || token,
    );
  function clearFields() {
    for (const input of inputs.values()) input.api.destroy();
    inputs.clear();
    fields.replaceChildren();
  }
  onClose(clearFields);
  function refresh() {
    const labels = names();
    if (labels.join('|') !== [...inputs.keys()].join('|')) {
      clearFields();
      for (const name of labels) {
        const control = captionField(name, false);
        inputs.set(name, control);
        control.input.value = slots[index].get(name) ?? '';
        control.input.required = true;
        control.input.oninput = () => {
          slots[index].set(name, control.input.value);
          refresh();
        };
        fields.append(control.root);
      }
    }
    fields.hidden = preview.hidden = !labels.length;
    preview.textContent = labels.length ? expanded() : '';
    reset.disabled = prompts[index].text === drafts[index] && !slots[index].size;
    use.button.disabled = !drafts[index].trim() || labels.some((name) => !slots[index].get(name)?.trim());
    use.say('Use prompt');
  }
  const topic = code('');
  const reset = key(
    'Restore original prompt',
    mark(icons.undo),
    () => {
      drafts[index] = prompts[index].text;
      slots[index].clear();
      load(index);
    },
    'ai-command',
  );
  const use = action(onClose, ['Use prompt', 'Ready'], () => {
    if (use.button.disabled) return;
    send('use');
    use.say('Ready');
  });
  function send(action) {
    emit({ selection: prompts[index].name, index, prompt: expanded(), action });
  }
  function update() {
    drafts[index] = field.input.value;
    refresh();
  }
  field.input.oninput = update;
  const choices = prompts.map((p, i) =>
    key(
      p.name,
      p.name,
      () => {
        load(i);
        send('select');
      },
      'ai-command',
    ),
  );
  function load(i) {
    clearFields();
    index = i;
    choices.forEach((b, j) => press(b, i === j));
    topic.textContent = prompts[i].topic || 'Prompt';
    field.input.value = drafts[i];
    field.input.dispatchEvent(new Event('input'));
  }
  navigate(choices);
  host.replaceChildren(
    h('div', { class: 'starters' }, choices),
    h('div', { class: 'agent-compose' }, field.root),
    fields,
    preview,
    row(topic, reset, use),
  );
  load(index);
  return { destroy: dispose };
}
