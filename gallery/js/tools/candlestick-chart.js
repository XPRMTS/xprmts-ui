import { h } from '../../pieces/core.js';
import { inspect } from '../inspect.js';
import { studio, stack, select, row, head, drawing, stepper, hint, code } from '../studio.js';
import { key, press } from '../specimen.js';
import { usd } from '../finance.js';
import { priceRange } from '../alert-session.js';
import { readings, candleError } from '../candle-session.js';
import { candleJSON, candleScript, sampleCandle } from '../recipes.js';

export const id = 'candlestick-chart',
  name = 'Candlestick chart',
  about = 'Pin a closing price';
export const use =
  'Scrub the candles to see each price. Outlined candles closed lower. Select a close to pin it. A session with only closing prices shows ticks without high or low wicks.';
export const keys = [
  ['Arrow keys', 'Preview a value'],
  ['Enter or Space', 'Pin or release it'],
  ['Escape', 'Clear the pin'],
];
export const settings = (t) => [
  select(t, 'mode', 'Session', 'first', ['First', 'Middle', 'Last'], 'Choose a starting point.'),
];
export const connect = candleScript();

const full = {
  session: {
    symbol: 'TST',
    openHour: 9,
    pricesCents: sampleCandle.session.pricesCents,
    rangesCents: [
      [2350, 2450, 2320],
      [2400, 2450, 2150],
      [2200, 2650, 2140],
      [2600, 2750, 2550],
      [2700, 2860, 2680],
      [2800, 2950, 2770],
      [2900, 2910, 2550],
      [2600, 2830, 2540],
      [2800, 3100, 2780],
    ],
  },
};
const flat = { session: { symbol: 'INK', openHour: 13, pricesCents: [2500, 2500, 2500, 2500] } };
export const variants = [
  ['Open and close', { mode: 'middle' }],
  ['Pinned at 13:00', { ...full, pinIndex: 4 }],
  ['Closes only', sampleCandle],
];
export const dataExample = {
  samples: [sampleCandle, full, flat],
  label: 'Session JSON',
  nextLabel: 'Next session',
  noun: 'session',
  rows: 14,
  format: candleJSON,
  hint: 'Pin the middle close at 13:00. TST closes at $28 twice. Try Next session to add opening prices, highs and lows.',
  prompt: 'Select a close to inspect the event.',
  script: candleScript,
  saveScript: (data) => candleScript(data, false),
  validate: candleError,
  options: (data, onSelection) => ({ ...data, onSelection }),
};

const daily = {
  pricesCents: [3700, 3500, 4100, 5100, 3800, 3200, 3900, 4600, 5300, 4900, 6000, 5700],
  rangesCents: [
    [2800, 4100, 2500],
    [3700, 4100, 3200],
    [3500, 4500, 3200],
    [4100, 5500, 3800],
    [5100, 5500, 3500],
    [3800, 4200, 2900],
    [3200, 4300, 2900],
    [3900, 5000, 3600],
    [4600, 5700, 4300],
    [5300, 5700, 4600],
    [4900, 6400, 4600],
    [6000, 6400, 5400],
  ],
};

