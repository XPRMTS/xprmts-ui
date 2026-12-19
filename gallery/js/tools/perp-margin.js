import { h } from '../../pieces/core.js';
import { studio, select, row, code, head, hint, rail, drawing } from '../studio.js';
import { tabbed } from '../workshop.js';
import { margin, scenarioIssue } from '../scenarios.js';
import { samples, dataScript } from '../tool-samples.js';

export const id = 'perp-margin',
  name = 'Perp margin',
  about = 'Stress an isolated position';
export const use =
  'Simulate one linear unit, isolated collateral and a single funding payment on oracle value. The buffer equals equity less flat maintenance at the mark. A shortfall flags a scenario. Actual venues can apply tiers, fees and other rules.';
export const keys = [
  ['Arrows', 'Move the mark'],
  ['Space or Enter', 'Change position direction'],
];
const sides = ['Long', 'Short'];
export const settings = (t) => [select(t, 'side', 'Side', 'long', sides, 'Choose one simulated position.')];
export const variants = [
  ['Near maintenance', { shock: -10 }],
  ['Below maintenance', { shock: -14 }],
  ['Short receives funding', { side: 'short', shock: -5 }],
];
export const connect = dataScript(id, 'perpmarginchange');
const dollars = (n) =>
  (n < 0 ? '−' : '') +
  '$' +
  Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 });

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'perpmarginchange');
  const d = { ...samples[id][1], ...options };
  const issue = scenarioIssue(id, d);
  if (issue) {
    host.replaceChildren(hint(issue));
    return { destroy: dispose };
  }
  let short = d.side === 'short',
    mark = Math.round(d.entry * (1 + (d.shock ?? -5) / 100));
  const min = Math.ceil(d.entry * 0.8),
    max = Math.floor(d.entry * 1.2);
  const range = rail(
    'Mark in dollars',
    mark,
    max,
    (v) => {
      mark = v;
      show(true);
    },
    min,
  );
  const value = h('strong'),
    status = h('span', { role: 'status' }),
    markLabel = code('');
  const equity = code(''),
    maintenance = code(''),
    funding = code(''),
    fundingLabel = hint('');
  const arc = drawing(
    'Collateral buffer',
    `<g fill="none" stroke-width="13">
    <path d="M22 142a128 128 0 0 1 256 0" stroke="var(--soft)"/>
    <path d="M22 142a128 128 0 0 1 256 0" stroke="currentColor" pathLength="100" stroke-dasharray="100"/>
    </g>
    <g transform="translate(150 142)"><path d="M-142 0h28" stroke="var(--text)" stroke-width="3"/></g>`,
    150,
  );
  const fill = arc.querySelector('g path:last-child'),
    needle = arc.querySelector('g:last-child path');
  const dial = h('div', { class: 'margin-dial' }, arc, h('div', {}, hint('Buffer · USD'), value, status));
  const tabs = tabbed('Position', sides, +short, (i) => {
    short = !!i;
    show(true);
  });
  function show(send) {
    const v = margin(d, mark, short);
    const ceiling = Math.max(d.collateral, v.equity, v.maintenance);
    fill.style.strokeDashoffset = 100 * (1 - Math.max(0, v.equity) / ceiling);
    needle.setAttribute('transform', 'rotate(' + (180 * v.maintenance) / ceiling + ')');
    arc.setAttribute(
      'aria-label',
      'Equity ' + dollars(v.equity) + '. Line at maintenance ' + dollars(v.maintenance),
    );
    host.toggleAttribute('data-breach', v.breached);
    value.textContent = dollars(v.buffer);
    status.textContent = v.breached ? 'At risk of liquidation' : 'Above maintenance';
    equity.textContent = dollars(v.equity);
    maintenance.textContent = dollars(v.maintenance);
    fundingLabel.textContent = 'Funding ' + (v.fundingPaid < 0 ? 'in' : 'out') + ' · ' + d.fundingBps + ' bp';
    funding.textContent = dollars(Math.abs(v.fundingPaid));
    markLabel.textContent = 'Mark ' + dollars(mark);
    range.setAttribute('aria-valuetext', markLabel.textContent);
    if (send) emit(v);
  }
  host.replaceChildren(
    row(head('Isolated'), code('SIM · 1 UNIT')),
    tabs,
    dial,
    row(hint('Entry ' + dollars(d.entry)), markLabel),
    range,
    row(hint('Collateral'), code(dollars(d.collateral))),
    row(fundingLabel, funding),
    row(hint('Equity'), equity),
    row(hint('Maintenance · ' + d.maintenanceBps / 100 + '%'), maintenance),
    hint('One payment on ' + dollars(d.oracle) + ' oracle value'),
  );
  show(false);
  return { destroy: dispose };
}
