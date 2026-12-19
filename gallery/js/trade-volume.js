// Each period ends at the supplied snapshot time. Ignore unfilled orders.
export function volumeProfile({ trades } = {}) {
  if (!Array.isArray(trades) || trades.length > 10000) throw new TypeError('Supply up to 10,000 trades.');
  const levels = new Map();
  const windows = [60, 240, 1440];
  for (const trade of trades) {
    const { priceCents, units, minutesAgo, filled } = trade ?? {};
    if (
      ![priceCents, units, minutesAgo].every(Number.isSafeInteger) ||
      priceCents < 1 ||
      priceCents > 999999999 ||
      units < 1 ||
      units > 1e9 ||
      minutesAgo < 0 ||
      typeof filled !== 'boolean'
    )
      throw new TypeError('Use positive whole cents and units, a whole number of minutes and a filled flag.');
    if (!filled || minutesAgo >= 1440) continue;
    const row = levels.get(priceCents) ?? [0, 0, 0];
    windows.forEach((limit, i) => {
      if (minutesAgo < limit) row[i] += units;
    });
    levels.set(priceCents, row);
    if (levels.size > 50) throw new TypeError('Use up to 50 traded prices.');
  }
  const prices = [...levels.keys()].sort((a, b) => b - a);
  return { prices, totals: windows.map((_, i) => prices.map((p) => levels.get(p)[i])) };
}
