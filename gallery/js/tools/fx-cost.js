import { h } from '../../pieces/core.js';
import { key, press } from '../specimen.js';
import { studio, select, row, code, hint, rail, head } from '../studio.js';
import { roundTrip, scenarioIssue } from '../scenarios.js';
import { samples, dataScript } from '../tool-samples.js';

export const id = 'fx-cost',
  name = 'FX cost',
  about = 'Measure a round trip';
export const use =
  'Buy at the ask. Sell at the later bid. Drag the bid move to see when the spread is covered. Profit uses the second currency. No commission, slippage or overnight financing.';
export const keys = [
  ['Arrows', 'Move the exit bid by a tenth of a pip'],
  ['Enter or Space', 'Choose a currency pair'],
];
const yen = { pair: 'USD/JPY', bid: 150240, ask: 150255, units: 10000, precision: 3 };
const pairs = ['EUR/USD', 'USD/JPY'];
export const settings = (t) => [select(t, 'pairing', 'Pair', 'eur/usd', pairs, 'Choose the sample quote.')];
export const variants = [
  ['Unchanged bid', { move: 0 }],
  ['Yen quote', { pairing: 'usd/jpy', move: 5 }],
  ['Adverse move', { move: -8 }],
];
export const connect = dataScript(id, 'fxcostchange');

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'fxcostchange');
  const custom = options.pair != null;
  const data = custom ? options : options.pairing === 'usd/jpy' ? yen : samples[id][1];
  const issue = scenarioIssue(id, data);
  if (issue) {
    host.replaceChildren(hint(issue));
    return { destroy: dispose };
  }
  let selected = data,
    move = options.move ?? 0;
  const digits = (v) => v.toLocaleString('en-US', { maximumFractionDigits: 5 });
  const signed = (n) => (n > 0 ? '+' : '') + digits(n);
  const tabs = [samples[id][1], yen].map((d) =>
    key(
      d.pair,
      d.pair,
      () => {
        selected = d;
        show(true);
      },
      'pair-key',
    ),
  );
  const entry = h('strong'),
    exit = h('strong'),
    cost = code(''),
    result = h('strong'),
    size = hint(''),
    change = code(''),
    note = hint('');
  const range = rail(
    'Bid move in pips',
    move,
    10,
    (n) => {
      move = n;
      show(true);
    },
    -10,
  );
  range.step = '0.1';
  const ticks = Array.from({ length: 21 }, (_, i) =>
    h('i', { style: '--length:' + (i % 5 === 0 ? 22 : 10) + 'px' }),
  );
  const strip = h('div', { class: 'pip-strip', 'aria-hidden': true }, ticks, h('b'));
  const quote = (label, value) => h('div', {}, hint(label), value);
  function show(send) {
    const d = selected,
      v = roundTrip(d, move),
      currency = d.pair.slice(-3);
    tabs.forEach((b) => press(b, b.textContent === d.pair));
    entry.textContent = v.entry.toFixed(d.precision);
    exit.textContent = v.exit.toFixed(d.precision);
    size.textContent = digits(d.units) + ' ' + d.pair.slice(0, 3) + ' long';
    cost.textContent = v.spreadPips + ' pip spread';
    change.textContent = signed(move) + ' pips';
    range.setAttribute('aria-valuetext', change.textContent);
    ticks.forEach((t, i) =>
      t.toggleAttribute('data-move', i >= 10 + Math.min(move, 0) && i <= 10 + Math.max(move, 0)),
    );
    strip.style.setProperty('--even', (10 + v.spreadPips) * 5 + '%');
    result.textContent =
      (v.netQuote > 0 ? '+' : '') +
      v.netQuote.toLocaleString('en-US', {
        minimumFractionDigits: currency === 'JPY' ? 0 : 2,
        maximumFractionDigits: d.precision,
      }) +
      ' ' +
      currency;
    note.textContent =
      signed(v.netPips) +
      ' pips net · ' +
      digits((d.units * 10) / 10 ** d.precision) +
      ' ' +
      currency +
      ' per pip';
    if (send) emit(v);
  }
  host.replaceChildren(
    row(custom ? head(data.pair) : h('div', { class: 'pair-tabs' }, tabs), code('SIM')),
    row(size, cost),
    h('div', { class: 'fx-quotes' }, quote('Entry ask', entry), quote('Exit bid', exit)),
    row(hint('Bid move'), change),
    h('div', { class: 'pip-ruler' }, strip, range),
    row(
      hint('−10'),
      key(
        null,
        '◆ Break-even',
        () => {
          move = (selected.ask - selected.bid) / 10;
          range.value = move;
          show(true);
        },
        'pip-even',
      ),
      hint('+10'),
    ),
    result,
    note,
  );
  show(false);
  return { destroy: dispose };
}
