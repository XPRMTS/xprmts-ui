import { accepts, calendar as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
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
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Give a Monday date, HH:MM time and booked and blocked day indexes from Monday 0 to Sunday 6.',
    );
  const dates = modes.map((_, i) =>
    new Date(Date.parse(input?.monday ?? '2026-12-07') + i * 86400000).toISOString().slice(0, 10),
  );
  const { emit, dispose, onClose } = studio(host, id, 'calendarchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  let day = input?.booked ?? 2;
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
    emit({ day: modes[day], date: dates[day], time: input?.time ?? '10:00' });
  });
  function draw() {
    entry.replaceChildren(
      code(modes[index] + ' ' + (input ? dates[index] : index + 7)),
      head(index === day ? 'Proof review' : input?.blocked.includes(index) ? 'Unavailable' : 'Available'),
      hint(input?.time ?? '10:00 – 11:00'),
    );
    status.textContent = 'Proofing · ' + modes[day] + (input ? ' ' + dates[day] : '');
    move.say(index === day ? 'Scheduled' : 'Move proofing');
    move.button.disabled = index === day || !!input?.blocked.includes(index);
    reveal(entry);
  }
  host.replaceChildren(
    input ? heading('Week of', input.monday) : heading('December', '2026'),
    week,
    entry,
    status,
    move,
  );
  draw();
  return { destroy: dispose };
}
