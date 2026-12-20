import { accepts, personal_note as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { press } from '../specimen.js';
import { studio, select, hint, code, head } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { div, label } from '../workshop.js';

export const id = 'personal-note',
  name = 'Personal note',
  about = 'Open a letter';
export const use = 'Lift a folded cover and read the note underneath.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Proof', 'Gift', 'Visit'];
export const settings = (t) => [select(t, 'mode', 'Note', 'proof', modes, 'Choose the starting note.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#personal-note');
mount(demo, [], demo.dataset);
demo.addEventListener('personalnotechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(host, 'Check the input. Give a subject, recipient, sender and short message.');

  const { emit, dispose, onClose } = studio(host, id, 'personalnotechange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  let open = false;

  const stage = div(
    'ws-stage',
    div(
      'paper',
      code(input ? 'To ' + input.recipient : 'To Mina'),
      head(
        input?.message ?? ['Your proof is ready.', 'I saved one for you.', 'Meet me at the press.'][index],
      ),
      hint(input ? '— ' + input.fromName : '— Jae'),
    ),
    div('flap', label(input?.subject ?? modes[index])),
  );
  const action = primary(onClose, ['Read letter', 'Fold letter'], () => {
    open = !open;
    stage.classList.toggle('changed', open);
    action.say(open ? 'Fold letter' : 'Read letter');
    emit({ open, style: input?.subject ?? modes[index] });
  });
  host.replaceChildren(stage, action);
  return { destroy: dispose };
}
