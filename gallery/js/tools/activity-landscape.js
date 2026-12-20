import { accepts, activity_landscape as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { h } from '../../pieces/core.js';

import { studio, select, row, code, head, state, drawing, stepper } from '../studio.js';

export const id = 'activity-landscape',
  name = 'Activity landscape',
  about = 'Peak hours';
export const use =
  'Move through the week. Each ridge plots 24 hours of print orders. The highlighted day shows its busiest hour.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'mode', 'Day', 'monday', ['Monday', 'Thursday', 'Sunday'], 'Choose the starting day.'),
];
export const variants = [
  ['Monday', { mode: 'monday' }],
  ['Thursday', { mode: 'thursday' }],
  ['Sunday', { mode: 'sunday' }],
];
export const connect = `const demo = document.querySelector('#activity-landscape');
mount(demo, [], demo.dataset);
demo.addEventListener('activitylandscapechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Give seven days from Monday, each with 24 whole hourly counts starting at midnight.',
    );

  const { emit, number, dispose } = studio(host, id, 'activitylandscapechange');
  let day = [0, 3, 6][Math.max(0, ['monday', 'thursday', 'sunday'].indexOf(options.mode))];
  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const heights =
    input?.orders ??
    days.map((_, d) =>
      Array.from({ length: 24 }, (_, h) =>
        Math.round(3 + 5 * Math.sin(h * 0.6 + d) ** 2 + (30 + d * 3) * Math.exp(-((h - 8 - d * 2) ** 2) / 9)),
      ),
    );
  const scale = input ? 60 / Math.max(1, ...heights.flat()) : 1;
  const plot = drawing(
    'Seven daily order profiles',
    heights
      .map((samples, i) => {
        const y = 72 + 19 * i;
        const points = samples.map((v, j) => j * 13 + ' ' + (y - v * scale)).join(' L');
        return '<path d="M0 ' + y + ' L' + points + ' L299 ' + y + 'Z"/>';
      })
      .join(''),
    195,
  );
  const title = head(''),
    time = state(''),
    count = code('');
  const ridges = [...plot.querySelectorAll('path')];
  ridges.forEach((path, i) => {
    path.style.cursor = 'pointer';
    path.onpointerenter = (e) => {
      if (e.pointerType !== 'touch') display(i, false);
    };
    path.onclick = () => {
      day = i;
      display(day, true);
    };
  });
  plot.onpointerleave = () => display(day, false);
  function move(d) {
    day = (day + 7 + d) % 7;
    display(day, !!d);
  }
  function display(day, send) {
    const peak = Math.max(...heights[day]),
      hour = heights[day].indexOf(peak);
    title.textContent = days[day];
    time.textContent = peak === 0 ? 'No orders' : 'Peak at ' + String(hour).padStart(2, '0') + ':00';
    number(count, peak + ' orders');
    Array.from(plot.firstChild.children).forEach((p, i) => p.classList.toggle('active-day', day === i));
    if (send) emit({ day: days[day], hour, peak });
  }
  host.replaceChildren(stepper(title, 'Previous day', 'Next day', move), plot, row(time, count));
  move(0);
  return { destroy: dispose };
}
