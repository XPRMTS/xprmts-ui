import { h } from '../../pieces/core.js';
import { marketError } from '../market-sessions.js';
import { sampleMarket, marketScript } from '../recipes.js';
import { quotes as presets, tickers, usd } from '../finance.js';
import { studio, select, row, head, code, hint, drawing } from '../studio.js';
import { inspect } from '../inspect.js';
import { key, press } from '../specimen.js';

export const id = 'market-screen',
  name = 'Market screen',
  about = 'Compare intraday moves';
export const use =
  'Compare the percentage move since opening for up to three symbols. Select a symbol to trace its path. Scrub to inspect prices. Tap two hours to compare their returns. Switch stocks to keep the same interval. Clear returns to the latest prices.';
export const keys = [
  ['Arrow keys', 'Inspect the next or previous hour.'],
  ['Space or Enter', 'Pin or release the hour.'],
  ['Escape', 'Release the pin and return to the latest price.'],
];
export const settings = (t) => [select(t, 'mode', 'Market', 'ink', tickers, 'Choose a starting symbol.')];
export const variants = tickers.map((text, i) => [text, { mode: text.toLowerCase(), hour: [17, 11, 14][i] }]);
export const connect = marketScript();
export const dataExample = {
  samples: [
    sampleMarket,
    {
      sessions: [
        { symbol: 'TST', openHour: 12, pricesCents: [2700, 2799, 2900, 2600] },
        { symbol: 'WAVE', openHour: 12, pricesCents: [4100, 4050, 3875, 4120] },
      ],
    },
  ],
  label: 'Watchlist JSON',
  noun: 'watchlist',
  rows: 15,
  nextLabel: 'Next watchlist',
  hint: 'Give each symbol the same hours. Change a price in cents. Pin 11:00 and 13:00 to compare the two returns.',
  prompt: 'Pin an hour or select a symbol to inspect the event.',
  script: marketScript,
  validate: marketError,
};
const samples = presets.map(({ symbol, prices }) => ({
  symbol,
  openHour: 9,
  pricesCents: prices.map((n) => n * 100),
}));
const pct = (value) => (value > 0 ? '+' : '') + value.toFixed(2).replace('-', '−') + '%';
const dashes = ['', '6 4', '1 4'];

export function mount(host, pictures, options = {}) {
  let view;
  const notice = h('p', { role: 'status', class: 'market-status' });
  function updateOptions(next = {}) {
    const custom = next.sessions !== undefined;
    const error = custom && marketError(next);
    if (error) {
      notice.textContent = (view ? 'Stale quotes. Showing the last valid watchlist. ' : '') + error;
      host.append(notice);
      return;
    }
    const saved = custom && view?.snapshot();
    const active = host.getRootNode().activeElement;
    const focused = host.contains(active) ? active : null;
    const slider = focused?.classList.contains('st-inspect');
    const symbol = focused?.closest('[data-symbol]')?.dataset.symbol;
    view?.destroy();
    view = render(host, next, saved);
    if (slider || symbol) view.restoreFocus(symbol);
    if (saved?.pinned) view.refresh(saved);
  }
  updateOptions(options);
  return { updateOptions, destroy: () => view?.destroy() };
}

