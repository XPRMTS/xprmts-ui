import { studio, select, hint, code, head, panel, state, reveal } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { heading, steps } from '../workshop.js';

export const id = 'calendar',
  name = 'Calendar',
  about = 'Move an event';
export const use = 'Choose an open day and move the proof review to it.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const settings = (t) => [select(t, 'mode', 'Day', 'mon', modes, 'Choose the starting day.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#calendar');
mount(demo, [], demo.dataset);
demo.addEventListener('calendarchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'calendarchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  let day = 2;
  const status = state(''),
    entry = panel(),
    week = steps(
      modes.map((x) => x[0] + x[1]),
      index,
      (i) => {
        index = i;
        draw();
      },
    );
  const move = primary(onClose, ['Move proofing', 'Scheduled'], () => {
    day = index;
    draw();
    emit({ day: modes[day] });
  });
  function draw() {
    entry.replaceChildren(
      code(modes[index] + ' ' + (index + 7)),
      head(index === day ? 'Proof review' : 'Available'),
      hint('10:00 – 11:00'),
    );
    status.textContent = 'Proofing · ' + modes[day];
    move.say(index === day ? 'Scheduled' : 'Move proofing');
    move.button.disabled = index === day;
    reveal(entry);
  }
  host.replaceChildren(heading('December', '2026'), week, entry, status, move);
  draw();
  return { destroy: dispose };
}
