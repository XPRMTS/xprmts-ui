import { h } from '../../pieces/core.js';
import { studio, select, row, head, hint, code, drawing } from '../studio.js';
import { key, press } from '../specimen.js';
import { inspect } from '../inspect.js';
import { spread, scenarioIssue } from '../scenarios.js';
import { usd } from '../finance.js';
import { samples, dataScript } from '../tool-samples.js';

export const id = 'call-spread',
  name = 'Call spread',
  about = 'Price a vertical at expiry';
export const use =
  'Buy the lower call and sell the higher call for the same expiry. Inspect the underlying price in dollars. The simulated payout assumes both legs settle at intrinsic value. It excludes fees and early assignment.';
export const keys = [
  ['Arrows', 'Preview another price'],
  ['Enter or Space', 'Pin a price'],
  ['Escape', 'Clear the preview'],
];
const starts = ['Loss', 'Break-even', 'Gain'];
export const settings = (t) => [select(t, 'mode', 'Expiry', 'gain', starts, 'Choose the opening payoff.')];
export const variants = starts.map((s) => [s, { mode: s.toLowerCase() }]);
export const connect = dataScript(id, 'callspreadchange');

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'callspreadchange');
  const data = { ...samples[id][1], ...options };
  const problem = scenarioIssue(id, data);
  if (problem) {
    host.replaceChildren(hint(problem));
    return { destroy: dispose };
  }
  const { lower, upper, debit, multiplier } = data;
  const width = upper - lower,
    pad = Math.floor(width / 2),
    min = lower - pad,
    max = upper + pad;
  const { breakEvenCents: zero, maxLossCents: loss, maxGainCents: gain } = spread(data, lower);
  const at = (c) => spread(data, c);
  const x = (c) => 8 + (284 * (c - min)) / (max - min);
  const y = (c) => 115 - (100 * (at(c).pnlCents + loss)) / (gain + loss);
  const base = y(zero);
  const chart = drawing(
    'Expiry price',
    `
    <path d="M8 ${base}H292" stroke="var(--text-2)" stroke-dasharray="3 4"/>
    <path fill="var(--xpui-trouble)" opacity=".18" d="M8 ${base}V115H${x(lower)}L${x(zero)} ${base}Z"/>
    <path fill="currentColor" opacity=".18" d="M${x(zero)} ${base}L${x(upper)} 15H292V${base}Z"/>
    <g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="3">
      <path stroke="var(--xpui-trouble)" d="M8 115H${x(lower)}L${x(zero)} ${base}"/>
      <path stroke="currentColor" d="M${x(zero)} ${base}L${x(upper)} 15H292"/>
    </g>
    <circle cx="${x(zero)}" cy="${base}" r="4" fill="var(--text)"/>
    <line y1="4" y2="126" stroke="var(--text)" stroke-dasharray="2 3"/>
    <circle r="6" fill="var(--text)" stroke="var(--surface)" stroke-width="2"/>`,
    130,
  );
  const dot = chart.querySelector('circle:last-child'),
    line = chart.querySelector('line');
  const pnl = h('strong', { class: 'spread-pnl' }),
    spot = code(''),
    label = hint('');
  const start = data.mode === 'loss' ? min : data.mode === 'break-even' ? zero : upper;
  const prices = [
    ...new Set([
      ...Array.from({ length: 101 }, (_, i) => min + Math.round((i * (max - min)) / 100)),
      zero,
      lower,
      upper,
    ]),
  ].sort((a, b) => a - b);
  const pick = (ratio) =>
    prices.reduce(
      (best, c, i) => (Math.abs(x(c) - ratio * 300) < Math.abs(x(prices[best]) - ratio * 300) ? i : best),
      0,
    );
  const jump = (text, c) =>
    key(null, [hint(text), h('strong', {}, usd(c))], () => cursor.select(prices.indexOf(c)), 'spread-jump');
  const levels = h(
    'div',
    { class: 'spread-levels' },
    jump('Long', lower),
    jump('Break-even', zero),
    jump('Short', upper),
  );
  const cursor = inspect(chart, {
    label: 'Expiry price',
    count: prices.length,
    start: prices.indexOf(start),
    pick,
    tooltip: false,
    describe: (i) => usd(prices[i]) + ', payoff ' + usd(at(prices[i]).pnlCents),
    paint(i, active, locked) {
      const c = prices[i],
        value = at(c).pnlCents;
      [lower, zero, upper].forEach((v, j) => press(levels.children[j], v === c));
      spot.textContent = 'At ' + usd(c);
      pnl.textContent = (value > 0 ? '+' : '') + usd(value);
      label.textContent =
        c === zero
          ? 'Break-even'
          : c <= lower
            ? 'Max loss'
            : c >= upper
              ? 'Max gain'
              : value < 0
                ? 'Loss'
                : 'Gain';
      line.setAttribute('x1', x(c));
      line.setAttribute('x2', x(c));
      dot.setAttribute('cx', x(c));
      dot.setAttribute('cy', y(c));
      dot.setAttribute('r', locked === i ? 8 : active ? 7 : 5);
    },
    commit(i, pinned) {
      emit({ ...at(prices[i]), pinned });
    },
  });
  host.replaceChildren(
    row(head('Call spread'), code('SIM · USD')),
    row(pnl, spot),
    row(label, hint('Expiry P&L')),
    chart,
    row(hint(usd(min)), hint('Drag price'), hint(usd(max))),
    levels,
    hint(usd(debit) + ' debit × ' + multiplier + ' shares · Before fees'),
  );
  return { destroy: dispose };
}
