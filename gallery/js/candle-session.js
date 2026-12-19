import { sessionError } from './alert-session.js';

export function candleError(data) {
  const invalid = sessionError({ session: data?.session });
  if (invalid) return invalid;
  const {
    session: { pricesCents, rangesCents },
    pinIndex,
  } = data;
  if (
    pinIndex !== undefined &&
    (!Number.isInteger(pinIndex) || pinIndex < 0 || pinIndex >= pricesCents.length)
  )
    return 'Use a pinIndex from 0 to ' + (pricesCents.length - 1) + '.';
  if (rangesCents === undefined) return;
  if (!Array.isArray(rangesCents) || rangesCents.length !== pricesCents.length)
    return 'Give each close an [open, high, low] range or omit rangesCents.';
  for (const [i, range] of rangesCents.entries()) {
    if (
      !Array.isArray(range) ||
      range.length !== 3 ||
      !range.every((v) => Number.isInteger(v) && v >= 0 && v <= 999999999)
    )
      return 'Use three whole cent amounts for range ' + (i + 1) + '.';
    const [open, high, low] = range;
    if (low > Math.min(open, pricesCents[i]) || high < Math.max(open, pricesCents[i]))
      return 'The high and low must include both open and close in range ' + (i + 1) + '.';
  }
}

export function readings({ pricesCents, rangesCents }) {
  return pricesCents.map((closeCents, i) => {
    const [openCents = null, highCents = null, lowCents = null] = rangesCents?.[i] ?? [];
    return { openCents, highCents, lowCents, closeCents };
  });
}