function render(host, options, saved) {
  const sessions = options.sessions ?? samples;
  const tickers = sessions.map((q) => q.symbol);
  const quotes = sessions.map((q) => ({ prices: q.pricesCents.slice() }));
  const open = sessions[0].openHour;
  const changes = quotes.map(({ prices }) => prices.map((v) => (100 * (v - prices[0])) / prices[0]));
  const count = changes[0].length;
  const time = (i) => String(i + open).padStart(2, '0') + ':00';
  const x = (i) => 8 + (i * 284) / (count - 1);
  const scale = Math.max(...changes.flat().map(Math.abs)) || 1;
  const y = (v) => 79 - (65 * v) / scale;
  const inRange = (hour) => Number.isInteger(hour) && hour >= open && hour < open + count;
  const retain =
    saved?.pinned && inRange(saved.hour) && inRange(saved.anchor) && tickers.includes(saved.symbol);
  const start = retain ? saved.hour - open : inRange(options.hour) ? options.hour - open : count - 1;
  const { emit, number, onClose, dispose } = studio(host, id, 'marketscreenchange');
  let selected = Math.max(
    0,
    tickers.findIndex((v) => v.toLowerCase() === options.mode),
  );
  if (saved && tickers.includes(saved.symbol)) selected = tickers.indexOf(saved.symbol);
  let anchor = retain ? saved.anchor - open : null;
  const clear = key(
    'Clear selection',
    'Clear',
    () => {
      control.select(control.index, false);
      chart.focus({ preventScroll: true });
    },
    'market-clear',
  );
  const price = h('strong', { class: 'fin-price' }),
    delta = code(''),
    label = hint(''),
    lead = hint('');
  const canvas = host.getRootNode().host?.hasAttribute('data-canvas');
  const paths = changes.map(
    (series, j) =>
      '<g><polyline stroke-dasharray="' +
      dashes[j] +
      '" points="' +
      series.map((v, i) => [x(i), y(v)]).join(' ') +
      '"/><circle r="3.5"/></g>',
  );
  const chart = drawing(
    'Change since open',
    (canvas
      ? '<defs><linearGradient id="tide" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".24"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs><path class="market-grid" d="M8 14H292M8 46H292M8 112H292M79 6V150M150 6V150M221 6V150"/><path class="market-tide" fill="url(#tide)"/>'
      : '') +
      '<rect class="market-window" y="5" height="145" rx="5"/><path class="market-zero" d="M8 79H292"/><path class="market-clock" d="M0 6V150"/>' +
      '<path class="market-pin" d="M0 6V150"/>' +
      paths.join(''),
    158,
  );
  const clock = chart.querySelector('.market-clock'),
    fixed = chart.querySelector('.market-pin');
  const interval = chart.querySelector('.market-window');
  const lines = [...chart.querySelectorAll('g')];
  const tide = chart.querySelector('.market-tide');
  if (canvas) {
    const svg = chart.querySelector('svg');
    svg.setAttribute('preserveAspectRatio', 'none');
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width && height) svg.style.setProperty('--dot', 300 / width + ' ' + 158 / height);
    });
    observer.observe(svg);
    onClose(() => observer.disconnect());
  }
  const period = (i) =>
    anchor === null || anchor === i
      ? null
      : {
          fromHour: Math.min(i, anchor) + open,
          toHour: Math.max(i, anchor) + open,
        };
  const entries = tickers.map((symbol, j) => {
    const quote = h('span'),
      change = h('strong');
    const trace = h('span', {
      'aria-hidden': true,
      html:
        '<svg width="23" height="10"><path d="M2 5h19" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-dasharray="' +
        dashes[j] +
        '"/></svg>',
    });
    const button = key(null, [trace, h('strong', {}, symbol), quote, change], () => {
      selected = j;
      control.draw();
      emit({
        selection: symbol,
        index: j,
        hour: control.index + open,
        value: quotes[j].prices[control.index] / 100,
        ...period(control.index),
      });
    });
    button.dataset.symbol = symbol;
    button.toggleAttribute(
      'data-long',
      symbol.length > 8 ||
        quotes[j].prices.some((v) => v >= 10000000) ||
        Math.max(...quotes[j].prices) / Math.min(...quotes[j].prices) >= 100,
    );
    return { button, quote, change };
  });
  const control = inspect(chart, {
    label: 'Change since ' + time(0),
    count,
    releaseIndex: count - 1,
    start,
    pinned: !!retain,
    pick: (v) => Math.round(((v * 300 - 8) * (count - 1)) / 284),
    describe: (i) => time(i) + ' · ' + usd(quotes[selected].prices[i]),
    paint(i, active, pin) {
      if (pin === null) anchor = null;
      else anchor ??= pin;
      clear.hidden = anchor === null;
      const comparing = anchor !== null && i !== anchor;
      const start = comparing ? Math.min(i, anchor) : 0,
        end = comparing ? Math.max(i, anchor) : i;
      const values = quotes.map(({ prices }) => (100 * (prices[end] - prices[start])) / prices[start]);
      const high = Math.max(...values);
      const { prices } = quotes[selected];
      const current = prices[i],
        diff = prices[end] - prices[start];
      number(price, usd(current));
      label.textContent = tickers[selected] + ' · ' + time(i);
      delta.textContent = (diff > 0 ? '+' : '') + usd(diff) + (comparing ? ' in range' : ' from open');
      lead.textContent = comparing
        ? time(start) + ' → ' + time(end)
        : pin !== null
          ? 'Pick a second hour'
          : i === 0
            ? 'Opening prices'
            : tickers[values.indexOf(high)] + ' leads  ' + pct(high);
      interval.setAttribute('x', x(start));
      interval.setAttribute('width', comparing ? x(end) - x(start) : 0);
      chart.style.setProperty('--point', x(i) / 3 + '%');
      chart.style.setProperty('--tip-top', changes[selected][i] > 0 ? 'calc(100% - 31px)' : '4px');
      clock.setAttribute('transform', 'translate(' + x(i) + ')');
      fixed.style.display = comparing ? '' : 'none';
      if (comparing) fixed.setAttribute('transform', 'translate(' + x(anchor) + ')');
      entries.forEach(({ button, quote, change }, j) => {
        const value = usd(quotes[j].prices[i]);
        quote.textContent = value;
        change.textContent = pct(values[j]);
        press(button, j === selected);
        button.setAttribute(
          'aria-description',
          'Price at ' + time(i) + ', return from ' + time(start) + ' to ' + time(end),
        );
        lines[j].classList.toggle('active', j === selected);
        const dot = lines[j].querySelector('circle');
        dot.setAttribute('cx', x(i));
        dot.setAttribute('cy', y(changes[j][i]));
      });
      if (tide && tide.dataset.line !== String(selected)) {
        tide.dataset.line = selected;
        tide.setAttribute('d', 'M8 151L' + lines[selected].firstChild.getAttribute('points') + 'L292 151Z');
      }
      if (lines[selected].nextSibling) lines[selected].parentNode.append(lines[selected]);
    },
    commit(i, pinned) {
      emit({
        index: i,
        value: quotes[selected].prices[i] / 100,
        pinned,
        hour: i + open,
        symbol: tickers[selected],
        ...period(i),
      });
    },
  });
  const header = row(
    head('Watchlist'),
    h('div', { class: 'market-actions' }, code(options.sessions ? 'USD' : 'SIM · USD'), clear),
  );
  const headline = row(h('div', { class: 'market-quote' }, label, price), delta);
  headline.classList.add('market-headline');
  host.replaceChildren(
    header,
    headline,
    h('div', { class: 'market-plot' }, chart, row(hint(time(0)), lead, hint(time(count - 1)))),
    h(
      'div',
      { class: 'market-table' },
      entries.map((b) => b.button),
    ),
  );
  function snapshot() {
    const i = control.index;
    return {
      symbol: tickers[selected],
      hour: i + open,
      index: i,
      pinned: anchor !== null,
      anchor: anchor === null ? null : anchor + open,
      value: quotes[selected].prices[i] / 100,
      base: quotes[selected].prices[anchor ?? 0],
      ...period(i),
    };
  }
  return {
    destroy: dispose,
    snapshot,
    restoreFocus(symbol) {
      (entries[tickers.indexOf(symbol)]?.button ?? chart).focus({ preventScroll: true });
    },
    refresh(previous) {
      const { anchor, base, ...next } = snapshot();
      if (
        !next.pinned ||
        previous.value !== next.value ||
        previous.base !== base ||
        previous.index !== next.index ||
        previous.symbol !== next.symbol
      )
        emit(next);
    },
  };
}
