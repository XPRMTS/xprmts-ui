function valid(rule, v) {
  if (rule.endsWith('?')) return v === undefined || valid(rule.slice(0, -1), v);
  switch (rule) {
    case 'flag':
      return typeof v === 'boolean';
    case 'count':
      return Number.isSafeInteger(v) && v >= 0 && v <= 1000000;
    case 'day':
      return Number.isInteger(v) && v >= 7 && v <= 13;
    case 'zone':
      if (typeof v !== 'string' || v.length > 60) return false;
      try {
        return !!new Intl.DateTimeFormat('en', { timeZone: v });
      } catch {
        return false;
      }
    case 'dates':
      return (
        Array.isArray(v) &&
        [0, 3].includes(v.length) &&
        v.every(
          (s, i) =>
            typeof s === 'string' &&
            Number.isFinite(Date.parse(s)) &&
            new Date(s).toISOString() === s &&
            (!i || v[i - 1] < s),
        )
      );
    case 'matrix':
      return Array.isArray(v) && v.length === 6 && v.every((x) => typeof x === 'boolean');
    case 'tools':
    case 'threads':
      return (
        Array.isArray(v) &&
        new Set(v).size === v.length &&
        v.every((x) => valid(rule === 'tools' ? 'Calendar|File store|Mail' : 'Lou|Ari|Kit', x))
      );
    default:
      return rule.split('|').some((x) => v === (x === 'null' ? null : x));
  }
}
export function accepts(value) {
  return (
    !!value &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.keys(value).length > 0 &&
    Object.keys(value).every((k) => Object.hasOwn(fields, k)) &&
    Object.entries(fields).every(([k, r]) => valid(r, value[k]))
  );
}
export function project(detail) {
  const record = Object.fromEntries(
    Object.keys(fields)
      .filter((key) => Object.hasOwn(detail, key))
      .map((key) => [key, detail[key]]),
  );
  if (!accepts(record)) throw Error('Unexpected event fields');
  return structuredClone(record);
}
