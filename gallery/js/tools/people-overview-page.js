import { accepts, people_overview_page as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { h } from '../../pieces/core.js';
import { key } from '../specimen.js';
import { studio, select, row, state, code } from '../studio.js';
import { tabbed } from '../workshop.js';
import { inspect } from '../inspect.js';

export const id = 'people-overview-page',
  name = 'People overview page',
  about = 'Find a shared hour';
export const use =
  'Scrub the sample shifts to check who is in the studio. Pin an hour to compare days or jump to the first hour everyone is in.';
export const keys = [
  ['Arrows', 'Inspect an hour.'],
  ['Enter or Space', 'Pin an hour.'],
  ['Escape', 'Return to noon.'],
];
const defaultModes = ['Today', 'Fri', 'Mon'];
export const settings = (t) => [select(t, 'mode', 'Day', 'today', defaultModes, 'Choose the starting day.')];
export const variants = defaultModes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#people-overview-page');
mount(demo, [], demo.dataset);
demo.addEventListener('peopleoverviewpagechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Give three day names and four people. Shifts use whole hours from 9 to 18 or null for away.',
    );
  const modes = input ? input.labels : defaultModes;
  const { emit, dispose } = studio(host, id, 'peopleoverviewpagechange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const names = input?.people ?? ['Jae', 'Kit', 'Lou', 'Mae'];
  const shifts = input?.shifts ?? [
    [
      [14, 18],
      [10, 18],
      [9, 16],
      [11, 17],
    ],
    [[9, 16], [11, 18], null, [14, 18]],
    [
      [10, 16],
      [9, 15],
      [11, 17],
      [12, 18],
    ],
  ];
  const who = state(''),
    clock = code(''),
    joining = code('');
  const time = h(
    'div',
    { class: 'shift-axis', 'aria-hidden': true },
    ['09', '12', '15', '18'].map((t) => h('span', {}, t)),
  );
  const lanes = names.map((name) => {
    const span = h('i');
    return { span, lane: h('div', { class: 'shift-lane' }, h('b', {}, name), h('div', {}, span)) };
  });
  const plot = h(
    'div',
    { class: 'shift-plot' },
    time,
    lanes.map((r) => r.lane),
  );
  const present = (hour) =>
    names.filter((_, j) => {
      const shift = shifts[index][j];
      return shift && shift[0] <= hour && hour < shift[1];
    });
  const label = (hour) => String(hour).padStart(2, '0') + ':00';
  const control = inspect(plot, {
    label: 'Studio hours',
    count: 9,
    start: 3,
    releaseIndex: 3,
    tooltip: false,
    pick: (x) => Math.floor(((x * plot.clientWidth - time.offsetLeft) / time.offsetWidth) * 9),
    describe: (i) => modes[index] + ', ' + label(i + 9) + ', ' + (present(i + 9).join(', ') || 'No one in'),
    paint(i, active, pin) {
      const at = present(i + 9);
      who.textContent = modes[index] + ' · ' + (at.join(', ') || 'No one in');
      clock.textContent = (pin === i ? 'Pinned · ' : '') + label(i + 9);
      plot.style.setProperty('--hour', i);
      lanes.forEach(({ lane }, j) => lane.toggleAttribute('data-in', at.includes(names[j])));
    },
    commit(i, pinned) {
      send(i, pinned);
    },
  });
  function send(i, pinned) {
    emit({ selection: modes[index], index, hour: i + 9, people: present(i + 9), pinned });
  }
  const jump = key(null, '', () => control.select(common), 'shift-jump');
  let common;
  function show(i) {
    index = i;
    common = Array.from({ length: 9 }, (_, j) => j).find((j) => present(j + 9).length === names.length);
    jump.disabled = common === undefined;
    jump.textContent = jump.disabled ? 'No shared hour' : 'Full team at ' + label(common + 9);
    joining.textContent = names.filter((_, j) => shifts[i][j]?.[0] === 14).join(', ') || 'None';
    shifts[index].forEach((shift, j) => {
      const { span, lane } = lanes[j];
      span.style.left = shift ? ((shift[0] - 9) * 100) / 9 + '%' : '0%';
      span.style.width = shift ? ((shift[1] - shift[0]) * 100) / 9 + '%' : '0%';
      lane.title = names[j] + ' · ' + (shift ? shift.map(label).join(' – ') : 'Away');
      lane.toggleAttribute('data-away', !shift);
    });
    control.draw();
  }
  const days = tabbed('Day', modes, index, (i) => {
    show(i);
    send(control.index, plot.dataset.inspect === 'pinned');
  });
  const header = row(h('strong', {}, 'In studio'), clock);
  const footer = row(h('span', {}, 'Joining at 2 PM'), joining);
  footer.classList.add('shift-foot');
  host.replaceChildren(header, days, plot, who, footer, jump);
  show(index);
  return { destroy: dispose };
}
