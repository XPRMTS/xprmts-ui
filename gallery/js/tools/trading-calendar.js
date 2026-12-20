import { accepts, trading_calendar as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { h } from '../../pieces/core.js';
import { studio, select, row, head, hint, state, code, reveal } from '../studio.js';
import { key, press } from '../specimen.js';
import { tabbed } from '../workshop.js';
import { usd, tickers } from '../finance.js';

const modes = ['May', 'June', 'July'];
export const id = 'trading-calendar',
  name = 'Trading calendar',
  about = 'Review daily gains and losses';
export const use =
  'Select a trading day to see the closed trades behind its profit or loss. Switch months to compare fictional results.';
export const keys = [
  ['Tab', 'Move between controls.'],
  ['Enter or Space', 'Select a button.'],
];
export const connect = `document.querySelector('#trading-calendar').addEventListener('tradingcalendarchange', e => {
  console.log(e.detail);
});`;
export const settings = (t) => [
  select(t, 'mode', 'Start', modes[0].toLowerCase(), modes, 'Choose the opening view.'),
];
export const variants = modes.map((label) => [label, { mode: label.toLowerCase() }]);

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Give a starting month and three lists of weekday net cents from the first weekday onward. Enter zero for a closed weekday.',
    );

  const { emit, number, dispose } = studio(host, id, 'tradingcalendarchange');
  const months = [0, 1, 2].map((i) => {
    const first = new Date((input?.start ?? '2026-05') + '-01T00:00:00Z');
    first.setUTCMonth(first.getUTCMonth() + i);
    return first;
  });
  const modes = months.map((m) => m.toLocaleString('en', { month: 'long', timeZone: 'UTC' }));
  let index = Math.max(
    0,
    modes.findIndex((label) => label.toLowerCase() === options.mode),
  );
  // Realized results in whole dollars for each weekday in the sample ledger.
  const ledger = input?.ledger ?? [
    [42, -22, 18, 38, 17, -25, 28, 63, -32, 18, 13, -41, 22, 46, 29, 17, -38, 12, 38, -12, 9],
    [18, 31, -22, -6, 38, -17, 54, 8, 29, -35, -24, 18, 46, 22, -19, 37, 16, 55, -42, 12, 21, 8],
    [-22, -38, 12, -31, 14, 8, 32, -12, -26, 8, 16, 19, -9, -43, 17, 34, -23, -18, 14, -54, 10, 31, -7],
  ];
  const total = h('strong', { class: 'fin-price' }),
    selected = state(''),
    amount = code(''),
    days = h('div', { class: 'trading-days' });
  const sign = (v) => (v > 0 ? '+' : '') + usd(input ? v : v * 100);
  let pinned;
  function month(i) {
    index = i;
    const data = ledger[i],
      offset = (months[i].getUTCDay() + 6) % 7;
    number(total, sign(data.reduce((a, b) => a + b, 0)));
    const buttons = [];
    function inspect(k, save = false) {
      const day = +buttons[k].textContent;
      selected.textContent = modes[i] + ' ' + day + (input ? ' · net' : ' · ' + tickers[k % 3] + ' closed');
      amount.textContent = sign(data[k]);
      if (save) {
        pinned = k;
        buttons.forEach((b, j) => press(b, j === k));
        emit({
          date: months[i].toISOString().slice(0, 7) + '-' + String(day).padStart(2, '0'),
          netCents: input ? data[k] : data[k] * 100,
        });
      }
    }
    days.replaceChildren(...['M', 'T', 'W', 'T', 'F'].map(hint));
    for (let j = 0; j < Math.min(5, offset); j++) days.append(h('span'));
    let day = 1;
    data.forEach((v, k) => {
      while ((day + offset - 1) % 7 > 4) day++;
      const b = key(modes[i] + ' ' + day + ', ' + sign(v), String(day++), () => inspect(k, true));
      b.style.setProperty(
        '--heat',
        Math.min(100, Math.round(12 + Math.abs(v) * (input ? 0.0105 : 1.05))) + '%',
      );
      b.style.setProperty('--tone', v > 0 ? 'var(--accent)' : '#ec794c');
      b.onpointerenter = (e) => {
        if (e.pointerType === 'mouse') inspect(k);
      };
      b.onpointerleave = b.onblur = () => inspect(pinned);
      b.onfocus = () => inspect(k);
      buttons.push(b);
      days.append(b);
    });
    pinned = data.length - 1;
    press(buttons[pinned], true);
    inspect(pinned);
    reveal(days);
  }
  host.replaceChildren(
    row(
      head('Realized P&L'),
      code(
        input
          ? String(months[0].getUTCFullYear()) +
              (months[0].getUTCFullYear() !== months[2].getUTCFullYear()
                ? '–' + months[2].getUTCFullYear()
                : '')
          : 'SIM · 2026',
      ),
    ),
    total,
    tabbed('Month', modes, index, month),
    days,
    row(hint('− Loss'), h('span', { class: 'trade-scale' }), hint('+ Gain')),
    row(selected, amount),
  );
  month(index);
  return { destroy: dispose };
}
