// Keep money in the smallest displayed unit until formatting.
export function spread({ lower, upper, debit, multiplier }, spotCents) {
  const intrinsic = Math.max(0, Math.min(spotCents, upper) - lower);
  return {
    spotCents,
    pnlCents: (intrinsic - debit) * multiplier,
    maxGainCents: (upper - lower - debit) * multiplier,
    maxLossCents: debit * multiplier,
    breakEvenCents: lower + debit,
  };
}

export function roundTrip({ pair, bid, ask, precision, units }, move) {
  // bid and ask are whole tenths of a pip. Move is measured in pips.
  const scale = 10 ** precision;
  const exit = bid + move * 10;
  return {
    pair,
    units,
    entry: ask / scale,
    exit: exit / scale,
    spreadPips: (ask - bid) / 10,
    netPips: (exit - ask) / 10,
    netQuote: ((exit - ask) * units) / scale,
  };
}

export function margin({ entry, collateral, maintenanceBps, oracle, fundingBps }, mark, short) {
  const direction = short ? -1 : 1;
  const funding = direction * oracle * fundingBps;
  const equity = (collateral + direction * (mark - entry)) * 10000 - funding;
  const maintenance = mark * maintenanceBps;
  return {
    side: short ? 'short' : 'long',
    mark,
    fundingPaid: funding / 10000,
    equity: equity / 10000,
    maintenance: maintenance / 10000,
    buffer: (equity - maintenance) / 10000,
    breached: equity <= maintenance,
  };
}

export function compareCases(cases) {
  let before = 0,
    after = 0,
    regressions = 0,
    fixes = 0;
  const results = cases.map((item) => {
    const was = item.baseline === item.expected;
    const now = item.candidate === item.expected;
    if (was) before++;
    if (now) after++;
    if (was && !now) regressions++;
    if (!was && now) fixes++;
    return { ...item, outcome: was ? (now ? 'Passed' : 'Regression') : now ? 'Fixed' : 'Still failing' };
  });
  return { results, before, after, regressions, fixes };
}

export function scenarioIssue(id, data) {
  const whole = (...fields) =>
    fields.every((key) => Number.isSafeInteger(data?.[key]) && data[key] > 0 && data[key] <= 10000000);
  if (id === 'call-spread') {
    if (
      !whole('lower', 'upper', 'debit', 'multiplier') ||
      data.multiplier > 1000 ||
      data.upper - data.lower <= data.debit ||
      data.upper - data.lower > data.lower * 2
    )
      return 'Use positive whole cents, strikes up to 10 million cents, upper at most 3 times lower, debit below width and multiplier up to 1,000.';
  }
  if (id === 'fx-cost') {
    if (
      !whole('bid', 'ask', 'units', 'precision') ||
      data.ask <= data.bid ||
      data.bid <= 100 ||
      data.ask - data.bid > 100 ||
      typeof data.pair !== 'string' ||
      ![3, 5].includes(data.precision) ||
      !/^[A-Z]{3}[/][A-Z]{3}$/.test(data.pair) ||
      data.pair.slice(0, 3) === data.pair.slice(-3) ||
      (data.precision === 3) !== data.pair.endsWith('/JPY')
    )
      return 'Use a pair like EUR/USD, 5 decimals (3 for JPY), bid above 100 ticks and spread from 1 to 100 ticks. Limit units and quotes to 10 million.';
  }
  if (id === 'perp-margin') {
    if (
      !whole('entry', 'collateral', 'oracle', 'maintenanceBps') ||
      data.entry < 10 ||
      data.maintenanceBps >= 10000 ||
      !Number.isSafeInteger(data.fundingBps) ||
      Math.abs(data.fundingBps) > 1000
    )
      return 'Use whole dollars up to 10 million, entry of at least 10, maintenance of 1–9,999 bp and funding within ±1,000 bp.';
  }
  if (id === 'eval-comparison') {
    const rows = data?.cases;
    if (
      !Array.isArray(rows) ||
      !rows.length ||
      rows.length > 100 ||
      rows.some((r) =>
        ['id', 'prompt', 'expected', 'baseline', 'candidate'].some(
          (k) => typeof r?.[k] !== 'string' || !r[k].trim(),
        ),
      ) ||
      new Set(rows.map((r) => r.id)).size !== rows.length
    )
      return 'Use 1–100 complete cases with unique IDs.';
  }
}
