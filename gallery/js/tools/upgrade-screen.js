import { key } from '../specimen.js';
import { studio, select, row, hint, code, head, panel, state, reveal } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { tabbed } from '../workshop.js';

export const id = 'upgrade-screen',
  name = 'Upgrade screen',
  about = 'Review an upgrade';
export const use =
  'Compare monthly and yearly costs. Review the new storage limit before confirming. No account or payment changes.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Plus', 'Pro', 'Team'];
export const settings = (t) => [select(t, 'mode', 'Plan', 'plus', modes, 'Choose the starting plan.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#upgrade-screen');
mount(demo, [], demo.dataset);
demo.addEventListener('upgradescreenchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose, number } = studio(host, id, 'upgradescreenchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const sizes = ['100 GB', '500 GB', '2 TB'],
    rates = [8, 15, 40],
    cost = head(''),
    card = panel(),
    status = state(''),
    names = ['Review plan', 'Confirm plan', 'Reset'];
  let step = 0,
    yearly = false;
  const plans = tabbed('Storage plan', modes, index, (i) => {
    index = i;
    draw();
  });
  const cycle = key(
    'Pay yearly',
    'Yearly',
    () => {
      yearly = !yearly;
      draw();
    },
    'ai-command',
  );
  const price = () => rates[index] * (yearly ? 10 : 1);

  const action = primary(onClose, names, () => {
    step = (step + 1) % 3;
    draw();
    emit({ subject: modes[index], yearly, price: price(), confirmed: step === 2 });
  });
  const back = key('Go back', 'Go back', () => {
    step = 0;
    draw();
  });
  function draw() {
    card.replaceChildren(
      row(code(modes[index]), hint('5 GB → ' + sizes[index])),
      row(cost, hint(yearly ? 'per year' : 'per month')),
      hint(yearly ? 'Save $' + rates[index] * 2 + ' per year' : '$' + rates[index] * 12 + ' over 12 months'),
    );
    title.textContent = ['Storage', 'Confirm plan?', 'Plan updated'][step];
    plans.hidden = cycle.hidden = step !== 0;
    cycle.setAttribute('aria-pressed', String(yearly));
    cycle.textContent = yearly ? 'Yearly ✓' : 'Yearly';
    number(cost, '$' + price());
    back.hidden = step !== 1;
    action.say(names[step]);
    status.textContent = step === 1 ? 'Review before confirming' : 'Local preview';
    reveal(card);
  }
  const title = head('');
  host.replaceChildren(row(title, cycle), plans, card, action, back, status);
  draw();
  return { destroy: dispose };
}
