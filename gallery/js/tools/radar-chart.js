import { radar as validateRecords, showIssue } from '../record-inputs.js';
import { Spring, run } from '../../pieces/core.js';
import { inspect } from '../inspect.js';
import { choices } from '../specimen.js';
import { studio, select, pile, code, head, drawing, stepper } from '../studio.js';

export const id = 'radar-chart',
  name = 'Radar chart',
  about = 'Compare paper';
export const use =
  'Move over a spoke to read its score. Tap to pin it, then change stock to compare. The dashed line marks seven out of ten.';
export const keys = [
  ['Arrow keys', 'Preview a value'],
  ['Enter or Space', 'Pin or release it'],
  ['Escape', 'Clear the pin'],
];
export const settings = (t) => [
  select(t, 'mode', 'Stock', 'rag', ['Rag', 'Silk', 'Gloss'], 'Choose the starting stock.'),
];
export const variants = [
  ['Rag', { mode: 'rag' }],
  ['Silk', { mode: 'silk' }],
  ['Gloss', { mode: 'gloss' }],
];
export const connect = `const demo = document.querySelector('#radar-chart');
mount(demo, [], demo.dataset);
demo.addEventListener('radarchartchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  if (Object.hasOwn(options, 'axes') || Object.hasOwn(options, 'profiles')) {
    const issue = validateRecords(options);
    if (issue) return showIssue(host, issue);
  }
  const { emit, number, dispose, onClose } = studio(host, id, 'radarchartchange');
  const stocks = options.profiles?.map((p) => p.name) ?? ['Rag', 'Silk', 'Gloss'],
    axes = options.axes ?? ['Texture', 'Detail', 'Sheen', 'Depth', 'Weight'];
  const data = options.profiles?.map((p) => p.values) ?? [
    [9, 7, 2, 8, 10],
    [5, 9, 6, 8, 6],
    [2, 10, 10, 9, 4],
  ];
  let stock = Math.max(
    0,
    stocks.findIndex((s) => s.toLowerCase() === options.mode),
  );
  const angles = axes.map((_, i) => (Math.PI * 2 * i) / 5);
  const xy = (i, n) => [150 + Math.sin(angles[i]) * n * 8, 109 - Math.cos(angles[i]) * n * 8];
  const points = (a) => a.map((n, i) => xy(i, n).join(',')).join(' ');
  const rings = [2, 4, 6, 8, 10]
    .map((n) => '<polygon points="' + points(axes.map(() => n)) + '" fill="none" stroke="var(--edge)"/>')
    .join('');
  const spokes = axes
    .map((name, i) => {
      const [x, y] = xy(i, 10),
        [tx, ty] = xy(i, 12);
      return (
        '<g><path d="M150 109L' +
        x +
        ' ' +
        y +
        '"/><text x="' +
        tx +
        '" y="' +
        (ty + 4) +
        '" text-anchor="' +
        ['middle', 'start', 'start', 'end', 'end'][i] +
        '">' +
        '</text></g>'
      );
    })
    .join('');
  const chart = drawing(
    options.profiles ? 'Score profile' : 'Paper profile',
    rings +
      spokes +
      '<polygon points="' +
      points(axes.map(() => 7)) +
      '" fill="none" stroke="var(--text-2)" stroke-dasharray="3 4"/><polygon class="profile" fill="var(--wash)" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>' +
      axes.map(() => '<circle r="4"/>').join(''),
    206,
  );
  const groups = [...chart.querySelectorAll('g')],
    dots = [...chart.querySelectorAll('circle')];
  groups.forEach((g, i) => {
    g.querySelector('text').textContent = axes[i];
  });
  const profile = chart.querySelector('.profile'),
    metric = head(''),
    value = code('');
  const group = choices(options.profiles ? 'Profile' : 'Stock', stocks, (i) => {
    stock = i;
    group.show(i);
    run(tick);
    control.draw();
    send(control.index);
  });
  const springs = data[stock].map((n) => new Spring(n, 21));
  let dead = false;
  onClose(() => {
    dead = true;
  });
  function tick(dt) {
    if (dead) return false;
    const moving = springs.map((s, i) => {
      s.to = data[stock][i];
      return s.step(dt);
    });
    profile.setAttribute('points', points(springs.map((s) => s.x)));
    dots.forEach((dot, j) => {
      const [x, y] = xy(j, springs[j].x);
      dot.setAttribute('cx', x);
      dot.setAttribute('cy', y);
    });
    return moving.some(Boolean);
  }
  function send(i) {
    emit({ stock: stocks[stock], axis: axes[i], score: data[stock][i] });
  }
  const control = inspect(chart, {
    label: 'Score by axis',
    count: 5,
    pick: (x, y) => Math.round((Math.atan2((x - 0.5) * 300, 109 - y * 206) * 5) / (2 * Math.PI) + 5) % 5,
    describe: (i) => axes[i] + ' · ' + data[stock][i] + '/10',
    paint(i, active, pin) {
      metric.textContent = axes[i];
      number(value, data[stock][i] + ' / 10');
      groups.forEach((g, j) => {
        g.classList.toggle('lit', i === j);
        dots[j].classList.toggle('selected', i === j);
        dots[j].classList.toggle('pin', j === pin);
      });
      chart.style.setProperty('--point', [18, 18, 18, 82, 82][i] + '%');
      chart.style.setProperty('--tip-top', '12%');
    },
    commit: send,
  });
  tick(0);
  group.show(stock);
  host.replaceChildren(
    group.row,
    chart,
    stepper(pile(metric, value), 'Previous axis', 'Next axis', (d) =>
      control.select((control.index + d + 5) % 5),
    ),
  );
  return { destroy: dispose };
}
