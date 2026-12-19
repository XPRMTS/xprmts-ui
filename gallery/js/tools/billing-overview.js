import { studio, select, row, hint, code, panel, state } from '../studio.js';
import { label, stat, heading, tabbed, meter } from '../workshop.js';

export const id = 'billing-overview',
  name = 'Billing overview',
  about = 'Review charges';
export const use = 'Compare three sample monthly bills with a flat fee and per-print charges.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Oct', 'Nov', 'Dec'];
export const settings = (t) => [select(t, 'mode', 'Month', 'oct', modes, 'Choose the starting month.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#billing-overview');
mount(demo, [], demo.dataset);
demo.addEventListener('billingoverviewchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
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
    const prints = [17, 32, 45][i];
    number(cost, '$' + (20 + prints * 2));
    number(used, prints + ' / 50');
    track.set(prints * 2);
    addons.textContent = current + ' · $' + prints * 2 + ' prints';
    if (send) emit({ selection: current, index: i });
  }
  const tabs = tabbed('Month', modes, index, (i) => show(i, true));
  host.replaceChildren(
    heading('Studio plan', 'Sample'),
    tabs,
    cost,
    panel(row(label('Allowance'), used), track),
    row(hint('$20 base'), addons),
  );
  show(index, false);
  return { destroy: dispose };
}
