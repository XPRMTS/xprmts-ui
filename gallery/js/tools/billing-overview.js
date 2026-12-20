import { accepts, billing_overview as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { studio, select, row, hint, code, panel, state } from '../studio.js';
import { label, stat, heading, tabbed, meter } from '../workshop.js';

export const id = 'billing-overview',
  name = 'Billing overview',
  about = 'Review charges';
export const use = 'Compare three sample monthly bills with a flat fee and per-print charges.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const defaultModes = ['Oct', 'Nov', 'Dec'];
export const settings = (t) => [
  select(t, 'mode', 'Month', 'oct', defaultModes, 'Choose the starting month.'),
];
export const variants = defaultModes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#billing-overview');
mount(demo, [], demo.dataset);
demo.addEventListener('billingoverviewchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Give three monthly print counts and labels, a positive allowance and whole dollar base and unit prices.',
    );
  const modes = input ? input.labels : defaultModes;
  const base = input?.base ?? 20,
    price = input?.price ?? 2,
    limit = input?.limit ?? 50;
  const { emit, number, dispose } = studio(host, id, 'billingoverviewchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const cost = stat(''),
    used = code(''),
    track = meter(0),
    addons = state('');
  function show(i, send) {
    const current = modes[i];
    const prints = input?.prints[i] ?? [17, 32, 45][i];
    number(cost, '$' + (base + prints * price));
    number(used, prints + ' / ' + limit);
    track.set(Math.min(100, (prints * 100) / limit));
    addons.textContent = current + ' · $' + prints * price + ' prints';
    if (send) emit({ selection: current, index: i, total: base + prints * price });
  }
  const tabs = tabbed('Month', modes, index, (i) => show(i, true));
  host.replaceChildren(
    heading('Studio plan', 'Sample'),
    tabs,
    cost,
    panel(row(label('Allowance'), used), track),
    row(hint('$' + base + ' base'), addons),
  );
  show(index, false);
  return { destroy: dispose };
}