function render(host, source, options, emit, number, selection) {
  const { symbol, openHour, rangesCents, pricesCents } = source;
  const readingsAt = readings(source),
    count = readingsAt.length;
  const start =
    options.pinIndex ??
    (options.mode === 'middle' ? Math.floor(count / 2) : options.mode === 'last' ? count - 1 : 0);
  const [low, high] = priceRange(pricesCents.concat(rangesCents?.flat() ?? []));
  const y = (v) => 135 - ((v - low) * 124) / (high - low);
  const step = 300 / count,
    width = Math.min(24, step * 0.52);
  const x = (i) => (i + 0.5) * step;
  const time = (i) => (symbol ? String(openHour + i).padStart(2, '0') + ':00' : 'Day ' + (i + 1));
  const cells = readingsAt.map(({ openCents: o, highCents: h, lowCents: l, closeCents: c }, i) => {
    const center = x(i),
      left = center - width / 2;
    const shape = rangesCents
      ? '<path d="M' +
        center +
        ' ' +
        y(h) +
        'V' +
        y(l) +
        '"/><rect x="' +
        left +
        '" y="' +
        y(Math.max(o, c)) +
        '" width="' +
        width +
        '" height="' +
        Math.max(1, Math.abs(y(o) - y(c))) +
        '" rx="1.5" fill="' +
        (c >= o ? 'currentColor' : 'var(--surface)') +
        '"/>'
      : '<path d="M' + left + ' ' + y(c) + 'h' + width + '" stroke-width="4" stroke-linecap="round"/>';
    return '<g stroke="currentColor" stroke-width="1.6">' + shape + '</g>';
  });
  const grid =
    '<path d="M0 12H300M0 53H300M0 94H300M0 135H300" stroke="var(--edge)" stroke-dasharray="2 5"/>';
  const join = rangesCents
    ? ''
    : '<polyline points="' +
      pricesCents.map((v, i) => [x(i), y(v)]).join(' ') +
      '" fill="none" stroke="var(--text-2)" stroke-opacity=".6"/>';
  const chart = drawing(
    'Closing prices',
    grid +
      join +
      '<rect class="lane" width="' +
      Math.min(step * 0.92, 48) +
      '" height="144" rx="6"/><path class="guide" d="M0 0h300"/>' +
      cells.join('') +
      '<circle r="4.5" class="target"/>',
    146,
  );
  const groups = chart.querySelectorAll('g'),
    guide = chart.querySelector('.guide');
  const lane = chart.querySelector('.lane'),
    target = chart.querySelector('.target');
  const title = head(''),
    price = h('strong', { class: 'fin-price' }),
    change = hint('');
  const fields = (rangesCents ? ['Open', 'High', 'Low'] : ['Previous close', 'Change']).map((label) =>
    stack('', label),
  );
  const pinButton = key(null, '', () => control.select(control.index, !pinned), 'candle-pin');
  const strip = row(...fields);
  strip.classList.add('candle-values');
  if (high >= 100000) strip.classList.add('long');
  let pinned = false,
    ready = false;
  const control = inspect(chart, {
    label: 'Closing price by ' + (symbol ? 'hour' : 'day'),
    count,
    start,
    releaseIndex: options.returnToLatest ? count - 1 : undefined,
    pick: (v) => Math.floor(((v - 0.03) * count) / 0.94),
    describe: (i) => time(i) + ' · ' + usd(pricesCents[i]),
    paint(i, active, pin) {
      const { openCents: o, highCents: h, lowCents: l, closeCents: c } = readingsAt[i];
      const prev = o ?? pricesCents[i - 1];
      const delta = prev === undefined ? 'N/A' : (c > prev ? '+' : '') + usd(c - prev);
      title.textContent = time(i);
      number(price, usd(c));
      change.textContent = rangesCents ? delta + ' from open' : 'Closes only';
      const values = rangesCents ? [usd(o), usd(h), usd(l)] : [i ? usd(prev) : 'N/A', delta];
      fields.forEach((field, j) => number(field.firstChild, values[j]));
      groups.forEach((g, j) => {
        g.classList.toggle('lit', j === i);
        g.classList.toggle('locked', j === pin);
      });
      lane.style.transform = 'translateX(' + (x(i) - Math.min(step * 0.46, 24)) + 'px)';
      guide.style.transform = 'translateY(' + y(c) + 'px)';
      target.style.transform = 'translate(' + x(i) + 'px,' + y(c) + 'px)';
      chart.style.setProperty('--point', 3 + (x(i) * 0.94) / 3 + '%');
      chart.style.setProperty('--tip-top', y(c) < 73 ? 'calc(100% - 34px)' : '6px');
      pinned = pin !== null;
      pinButton.textContent = pinned ? 'Unpin ' + time(pin) : 'Pin close';
      press(pinButton, pinned);
    },
    commit(i, locked) {
      if (!ready) return;
      selection(locked ? i : undefined);
      const { openCents: o, highCents: h, lowCents: l, closeCents: c } = readingsAt[i];
      const dollars = (v) => (v === null ? null : v / 100);
      emit({
        day: i + 1,
        open: dollars(o),
        high: dollars(h),
        low: dollars(l),
        close: c / 100,
        pinned: locked,
        ...(symbol ? { symbol, hour: openHour + i, ...readingsAt[i] } : {}),
      });
    },
  });
  if (options.pinIndex !== undefined) control.select(start);
  ready = true;
  const summary = h(
    'div',
    { class: 'candle-summary' },
    h('div', {}, code((symbol ? symbol + ' · ' : '') + 'Close'), price),
    pinButton,
  );
  host.replaceChildren(
    stepper(title, 'Earlier', 'Later', (d) => control.select((control.index + d + count) % count)),
    summary,
    chart,
    row(hint(time(0)), change, hint(time(count - 1))),
    strip,
  );
}

export function mount(host, pictures, options = {}) {
  const error = h('div', { role: 'alert' });
  let view, saved;
  function updateOptions(next = {}) {
    const custom = next.session !== undefined;
    const message = candleError(
      custom
        ? next
        : {
            session: { ...daily, symbol: 'DEMO', openHour: 0 },
            pinIndex: next.pinIndex,
          },
    );
    if (message) {
      if (!view) updateOptions();
      error.textContent = message;
      error.hidden = false;
      return;
    }
    error.hidden = true;
    error.textContent = '';
    view?.dispose();
    view = studio(host, id, 'candlestickchartchange');
    const source = custom ? structuredClone(next.session) : daily;
    saved = { session: custom ? source : undefined, mode: next.mode, pinIndex: next.pinIndex };
    render(host, source, next, view.emit, view.number, (pinIndex) => {
      saved.pinIndex = pinIndex;
      if (typeof next.onSelection === 'function') next.onSelection(saved);
    });
    host.append(error);
  }
  updateOptions(options);
  return {
    destroy() {
      view.dispose();
    },
    updateOptions,
    saveScript: () => candleScript(saved, false),
  };
}
