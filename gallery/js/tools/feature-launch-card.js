import { h } from '../../pieces/core.js';
import { studio, select, code, head, panel, reveal } from '../studio.js';
import { action } from '../studio-action.js';
import { printFrame } from '../workshop.js';

export const id = 'feature-launch-card',
  name = 'Feature launch card',
  about = 'Try an AI feature';
export const use =
  'Try an example of an assistant describing a print. Review the supplied description before you accept it. The sample uses a prepared caption.';
export const keys = [['Space or Enter', 'Preview, accept or reset the sample.']];
const modes = ['Observation', 'Surrender', 'Ignition'];
export const settings = (t) => [
  select(t, 'mode', 'Print', 'observation', modes, 'Choose the starting picture.'),
];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `document.querySelector('#feature-launch-card').addEventListener('featurelaunchcardchange', e=>{
  if(e.detail.accepted) saveDescription(e.detail.print, e.detail.description);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'featurelaunchcardchange');
  const index = Math.max(
    0,
    modes.findIndex((mode) => mode.toLowerCase() === options.mode),
  );
  const print = pictures[[0, 1, 3][index]];
  const cover = printFrame(print, code('New · Image descriptions'), head('Draft alt text'));
  const description = h('span', {}, print.alt);
  const label = h('strong');
  const details = panel(label, description);
  let step = 0;
  const actions = ['Try on this print', 'Use description', 'Reset'];
  const button = action(onClose, actions, () => {
    step = (step + 1) % 3;
    paint();
    if (step) reveal(details);
    emit({ print: print.title, description: print.alt, accepted: step === 2 });
  });
  function paint() {
    button.say(actions[step]);
    details.hidden = step === 0;
    label.textContent = step === 1 ? 'Suggested description' : 'Accepted in this sample';
  }
  host.replaceChildren(cover, details, button);
  paint();
  return { destroy: dispose };
}
