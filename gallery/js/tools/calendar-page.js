import { studio, select, row, code, head, panel, reveal } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { label, steps } from '../workshop.js';

export const id = 'calendar-page',
  name = 'Calendar page',
  about = 'Set a studio date';
export const use = 'Choose a day to see the schedule. Reserve or remove a two o’clock studio block.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Mon', 'Wed', 'Fri'];
export const settings = (t) => [select(t, 'mode', 'Day', 'mon', modes, 'Choose the starting day.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#calendar-page');
mount(demo, [], demo.dataset);
demo.addEventListener('calendarpagechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'calendarpagechange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  let day = index * 2;
  const events = ['Mix ink', '', 'Pull proofs', '', 'Trim sheets', '', ''],
    booked = new Set(),
    date = code(''),
    card = panel();
  const action = primary(onClose, ['Add work block', 'Remove block'], () => {
    booked.has(day) ? booked.delete(day) : booked.add(day);
    show();
    emit({ day: day + 7, reserved: booked.has(day) });
  });
  const days = steps(['7', '8', '9', '10', '11', '12', '13'], day, (i) => {
    day = i;
    show();
  });
  function show() {
    date.textContent = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][day] + ' ' + (7 + day);
    const active = booked.has(day);
    card.replaceChildren(
      row(code('10 AM'), label(events[day] || 'Free')),
      row(code('2 PM'), label(active ? 'Studio work' : 'Free')),
    );
    days.querySelectorAll('button').forEach((b, i) => b.classList.toggle('busy', booked.has(i)));
    action.say(active ? 'Remove block' : 'Add work block');
    reveal(card);
  }
  host.replaceChildren(row(head('June'), date), days, card, action);
  show();
  return { destroy: dispose };
}
