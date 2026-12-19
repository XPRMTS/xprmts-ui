const scale = 100000000n;
const maxRows = 100;

function ticks(value, field) {
  let text = typeof value === 'string' ? value.trim() : '';
  if (typeof value === 'number' && Number.isFinite(value)) {
    text = value.toFixed(8);
    if (Number(text) !== value) text = '';
  }
  if (!/^\d{1,15}(?:\.\d{1,8})?$/.test(text) || Number(text) <= 0)
    throw Error(field + ' must be positive with up to 8 decimal places.');
  const [whole, fraction = ''] = text.split('.');
  return BigInt(whole) * scale + BigInt(fraction.padEnd(8, '0'));
}

function decimal(value) {
  const digits = String(value).padStart(9, '0');
  const fraction = digits.slice(-8).replace(/0+$/, '');
  return digits.slice(0, -8) + (fraction ? '.' + fraction : '');
}

// Event quantities are numbers. Reject totals that cannot round-trip at the input precision.
function quantity(value) {
  const number = Number(decimal(value));
  if (number >= 1e15 || ticks(number, 'Total') !== value)
    throw Error('Reduce the size or precision of the quantities.');
  return number;
}

function levels(rows, side) {
  if (!Array.isArray(rows)) throw Error('Supply both bids and asks. Use [] for an empty side.');
  if (rows.length > maxRows) throw Error('Supply up to ' + maxRows + ' rows per side.');
  const merged = new Map();
  rows.forEach((row, i) => {
    const field = (side ? 'Ask ' : 'Bid ') + (i + 1);
    const [price, size] = Array.isArray(row) ? row : [row?.price, row?.size];
    const p = ticks(price, field + ' price');
    const v = ticks(size, field + ' size');
    merged.set(p, (merged.get(p) ?? 0n) + v);
  });
  let total = 0n,
    notional = 0n;
  return [...merged]
    .sort(([a], [b]) => Number(side ? a - b : b - a))
    .map(([price, size], index) => {
      total += size;
      notional += size * price;
      return {
        side,
        index,
        key: side + '/' + price,
        price,
        average: decimal((notional + total / 2n) / total),
        volume: quantity(size),
        cumulative: quantity(total),
        sizeText: decimal(size),
        totalText: decimal(total),
      };
    });
}

export function snapshot(data) {
  if (data?.status === 'loading') return { message: 'Waiting for quotes…' };
  if (data?.status === 'error') return { message: 'Quotes unavailable. Check the feed.', error: true };
  try {
    if (data?.status != null && data.status !== 'ready')
      throw Error('Use ready, loading or error for status.');
    const [bids, asks] = [levels(data?.bids, 0), levels(data?.asks, 1)];
    const all = [...bids, ...asks];
    if (!all.length) return { message: 'No open orders' };
    const spread = bids.length && asks.length ? asks[0].price - bids[0].price : null;
    if (spread !== null && spread <= 0n) throw Error('The highest bid must be below the lowest ask.');
    const places = Math.max(...all.map((row) => decimal(row.price).split('.')[1]?.length || 0));
    const dollars = (value) => {
      const [whole, fraction = ''] = decimal(value).split('.');
      return '$' + whole + (places ? '.' + fraction.padEnd(Math.max(2, places), '0') : '');
    };
    for (const row of all) row.price = dollars(row.price);
    return {
      sides: [bids, asks],
      spread: spread === null ? 'No spread' : dollars(spread) + ' spread',
      maxSize: Math.max(...all.map((row) => row.volume)),
      maxDepth: Math.max(...all.map((row) => row.cumulative)),
    };
  } catch (error) {
    return { message: error.message, error: true };
  }
}
