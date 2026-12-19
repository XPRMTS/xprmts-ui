import { h, clamp } from '../../pieces/core.js';
import { key, press, arrow } from '../specimen.js';
import { studio, select } from '../studio.js';

export const id = 'activity-calendar',
  name = 'Activity calendar',
  about = 'Daily work';
export const use =
  'Inspect a day to see the number of proofs made. Use the arrows beside the month to compare three sample months.';
export const keys = [
  ['Arrows', 'Move by one day or week'],
  ['Space or Enter', 'Change the month'],
];
export const settings = (t) => [
  select(t, 'month', 'Month', 'jun', ['May', 'Jun', 'Jul'], 'Select a sample month.'),
];
export const variants = [
  ['First proof', { month: 'may', day: 1 }],
  ['Busy day', { day: 14 }],
  ['Last week', { month: 'jul', day: 28 }],
];
export const connect = `const demo = document.querySelector('#activity-calendar');
mount(demo, [], demo.dataset);
demo.addEventListener('activityday', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, number, dispose } = studio(host, id, 'activityday');
  const months = ['May', 'June', 'July'];
  let m = Math.max(0, ['may', 'jun', 'jul'].indexOf(options.month ?? 'jun')),
    day = options.day ?? 18;
  const name = h('strong'),
    days = h('div', { class: 'proof-days' }),
    detail = h('span', { role: 'status' }),
    total = h('strong');
  const prev = arrow('Previous month', -1, move),
    next = arrow('Next month', 1, move);
  host.replaceChildren(
    h('div', { class: 'xpui-tool-row' }, prev, name, next),
    days,
    h('div', { class: 'xpui-tool-row' }, detail, total),
  );
  function move(d) {
    m = (m + d + 3) % 3;
    day = Math.min(day, m === 1 ? 30 : 31);
    draw(true);
  }
  function draw(change) {
    name.textContent = months[m] + ' 2026';
    const start = new Date(2026, 4 + m, 1).getDay();
    const rows = Array.from({ length: m === 1 ? 30 : 31 }, (_, i) => {
      const n = i + 1,
        proofs = (n * 19 + Math.floor(n / 4) * 3 + m * 13) % 11;
      const b = key(months[m] + ' ' + n + ', ' + proofs + ' proofs', n + '', () => choose(n, true));
      if (!i) b.style.gridColumnStart = start + 1;
      b.style.setProperty('--ink', proofs * 5 + '%');
      b.addEventListener('keydown', (e) => {
        const d = { ArrowDown: 7, ArrowUp: -7, ArrowLeft: -1, ArrowRight: 1 }[e.key];
        if (!d) return;
        e.preventDefault();
        choose(clamp(n + d, 1, rows.length), true);
        rows[day - 1].b.focus();
      });
      return { proofs, b };
    });
    days.replaceChildren(...[...'SMTWTFS'].map((s) => h('span', {}, s)), ...rows.map((r) => r.b));
    function choose(n, notify) {
      day = n;
      const proofs = rows[day - 1].proofs,
        date = months[m] + ' ' + day;
      rows.forEach(({ b }, i) => {
        press(b, i === day - 1);
        b.tabIndex = i === day - 1 ? 0 : -1;
      });
      detail.textContent = date;
      number(total, proofs + (proofs === 1 ? ' proof' : ' proofs'));
      if (notify) emit({ date: date + ', 2026', proofs });
    }
    choose(day, change);
  }
  draw(false);
  return { destroy: dispose };
}
