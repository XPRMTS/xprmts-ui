// Each column describes the same period across all series.
export function seriesData({ labels, series, unit }, allowGaps = false, signed = false) {
  const named = (text) => typeof text === 'string' && text.trim();
  if (
    !named(unit) ||
    !Array.isArray(labels) ||
    labels.length < 2 ||
    labels.length > 52 ||
    !Array.from(labels).every(named) ||
    new Set(labels).size !== labels.length
  )
    throw new TypeError('Supply a unit and 2 to 52 unique period labels');
  if (
    !Array.isArray(series) ||
    series.length < 2 ||
    series.length > 4 ||
    new Set(series.map((row) => row.name)).size !== series.length
  )
    throw new TypeError('Supply two to four distinct series');
  for (const { name, values } of series) {
    if (
      !named(name) ||
      !Array.isArray(values) ||
      values.length !== labels.length ||
      !Array.from(values).every(
        (v) => (allowGaps && v === null) || (Number.isSafeInteger(v) && v >= (signed ? -1e9 : 0) && v <= 1e9),
      )
    )
      throw new TypeError(
        signed
          ? 'Use named series and whole changes from −1 billion to 1 billion per label.'
          : 'Each series needs a name and a count from 0 to 1 billion per label',
      );
  }
  // Keep the rendered paths and totals on the same snapshot if a caller edits its arrays.
  labels = [...labels];
  series = series.map(({ name, values }) => ({ name, values: [...values] }));
  const columns = labels.map((_, i) => series.map((row) => row.values[i]));
  const totals = columns.map(sum);
  return { labels, unit, series, columns, totals, peak: Math.max(1, ...totals), count: labels.length };
}

export const sum = (values) => values.reduce((a, b) => a + b, 0);
export const ratio = (a, b) => (b ? a / b : 0);
export const percent = (a, b) => (b ? Math.round((100 * a) / b) + '%' : 'N/A');

// Hamilton allocation keeps the tiles at exactly 100, even for three equal shares.
export function squares(values) {
  const total = sum(values);
  const counts = values.map((v) => Math.floor(ratio(v * 100, total)));
  if (!total) return counts;
  const order = values
    .map((v, j) => ({ j, remainder: (v * 100) % total }))
    .sort((a, b) => b.remainder - a.remainder);
  for (const { j } of order.slice(0, 100 - sum(counts))) counts[j]++;
  return counts;
}
export function average(values, span = 3) {
  return values.map((_, j) => {
    const window = values.slice(Math.max(0, j - span + 1), j + 1);
    return sum(window) / window.length;
  });
}
export function ranks(values) {
  return values.map((v) => 1 + values.filter((other) => other > v).length);
}
export function rectangles(values) {
  let x = 0,
    y = 0,
    width = 1,
    height = 1,
    remaining = sum(values);
  const output = [];
  const order = values.map((v, j) => ({ v, j })).sort((a, b) => b.v - a.v);
  for (const { v, j } of order) {
    const share = ratio(v, remaining);
    if (width * 2 >= height) {
      const dx = width * share;
      output[j] = { x, y, width: dx, height };
      x += dx;
      width -= dx;
    } else {
      const dy = height * share;
      output[j] = { x, y, width, height: dy };
      y += dy;
      height -= dy;
    }
    remaining -= v;
  }
  return output;
}

// Center every column on the same baseline. Store boundaries in count units
// so both the stacked and ranked ribbons use the same vertical scale.
export function bands(row, sorted = false) {
  const slots = row.map((value, j) => ({ value, j }));
  if (sorted) slots.sort((a, b) => b.value - a.value);
  const result = [];
  let edge = -sum(row) / 2;
  for (const { j, value } of slots) {
    result[j] = [edge, edge + value];
    edge += value;
  }
  return result;
}

// Construct cubic controls in count space before stacking. Each thickness stays
// between its two measured values, even at zero. Limit the total the same way.
export function streamControls(columns) {
  const tangent = (a, b) => (a * b > 0 ? (2 * a * b) / (a + b) : 0);
  return columns.map((row, k) => {
    const prev = columns[k - 1] ?? row,
      next = columns[k + 1] ?? row;
    const slopes = row.map((v, j) => tangent(v - prev[j], next[j] - v));
    const total = sum(row),
      rate = sum(slopes);
    const limit = tangent(total - sum(prev), sum(next) - total);
    const scale = rate === 0 ? 1 : Math.max(0, Math.min(1, limit / rate));
    const at = (t) => bands(row.map((v, j) => v + (slopes[j] * scale * t) / 3));
    return [at(-1), bands(row), at(1)];
  });
}

// Interpolate at band crossings before clipping. Otherwise the slope changes
// when a single segment spans multiple bands.
export function fold(values, step, level) {
  const out = [];
  const add = (k, v) => out.push([k, Math.max(0, Math.min(1, v / step - level))]);
  values.forEach((v, k) => {
    const prev = values[k - 1];
    if (k && v !== prev) {
      const cuts = [level * step, (level + 1) * step];
      if (prev > v) cuts.reverse();
      for (const cut of cuts) {
        const t = (cut - prev) / (v - prev);
        if (t > 0 && t < 1) add(k - 1 + t, cut);
      }
    }
    add(k, v);
  });
  return out;
}

// Keep each dot at its measured x. Shrink the common radius only when
// coincident weeks cannot fit in the available vertical space.
export function swarm(values) {
  const peak = Math.max(1, ...values);
  const centers = values.map((v) => 14 + (308 * v) / peak);
  for (let step = 20; step >= 2; step--) {
    const points = [];
    const rows = Math.floor(72 / step);
    for (const x of centers) {
      const offsets = [0];
      for (let level = 1; level <= rows; level++) offsets.push(-level * step, level * step);
      const y = offsets.find((y) => points.every(([a, b]) => Math.hypot(a - x, b - y) >= step));
      if (y === undefined) break;
      points.push([x, y]);
    }
    if (points.length === values.length)
      return { points: points.map(([x, y]) => [x, 84 + y]), radius: step * 0.41 };
  }
  throw Error('Too many periods');
}

// Bin weekly volumes on one common scale. The upper endpoint belongs
// to the last bin, including the period with the largest value.
export function histogram(values, peak, n = 8) {
  const counts = Array(n).fill(0);
  for (const value of values) counts[Math.min(n - 1, Math.floor((value * n) / peak))]++;
  return counts;
}

export function runway(totals, i, limit) {
  const used = sum(totals.slice(0, i + 1));
  const history = totals.slice(Math.max(0, i - 2), i + 1);
  const rate = sum(history) / history.length;
  const weeks = used >= limit ? 0 : rate ? Math.ceil((limit - used) / rate) : null;
  return { used, rate, weeks };
}
