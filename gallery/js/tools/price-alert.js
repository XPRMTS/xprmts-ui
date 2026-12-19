import { action } from '../studio-action.js';
import { h, still, T } from '../../pieces/core.js';
import { studio, select, row, head, state, code, rail, stepper } from '../studio.js';
import { key, press } from '../specimen.js';
import { quotes, usd, tickers } from '../finance.js';
import { alertJSON, alertScript, sampleAlert } from '../recipes.js';
import { firstCrossing, priceRange, sessionError } from '../alert-session.js';

export const id = 'price-alert',
  name = 'Price alert',
  about = 'Replay a price crossing';
export const use =
  'Drag the line to a price and choose a direction. Replay stops at the first hourly price that reaches or passes the line from the other side. This local simulation sends no notifications.';
export const keys = [
  ['Up or Down', 'Adjust the trigger price.'],
  ['Home or End', 'Move to the lowest or highest price.'],
  ['Enter or Space', 'Select a direction or replay the session.'],
];
export const connect = alertScript();
export const settings = (t) => [select(t, 'mode', 'Start', 'ink', tickers, 'Choose the opening view.')];

const falling = {
  session: { symbol: 'PPR', openHour: 12, pricesCents: [4195, 4320, 4210, 3980, 3875, 4110] },
  thresholdCents: 4000,
  direction: 'below',
};
const flat = {
  session: { symbol: 'OAK', openHour: 7, pricesCents: [6200, 6200, 6200, 6200, 6200] },
  thresholdCents: 6200,
  direction: 'above',
};
export const variants = [
  ['First of two crossings', { ...sampleAlert, showResult: true }],
  ['Below the line', { ...falling, showResult: true }],
  ['Flat session', { ...flat, showResult: true }],
];
export const dataExample = {
  samples: [sampleAlert, falling, flat],
  label: 'Session JSON',
  nextLabel: 'Next session',
  noun: 'session',
  rows: 15,
  format: alertJSON,
  hint: 'Change an hourly price in cents or drag the trigger. TST reaches $28 twice. The first crossing is at 13:00.',
  prompt: 'Replay the session to see the first crossing.',
  script: alertScript,
  saveScript: (data) => alertScript(data, false),
  validate: sessionError,
  options: (data, onSelection) => ({ ...data, onSelection }),
};

const time = (hour) => String(hour).padStart(2, '0') + ':00';
const presets = quotes.map(({ symbol, prices }) => ({
  symbol,
  openHour: 9,
  pricesCents: prices.map((p) => p * 100),
}));
const x = (index, last) => 10 + (260 * index) / last;
const y = (price, low, high) => 128 - ((price - low) / (high - low)) * 112;

