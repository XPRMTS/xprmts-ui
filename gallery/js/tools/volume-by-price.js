import { volumeProfile } from '../trade-volume.js';
import { key, press } from '../specimen.js';
import { studio, select, row, pile, code, state } from '../studio.js';
import { label, stat, heading, tabbed } from '../workshop.js';

export const id = 'volume-by-price',
  name = 'Volume by price',
  about = 'Find volume';
export const use =
  'Choose a trailing window to compare filled units at each price. Unfilled orders stay out of the total. Select a price to keep it highlighted.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['1 h', '4 h', 'Day'];
export const settings = (t) => [select(t, 'mode', 'Period', '1 h', modes, 'Choose the starting period.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#volume-by-price');
mount(demo, [], demo.dataset);
demo.addEventListener('volumebypricechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, number, dispose } = studio(host, id, 'volumebypricechange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  let profile;
  try {
    if (options.trades !== undefined) profile = volumeProfile(options);
  } catch (error) {
    host.replaceChildren(state(error.message));
    return { destroy: dispose };
  }
  if (profile && !profile.prices.length) {
    host.replaceChildren(state('No trades filled in the last 24 hours.'));
    return { destroy: dispose };
  }
  const amount = stat(''),
    note = state(''),
    rows = pile(),
    total = code('');
  const prices = profile?.prices ?? [5100, 5000, 4900, 4800, 4700];
  const totals = profile?.totals ?? [
    [12, 16, 48, 27, 15],
    [36, 44, 68, 28, 58],
    [67, 82, 108, 129, 99],
  ];
  const lines = prices.map(() => {
    const k = key(null, [], () => {}, 'level');
    return k;
  });
  rows.append(...lines);
  let pinned = 0;
  function inspect(i, j, preview = false) {
    const v = totals[i][j];
    number(amount, v);
    note.textContent = currentLabel(i, j) + ' · units';
    if (!preview) pinned = j;
    lines.forEach((b, x) => {
      press(b, pinned === x);
      b.classList.toggle('level-preview', x === j);
    });
  }
  function currentLabel(i, j) {
    return '$' + (prices[j] / 100).toFixed(prices[j] % 100 ? 2 : 0);
  }
  function show(i, send) {
    const current = modes[i];
    const max = Math.max(...totals[i]);
    const totalUnits = totals[i].reduce((sum, n) => sum + n, 0);
    total.textContent = totalUnits.toLocaleString('en-US') + ' units';
    const reading = (j) => ({
      price: currentLabel(i, j),
      priceCents: prices[j],
      volume: totals[i][j],
      totalUnits,
      period: current,
    });
    lines.forEach((b, j) => {
      const text = currentLabel(i, j);
      b.onpointerenter = (e) => {
        if (e.pointerType !== 'touch') inspect(i, j, true);
      };
      b.onfocus = () => inspect(i, j, true);
      b.onblur = b.onpointerleave = () => inspect(i, pinned, true);
      b.onclick = () => {
        inspect(i, j);
        emit(reading(j));
      };
      b.replaceChildren(label(text), code(totals[i][j]));
      b.style.setProperty('--extent', (totals[i][j] / (max || 1)) * 100 + '%');
    });
    inspect(i, totals[i].indexOf(max));
    if (send) emit({ selection: current, index: i, ...reading(pinned) });
  }
  const tabs = tabbed('Period', modes, index, (i) => show(i, true));
  host.replaceChildren(
    heading(profile ? 'Filled volume' : 'Sample volume', 'US$'),
    row(amount, note),
    tabs,
    rows,
    row(state('Total traded'), total),
  );
  show(index, false);
  return { destroy: dispose };
}
