import { accepts, automation_step as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { h } from '../../pieces/core.js';
import { key, press, mark } from '../specimen.js';
import { studio, select, row, code, icons, hint, reveal } from '../studio.js';
import { action } from '../studio-action.js';
import { label } from '../workshop.js';

export const id = 'automation-step',
  name = 'Automation step',
  about = 'Add a step';
export const use =
  'Build a local upload sequence. Add each step once, remove individual steps or reset the sequence.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const defaultModes = ['Resize', 'Tag', 'Archive'];
export const settings = (t) => [
  select(t, 'mode', 'Step', 'resize', defaultModes, 'Choose the starting step.'),
];
export const variants = defaultModes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#automation-step');
mount(demo, [], demo.dataset);
demo.addEventListener('automationstepchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Give a trigger and three different action names. Listen for the ordered steps.',
    );
  const modes = input ? input.labels : defaultModes;
  const { emit, dispose, onClose } = studio(host, id, 'automationstepchange');
  let index = Math.max(
    0,
    modes.findIndex((m) => m.toLowerCase() === options.mode),
  );
  const steps = [],
    path = code(''),
    chain = h('div', { class: 'auto-chain' });
  const tools = modes.map((m, i) =>
    key(
      m,
      m,
      () => {
        index = i;
        paint();
      },
      'ai-command',
    ),
  );
  const reset = key(
    'Reset',
    mark(icons.undo),
    () => {
      steps.length = 0;
      paint('reset');
      add.button.focus();
    },
    'ai-command',
  );
  const add = action(onClose, ['Add step', 'Complete'], () => {
    if (steps.includes(index)) return;
    steps.push(index);
    const next = modes.findIndex((_, j) => !steps.includes(j));
    if (next >= 0) index = next;
    paint('add');
    if (next < 0) reset.focus();
  });
  function paint(action) {
    const sequence = steps.map((i) => modes[i]);
    reset.disabled = !steps.length;
    tools.forEach((b, i) => {
      b.disabled = steps.includes(i);
      press(b, index === i && !b.disabled);
    });
    add.button.disabled = steps.length === modes.length;
    add.say(add.button.disabled ? 'Complete' : 'Add step');
    path.textContent = [input?.trigger ?? 'Upload', ...sequence].join(' → ');
    chain.replaceChildren(
      ...steps.map((i, j) =>
        row(
          code('0' + (j + 1)),
          label(modes[i]),
          key(
            'Remove ' + modes[i],
            mark(icons.close),
            () => {
              index = steps.splice(j, 1)[0];
              paint('remove');
              tools[index].focus();
            },
            'ai-command',
          ),
        ),
      ),
    );
    chain.hidden = !steps.length;
    if (action) {
      reveal(path);
      emit({ choice: sequence.at(-1) ?? null, steps: sequence, action });
    }
  }
  host.replaceChildren(
    row(label(input ? 'On ' + input.trigger : 'On upload'), reset),
    path,
    chain,
    hint('Add a step to the sequence'),
    row(tools),
    add,
  );
  paint();
  return { destroy: dispose };
}