function plot(chart, prices, low, high) {
  const points = prices.map((p, i) => [x(i, prices.length - 1), y(p, low, high)]);
  chart.innerHTML = `<svg viewBox="0 0 304 144" fill="none">
    <path class="alert-grid" d="M10 16H270M10 44H270M10 72H270M10 100H270M10 128H270"/>
    <g class="alert-base">
      <polyline points="${points.join(' ')}"/>
      ${points.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.8"/>`).join('')}
    </g>
    <polyline class="alert-trace" pathLength="1"/>
    <g class="alert-level"><path class="alert-target" d="M5 0H286"/>
      <circle class="alert-grip" cx="291" r="11" fill="var(--text)"/>
      <path d="M287 -2h8m-8 4h8" stroke="var(--surface)" stroke-width="1.5" stroke-linecap="round"/>
    </g>
    <g class="alert-pin"></g>
    <circle class="alert-probe" r="5" visibility="hidden"/>
  </svg>`;
  const find = (selector) => chart.querySelector(selector);
  const level = find('.alert-level'),
    probe = find('.alert-probe');
  const trace = find('.alert-trace'),
    pin = find('.alert-pin');
  return {
    inspect(index) {
      probe.setAttribute('visibility', index === null ? 'hidden' : 'visible');
      if (index === null) return;
      const [left, top] = points[index];
      probe.setAttribute('cx', left);
      probe.setAttribute('cy', top);
      return { left, top };
    },
    level(price, direction) {
      const top = y(price, low, high);
      level.setAttribute('transform', 'translate(0 ' + top + ')');
      chart.style.setProperty('--level', (top / 144) * 100 + '%');
      chart.classList.toggle('falling', direction === 'below');
      pin.replaceChildren();
      trace.removeAttribute('points');
      chart.classList.remove('played');
    },
    trace(at) {
      chart.classList.add('played');
      trace.setAttribute('points', points.slice(0, at < 0 ? points.length : at + 1).join(' '));
      return trace;
    },
    mark(at) {
      const [x, y] = points[at];
      pin.innerHTML = `<path d="M${x} ${y}V140"/>
        <circle cx="${x}" cy="${y}" r="11" fill="var(--link)" opacity=".2"/>
        <circle class="alert-result" cx="${x}" cy="${y}" r="5"/>`;
    },
  };
}

export function mount(host, pictures, options = {}) {
  const { emit, number, dispose, onClose } = studio(host, id, 'pricealertchange');
  let session, index, direction, unit, line, animation, onSelection, custom;
  const track = rail('Trigger price', 0, 1, changePrice);
  track.setAttribute('aria-orientation', 'vertical');
  const price = h('strong', { class: 'fin-price' }),
    note = state(''),
    bounds = row();
  const chart = h('div', { class: 'alert-chart', 'aria-hidden': true });
  const quote = h('span', { class: 'alert-quote', 'aria-hidden': true, hidden: true });
  const graph = h('div', { class: 'alert-path' }, chart, track, quote);
  bounds.classList.add('alert-hours');
  const error = h('span', { class: 'st-sub', role: 'alert', hidden: true });
  const symbol = head('');
  const market = stepper(symbol, 'Previous symbol', 'Next symbol', (step) => {
    const next = (index + step + presets.length) % presets.length;
    updateOptions({ mode: tickers[next].toLowerCase(), direction });
    const el = host.getRootNode().host;
    if (el?.hasAttribute('data-canvas'))
      el.dispatchEvent(new CustomEvent('xpui-pick', { bubbles: true, detail: tickers[next] }));
  });
  const directions = ['above', 'below'].map((value, i) =>
    key(
      i ? 'Falls to' : 'Rises to',
      i ? '↘ Falls' : '↗ Rises',
      () => {
        if (direction === value) return;
        direction = value;
        setDirection(unit === 1 ? +track.value : undefined);
        onSelection?.(selection());
      },
      'ai-command',
    ),
  );
  const replay = action(onClose, ['Replay session', 'Replay again'], () => play());
  host.replaceChildren(
    market,
    row(price, h('div', { class: 'alert-direction' }, directions)),
    graph,
    bounds,
    note,
    replay,
    error,
  );

  function cancel() {
    animation?.cancel();
    animation = undefined;
  }
  onClose(cancel);

  function resetTrace(dragging = false) {
    cancel();
    quote.hidden = true;
    line.inspect(null);
    const cents = +track.value * unit;
    const amount = usd(cents);
    if (amount !== track.getAttribute('aria-valuetext')) price.classList.toggle('alert-direct', dragging);
    price.classList.toggle('alert-long', amount.length > 9);
    number(price, amount);
    track.setAttribute('aria-valuetext', amount);
    line.level(cents, direction);
    note.textContent = 'Drag the line · Simulated session';
    replay.say('Replay session');
  }

  function selection() {
    const source = custom ? { session } : { mode: tickers[index].toLowerCase() };
    return { ...source, thresholdCents: +track.value * unit, direction };
  }

  function changePrice() {
    resetTrace();
    onSelection?.(selection());
  }

  function setDirection(threshold) {
    const below = direction === 'below';
    directions.forEach((button, i) => press(button, i === Number(below)));
    const opening = session.pricesCents[0];
    const offset = Math.min(100, Math.ceil(((track.max - track.min) * unit) / 2));
    track.value = (threshold ?? opening + (below ? -offset : offset)) / unit;
    resetTrace();
  }

  function updateOptions(next) {
    const selected = Math.max(
      0,
      tickers.findIndex((t) => t.toLowerCase() === next.mode),
    );
    const source = next.session === undefined ? presets[selected] : next.session;
    const message = sessionError({ ...next, session: source });
    if (message) {
      if (!session) updateOptions({});
      error.textContent = message;
      error.hidden = false;
      return;
    }
    error.hidden = true;
    error.textContent = '';
    index = selected;
    session = { symbol: source.symbol, openHour: source.openHour, pricesCents: [...source.pricesCents] };
    const { openHour, pricesCents: prices } = session;
    custom = next.session !== undefined;
    onSelection = typeof next.onSelection === 'function' ? next.onSelection : null;
    direction = next.direction ?? 'above';
    // Preserve the whole-dollar steps of the original presets.
    unit = custom || (next.thresholdCents ?? 0) % 100 !== 0 ? 1 : 100;
    symbol.textContent = session.symbol + ' alert';
    for (const button of market.querySelectorAll('button')) button.hidden = custom;
    market.classList.toggle('alert-custom', custom);
    const [low, high] = priceRange(prices);
    track.min = low / unit;
    track.max = high / unit;
    line = plot(chart, prices, low, high);
    const last = prices.length - 1;
    const ticks = last > 1 ? [0, Math.floor(last / 2), last] : [0, last];
    bounds.replaceChildren(
      ...ticks.map((i) => {
        const label = code(time(openHour + i));
        label.style.left = (x(i, last) / 304) * 100 + '%';
        return label;
      }),
    );
    track.setAttribute(
      'aria-description',
      prices.map((p, i) => time(openHour + i) + ' ' + usd(p)).join(', '),
    );
    setDirection(next.thresholdCents);
    if (next.showResult) play(true);
  }

  function showQuote(text, left, top) {
    quote.hidden = false;
    quote.textContent = text;
    const pad = text.length > 18 ? '8em' : '6em';
    quote.style.left = 'clamp(' + pad + ', ' + (left / 304) * 100 + '%, 100% - ' + pad + ')';
    quote.style.top = (top / 144) * 100 + '%';
    quote.classList.toggle('under', top < 65);
  }

  function inspect(e) {
    if (e.pointerType !== 'mouse' || animation) return;
    const frame = chart.getBoundingClientRect();
    const cursor = ((e.clientX - frame.left) / frame.width) * 304;
    const { pricesCents, openHour } = session;
    const last = pricesCents.length - 1;
    const index = Math.min(last, Math.max(0, Math.round(((cursor - 10) / 260) * last)));
    quote.hidden = cursor > 280;
    if (quote.hidden) return line.inspect(null);
    const { left, top } = line.inspect(index);
    showQuote(time(openHour + index) + ' · ' + usd(pricesCents[index]), left, top);
  }

  function move(e) {
    const frame = chart.getBoundingClientRect();
    const ratio = (128 - ((e.clientY - frame.top) * 144) / frame.height) / 112;
    const previous = track.value;
    track.value = Math.round(+track.min + ratio * (track.max - track.min));
    if (previous !== track.value) resetTrace(true);
    const title = (direction === 'above' ? '↗ ' : '↘ ') + usd(track.value * unit);
    showQuote(title, 232, y(+track.value, +track.min, +track.max));
  }
  graph.onpointerdown = (e) => {
    if (e.button !== 0 || !e.isPrimary) return;
    e.preventDefault();
    quote.hidden = true;
    line.inspect(null);
    track.focus({ preventScroll: true });
    graph.setPointerCapture(e.pointerId);
    move(e);
  };
  graph.onpointermove = (e) => (graph.hasPointerCapture(e.pointerId) ? move(e) : inspect(e));
  graph.onlostpointercapture = () => {
    quote.hidden = true;
    onSelection?.(selection());
  };
  graph.onpointerleave = () => {
    quote.hidden = true;
    line.inspect(null);
  };

  function play(preview = false) {
    resetTrace();
    const { symbol, pricesCents: prices, openHour } = session;
    const thresholdCents = +track.value * unit;
    const at = firstCrossing(prices, thresholdCents, direction);
    const trace = line.trace(at);
    function finish() {
      const hour = at < 0 ? null : openHour + at;
      if (at >= 0) line.mark(at);
      note.textContent =
        hour === null ? 'No crossing this session.' : 'Triggered at ' + time(hour) + ' · ' + usd(prices[at]);
      replay.say('Replay again');
      if (!preview) emit({ symbol, thresholdCents, direction, hour });
    }
    if (preview || still.matches) return finish();
    note.textContent = 'Replaying ' + symbol + '…';
    const run = trace.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], {
      duration: T(520),
      easing: 'ease-out',
    });
    animation = run;
    run.onfinish = () => {
      if (animation !== run) return;
      animation = undefined;
      finish();
    };
  }

  updateOptions(options);
  return { destroy: dispose, updateOptions, saveScript: () => alertScript(selection(), false) };
}
