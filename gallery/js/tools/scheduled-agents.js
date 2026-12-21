import { h } from '../../pieces/core.js';
import { studio, select, row, code, state, rail } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { label, heading, tabbed } from '../workshop.js';

export const id = 'scheduled-agents',
  name = 'Scheduled agents',
  about = 'Set a schedule';
export const use =
  'Choose a local start time and repeat interval. Preview the next three dates with UTC offsets. This sample skips missed times and nonexistent hours. It uses the first occurrence of a repeated hour. No service starts.';
export const keys = [['Tab', 'Move to Hour.'], ['Arrow keys', 'Set the hour for the selected frequency.'], ['Space or Enter', 'Choose a frequency or activate Schedule.']];
const modes = ['Daily', 'Weekly', 'Monthly'];
export const settings = (t) => [
  select(t, 'mode', 'Schedule', 'daily', modes, 'Choose the starting schedule.'),
];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#scheduled-agents');
mount(demo, [], demo.dataset);
demo.addEventListener('scheduledagentschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'scheduledagentschange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const format = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZoneName: 'shortOffset',
  });
  const upcoming = h('div', { class: 'next-runs' });
  const dates = [];
  const when = state(''),
    hours = code(''),
    time = rail('Hour', 9, 23, (v) => {
      hour = v;
      show();
    });
  let hour = 9;
  const action = primary(onClose, ['Schedule', 'Edit'], () => {
    locked = !locked;
    show();
    emit({
      schedule: locked ? when.textContent : null,
      zone,
      next: locked ? dates.map((d) => d.toISOString()) : [],
    });
  });
  let locked = false;
  const tabs = tabbed('Interval', modes, index, (i) => {
    index = i;
    show();
  });
  function show() {
    hours.textContent = String(hour).padStart(2, '0') + ':00';
    when.textContent =
      (locked ? 'Scheduled · ' : '') +
      ['Every day', 'Every Monday', 'First of each month'][index] +
      ' at ' +
      hours.textContent;
    const now = new Date();
    dates.length = 0;
    for (let i = 0; i < 370 && dates.length < 3; i++) {
      const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, hour);
      if (
        date <= now ||
        date.getHours() !== hour ||
        (index === 1 && date.getDay() !== 1) ||
        (index === 2 && date.getDate() !== 1)
      )
        continue;
      dates.push(date);
    }
    upcoming.replaceChildren(
      code(zone),
      ...dates.map((d) => h('time', { datetime: d.toISOString() }, format.format(d))),
    );
    time.disabled = locked;
    tabs.querySelectorAll('button').forEach((b) => (b.disabled = locked));
    action.say(locked ? 'Edit' : 'Schedule');
  }
  host.replaceChildren(
    heading('Catalog scan', 'Demo'),
    tabs,
    row(label('Local time'), hours),
    time,
    when,
    upcoming,
    action,
  );
  show();
  return { destroy: dispose };
}
