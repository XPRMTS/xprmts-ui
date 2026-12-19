// The same fictional closing prices and positions drive each trading example.
// Keep cash in cents, including intermediate totals.
export const quotes = [
  { symbol: 'INK', shares: 36, prices: [24, 28, 27, 29, 25, 22, 23, 28, 30], income: [8, 10, 12, 14] },
  { symbol: 'PPR', shares: 15, prices: [41, 39, 42, 41, 38, 40, 37, 35, 36], income: [21, 19, 23, 25] },
  { symbol: 'OAK', shares: 10, prices: [54, 50, 52, 53, 56, 58, 56, 59, 62], income: [42, 42, 46, 48] },
];
export const cash = 76000;
export function valuation(held, cents, market = quotes) {
  return [...market.map((q, i) => held[i] * Math.round(q.prices.at(-1) * 100)), cents];
}
export const weight = (value, total) => (total ? Math.round((1000 * value) / total) / 10 : 0) + '%';
export const usd = (cents) =>
  (cents < 0 ? '−' : '') +
  '$' +
  (Math.abs(cents) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const tickers = quotes.map((q) => q.symbol);
export const finance = [
  [
    'call-spread',
    'Call spread',
    'inspect a debit spread at expiry',
    'options / vertical / break even / payoff / strike',
  ],
  ['fx-cost', 'FX cost', 'measure a round trip in pips', 'forex / currencies / pip / bid ask / spread'],
  [
    'perp-margin',
    'Perp margin',
    'stress an isolated position',
    'crypto / perpetual / liquidation / mark / funding / leverage',
  ],
  [
    'portfolio-allocation',
    'Portfolio allocation',
    'inspect each holding',
    'weights / stocks / cash / investing',
  ],
  ['paper-order', 'Paper order', 'preview a simulated trade', 'trading / ticket / buy / sell / shares'],
  ['price-alert', 'Price alert', 'replay a price crossing', 'trigger / watchlist / stocks / alert'],
  [
    'trading-calendar',
    'Trading calendar',
    'review daily gains and losses',
    'profit / loss / P&L / journal / heatmap',
  ],
  ['dividend-income', 'Dividend income', 'trace a quarterly payout', 'dividends / portfolio / distributions'],
  ['savings-target', 'Savings target', 'plan a monthly contribution', 'goals / saving / money / budget'],
].map(([id, name, job, words]) => ({
  id,
  name,
  type: name.toLowerCase(),
  group: 'trading and planning',
  job,
  words,
}));

// Keep a common horizontal clock. The vertical scale is local to each instrument.
export function sparkline(prices) {
  const low = Math.min(...prices),
    span = Math.max(1, Math.max(...prices) - low);
  const pts = prices.map((p, i) => [
    2 + (60 * i) / Math.max(1, prices.length - 1),
    21 - ((p - low) / span) * 18,
  ]);
  return (
    '<svg aria-hidden="true" viewBox="0 0 64 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round">' +
    '<polyline points="' +
    pts.join(' ') +
    '" stroke-width="1.7"/><circle cx="' +
    pts.at(-1)[0] +
    '" cy="' +
    pts.at(-1)[1] +
    '" r="1.6" fill="currentColor"/></svg>'
  );
}
