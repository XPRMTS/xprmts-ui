function locationError(point, label) {
  if (typeof point?.city !== 'string' || !point.city.trim()) return label + ' needs a city name.';
  if (!Number.isFinite(point.lon) || Math.abs(point.lon) > 180)
    return label + ' needs longitude from −180 to 180.';
  if (!Number.isFinite(point.lat) || Math.abs(point.lat) > 90)
    return label + ' needs latitude from −90 to 90.';
}

export function routeError(data) {
  if (!Array.isArray(data?.cities)) return 'Supply an array of cities.';
  if (data.origin !== undefined) {
    const error = locationError(data.origin, 'The origin');
    if (error) return error;
  }
  let total = 0;
  const names = new Set();
  for (const [i, point] of data.cities.entries()) {
    const error = locationError(point, 'Destination ' + (i + 1));
    if (error) return error;
    if (names.has(point.city.trim())) return 'Use a different name for each destination.';
    names.add(point.city.trim());
    if (!Number.isSafeInteger(point.orders) || point.orders < 0)
      return 'Use a whole number of orders, starting at zero.';
    total += point.orders;
    if (!Number.isSafeInteger(total)) return 'The order total exceeds the safe integer range.';
  }
  return '';
}

// Normalized chords follow the shortest arc, including across the date line.
export function arc(from, to) {
  const points = [];
  for (let i = 0; i <= 64; i++) {
    const p = from.map((n, j) => n + ((to[j] - n) * i) / 64);
    const length = Math.hypot(...p);
    if (length < 1e-8) return [];
    points.push(p.map((n) => n / length));
  }
  return points;
}
