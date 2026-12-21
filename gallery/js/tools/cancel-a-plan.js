import { captionField } from '../preview-field.js';
import { key } from '../specimen.js';
import { studio, select, row, hint, code, head, panel, state, reveal } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { badge } from '../workshop.js';

export const id = 'cancel-a-plan',
  name = 'Cancel a plan',
  about = 'Cancel a plan';
export const use = 'Try going back before you confirm the cancellation. No account or payment changes.';
export const keys = [['Tab', 'Move to Reason.'], ['Typing', 'Type a reason or leave the field empty.'], ['Space or Enter', 'Review the cancellation or keep the plan.']];
const modes = ['Solo', 'Team', 'Studio'];
export const settings = (t) => [select(t, 'mode', 'Plan', 'solo', modes, 'Choose the starting plan.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#cancel-a-plan');
mount(demo, [], demo.dataset);
demo.addEventListener('cancelaplanchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'cancelaplanchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const details = [
      'Access through January 31.',
      'All five seats expire at month end.',
      'Exports remain available for 7 days.',
    ],
    card = panel(),
    status = state(''),
    names = ['Review cancellation', 'End plan', 'Reset'];
  const reason = captionField('Reason (optional)');
  onClose(() => reason.api.destroy());
  const keep = key(
    'Keep plan',
    'Keep plan',
    () => {
      step = 0;
      draw();
      status.textContent = 'Renewal stays on';
      reason.input.value = '';
      emit({ subject: modes[index], confirmed: false, renew: true });
    },
    'ai-command',
  );
  let step = 0;
  const action = primary(onClose, names, () => {
    step = (step + 1) % 3;
    if (!step) reason.input.value = '';
    draw();
    emit({ reason: reason.input.value.trim(), subject: modes[index], confirmed: step === 2 });
  });
  const back = key('Go back', 'Go back', () => {
    step = 0;
    draw();
  });
  function draw() {
    card.replaceChildren(
      row(badge('Demo'), code(modes[index])),
      head(['End this subscription', 'End plan?', 'Renewal off'][step]),
      row(code('Jan 31'), hint(details[index])),
      row(code('Feb 01'), hint(step === 2 ? 'No charge' : 'Next renewal')),
      ...(step && reason.input.value.trim() ? [hint(reason.input.value.trim())] : []),
    );
    reason.root.hidden = step !== 0;
    keep.hidden = step !== 0;
    back.hidden = step !== 1;
    action.say(names[step]);
    status.textContent = step === 1 ? 'Review before confirming' : 'Local preview';
    reveal(card);
  }
  host.replaceChildren(card, reason.root, action, keep, back, status);
  draw();
  return { destroy: dispose };
}
