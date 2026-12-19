const cents = (value) => Number.isSafeInteger(value) && value >= 0 && value <= 999999999;

export function priceRange(prices) {
  const low = Math.min(...prices),
    high = Math.max(...prices);
  return low === high ? [Math.max(0, low - 100), Math.min(999999999, high + 100)] : [low, high];
}

export function sessionError(options) {
  const { session, direction = 'above', thresholdCents } = options ?? {};
  const { symbol, openHour, pricesCents } = session ?? {};
  if (typeof symbol !== 'string' || !/^[\w.\-/$:]{1,16}$/.test(symbol))
    return 'Give the session a symbol of 1 to 16 characters, such as TST.';
  if (!Number.isInteger(openHour) || openHour < 0 || openHour > 23)
    return 'Use a whole opening hour from 0 to 23.';
  if (!Array.isArray(pricesCents) || pricesCents.length < 2 || pricesCents.length > 24)
    return 'Supply 2 to 24 hourly prices in pricesCents.';
  if (openHour + pricesCents.length > 24) return 'Keep all prices on the same day, through 23:00.';
  for (const price of pricesCents) {
    if (!cents(price)) return 'Use whole cents from 0 to 999999999 for each price.';
  }
  if (direction !== 'above' && direction !== 'below') return 'Use "above" or "below" for direction.';
  if (thresholdCents !== undefined) {
    const [low, high] = priceRange(pricesCents);
    if (!cents(thresholdCents) || thresholdCents < low || thresholdCents > high)
      return 'Set thresholdCents to a whole number from ' + low + ' to ' + high + '.';
  }
}

export function firstCrossing(prices, threshold, direction) {
  return prices.findIndex(
    (price, i) =>
      i > 0 &&
      (direction === 'above'
        ? prices[i - 1] < threshold && price >= threshold
        : prices[i - 1] > threshold && price <= threshold),
  );
}
