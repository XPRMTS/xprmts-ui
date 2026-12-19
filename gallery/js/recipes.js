// The guide and the downloaded HTML expose the same DOM events.
export const chatRecipe = `const chat = document.querySelector('#chat');
chat.addEventListener('agentrequest', ({ detail }) => {
  const { text, model, effort, signal } = detail;
  async function* reply() {
    const words = text.trim().split(/\\s+/).filter(Boolean);
    yield model + ' · ' + effort + ' · ';
    if (!signal.aborted) yield words.length + ' words';
  }
  detail.respondWith(reply());
});`;
export const orderRecipe = `const ticket = document.querySelector('#paper-order');
ticket.addEventListener('paperorderchange', ({ detail }) => {
  const { side, shares, symbol, cashCents } = detail;
  const cash = (cashCents / 100).toFixed(2);
  console.log(side, shares, symbol, 'Cash $' + cash);
});`;

export const openingBook = {
  bids: [
    [29.98, 48],
    [29.95, 72],
    [29.9, 35],
  ],
  asks: [
    [30.01, 36],
    [30.05, 81],
    [30.1, 56],
  ],
};

export function bookScript({ bids, asks, status } = openingBook) {
  const pairs = (rows) => rows.map((row) => (Array.isArray(row) ? row.slice(0, 2) : [row.price, row.size]));
  const data =
    status && status !== 'ready'
      ? JSON.stringify({ status })
      : `{\n  "bids": ${JSON.stringify(pairs(bids))},\n  "asks": ${JSON.stringify(pairs(asks))}\n}`;
  return `<script type="module">
await customElements.whenDefined('xpui-order-book')
const book = document.getElementById('order-book')
book.configure(${data.replaceAll('<', '\\u003c')})
book.addEventListener('orderbookchange', event => {
  console.log(event.detail)
})
</script>`;
}

export const deliveries = {
  origin: { city: 'Brooklyn', lon: -73.94, lat: 40.68 },
  cities: [
    { city: 'Lisbon', lon: -9.14, lat: 38.72, orders: 16 },
    { city: 'Dublin', lon: -6.26, lat: 53.35, orders: 9 },
    { city: 'Chicago', lon: -87.63, lat: 41.88, orders: 5 },
  ],
};

export function globeScript({ origin, cities } = deliveries) {
  const json = JSON.stringify({ origin, cities }, null, 2).replaceAll('<', '\\u003c');
  return `<script type="module">
await customElements.whenDefined('xpui-globe')
const globe = document.getElementById('globe')
globe.configure(${json})
globe.addEventListener('globechange', ({detail}) => {
  console.log(detail.city, detail.orders, detail.total)
})
</script>`;
}

export const sampleAlert = {
  session: {
    symbol: 'TST',
    openHour: 9,
    pricesCents: [2400, 2200, 2600, 2700, 2800, 2900, 2600, 2800, 3000],
  },
  thresholdCents: 2800,
  direction: 'above',
};

export function alertJSON({ session, mode, thresholdCents, direction }) {
  const data = JSON.stringify({ thresholdCents, direction, session, mode }, null, 2);
  return data.replace(/\[[\d,\s]+\]/g, (prices) => prices.replace(/\s+/g, '').replaceAll(',', ', '));
}

export function alertScript(options = sampleAlert, withLog = true) {
  const data = alertJSON(options).replaceAll('<', '\\u003c');
  const setup = `<script type="module">
await customElements.whenDefined('xpui-price-alert')
const chart = document.getElementById('price-alert')
chart.configure(${data})`;
  if (!withLog) return setup + '\n</script>';
  return `${setup}
const log = document.createElement('output')
log.style.display = 'block'
log.style.marginBlock = '1rem'
chart.after(log)
chart.addEventListener('pricealertchange', ({detail}) => {
  const {symbol, hour} = detail
  const result = hour === null ? 'No crossing' : 'First crossing at ' + String(hour).padStart(2, '0') + ':00'
  log.textContent = symbol + ' · ' + result
})
</script>`;
}

export const sampleCandle = { session: sampleAlert.session };

export function candleJSON({ session, pinIndex, mode }) {
  return JSON.stringify({ session, pinIndex, mode }, null, 2).replace(/\[[\d,\s]+\]/g, (prices) =>
    prices.replace(/\s+/g, '').replaceAll(',', ', '),
  );
}

export function candleScript(options = sampleCandle, withLog = true) {
  const data = candleJSON(options).replaceAll('<', '\\u003c');
  const setup = `<script type="module">
await customElements.whenDefined('xpui-candlestick-chart')
const chart = document.getElementById('candlestick-chart')
chart.configure(${data})`;
  if (!withLog) return setup + '\n</script>';
  return `${setup}
const log = document.createElement('output')
chart.after(log)
chart.addEventListener('candlestickchartchange', ({detail}) => {
  const {symbol, hour, closeCents, pinned} = detail
  log.textContent = pinned ? symbol + ' · ' + String(hour).padStart(2, '0') +
    ':00 · $' + (closeCents / 100).toFixed(2) : 'Pin cleared'
})
</script>`;
}

export const sampleMarket = {
  sessions: [
    sampleAlert.session,
    { symbol: 'FLAT', openHour: 9, pricesCents: [2000, 2000, 2000, 2000, 2000, 2000, 2000, 2000, 2000] },
  ],
};

export function marketScript({ sessions } = sampleMarket) {
  const data = JSON.stringify(sessions, null, 2)
    .replaceAll('<', '\\u003c')
    .replace(/\[[\d,\s]+\]/g, (prices) => prices.replace(/\s+/g, '').replaceAll(',', ', '));
  return `<script type="module">
await customElements.whenDefined('xpui-market-screen')
const market = document.getElementById('market-screen')
market.configure({sessions: ${data}})
market.addEventListener('marketscreenchange', ({detail}) => {
  console.log(detail.symbol ?? detail.selection, detail.hour, detail.value)
})
</script>`;
}
