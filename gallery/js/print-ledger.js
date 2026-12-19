export const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
export const metrics = { salesCents: 'Sales', prints: 'Prints', orders: 'Orders' };

export function ledgerIssue(rows) {
  if (!Array.isArray(rows) || !rows.length || rows.length > 500) return 'Use 1 to 500 order rows.';
  const ids = new Set();
  for (const row of rows) {
    if (!days.includes(row?.day)) return 'Use Mon, Tue, Wed, Thu or Fri for each day.';
    if (typeof row.id !== 'string' || !row.id.trim() || row.id.length > 64 || ids.has(row.id.trim()))
      return 'Give each order a unique ID of up to 64 characters.';
    ids.add(row.id.trim());
    if (
      !Number.isSafeInteger(row.prints) ||
      row.prints < 0 ||
      row.prints > 10000 ||
      !Number.isSafeInteger(row.unitCents) ||
      row.unitCents < 0 ||
      row.unitCents > 10000000
    )
      return 'Use whole numbers from 0 to 10,000 for prints and 0 to 10,000,000 for unitCents.';
  }
}

export function ledger(rows) {
  return days.map((day) => {
    const orders = rows.filter((r) => r.day === day);
    return {
      day,
      rows: orders,
      orders: orders.length,
      prints: orders.reduce((n, r) => n + r.prints, 0),
      salesCents: orders.reduce((n, r) => n + r.prints * r.unitCents, 0),
    };
  });
}

const weekdays = /\b(mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:rs?(?:day)?)?|fri(?:day)?)\b/g;
const words = {
  salesCents: /\b(sales?|revenue|earned|income|money|gross)\b/,
  prints: /\b(prints?|units?|copies)\b/,
  orders: /\borders?\b/,
};
const help = 'Ask for sales, orders or prints. Try “Sales this week”.';

export function parseQuestion(text, current) {
  const q = text
    .trim()
    .toLowerCase()
    .replace(/\bhow much (?:did we |did i )?(?:make|sell|earn)\b/g, 'sales')
    .replace(/\bcompared (?:to|with)\b/g, 'vs');
  const metrics = Object.keys(words).filter((key) => words[key].test(q));
  const named = [...q.matchAll(weekdays)].map((m) =>
    days.find((day) => day.toLowerCase() === m[1].slice(0, 3)),
  );
  let rest = q.replace(weekdays, ' ');
  for (const key of metrics) rest = rest.replace(new RegExp(words[key], 'g'), ' ');
  function take(pattern) {
    const before = rest;
    rest = rest.replace(pattern, ' ');
    return before !== rest;
  }
  const week = take(/\b(week|weekly|all)\b/g);
  const average = take(/\b(average|avg|mean|per day)\b/g);
  const best = take(/\b(most|best|top|highest|peak|biggest|max)\b/g);
  const least = take(/\b(least|worst|lowest|fewest|slowest|min)\b/g);
  const compare = take(/\b(vs|versus|compare|difference|more|less)\b/g);
  const range = take(/\b(to|through|until|between)\b|[–-]/g);
  const pair = take(/\band\b|\+/g);
  if (/\b(sat(urday)?|sun(day)?|weekend|today|yesterday|month|year|last|next)\b/.test(q))
    return { error: 'This ledger covers Mon to Fri of one week.' };
  if (metrics.length > 1) return { error: 'Ask about one metric at a time.' };
  rest = rest
    .trim()
    .replace(
      /\b(a|an|the|which|on|in|for|from|by|of|this|our|my|we|i|me|what|were|was|is|are|did|had|have|get|make|sell|sold|than|how|many|much|day|days|daily|each|total|sum|show|tell|please|give|count|number|recorded|reported)\b/g,
      ' ',
    );
  if (rest.replace(/[\s,.?!+–-]/g, '')) return { error: help };
  if (!metrics.length && !named.length && !average && !best && !least && !week) return { error: help };
  if ([average, best, least].filter(Boolean).length > 1 || (compare && (average || best || least)))
    return { error: 'Choose a daily average, a high, a low or two days to compare.' };
  const metric = metrics[0] || current.metric;
  if (named.length > 2 || (named.length === 2 && named[0] === named[1]) || (compare && named.length !== 2))
    return { error: 'Compare two different days, like “Tue vs Wed”.' };
  if (range && named.length !== 2) return { error: 'Use a range like “Mon to Wed”.' };
  if (named.length === 2 && (compare || (!range && !pair))) {
    if (!compare) return { error: 'Try “Tue vs Wed” to compare or “Tue to Wed” to add both days.' };
    return { metric, op: 'compare', days: named };
  }
  if (named.length === 2 && range && days.indexOf(named[0]) > days.indexOf(named[1]))
    return { error: 'Put the earlier day first in a range.' };
  if (!named.length && !week && !average && !best && !least && current.op === 'compare')
    return { metric, op: 'compare', days: current.days };
  const op = average ? 'average' : best ? 'max' : least ? 'min' : 'total';
  const scope =
    named.length === 2 && range
      ? days.slice(days.indexOf(named[0]), days.indexOf(named[1]) + 1)
      : named.length
        ? named
        : week || op !== 'total'
          ? days
          : current.days;
  return {
    metric,
    op,
    days: scope,
    pair: (named.length === 2 && !range) || (!week && !named.length && op === 'total' && current.pair),
  };
}

export function answer(data, query) {
  const { op, metric } = query;
  const scope = query.days.map((day) => data.find((d) => d.day === day));
  const known = scope.filter((d) => d.orders);
  const missing = scope.filter((d) => !d.orders);
  const values = known.map((d) => d[metric]);
  const total = values.reduce((a, b) => a + b, 0);
  let value = null;
  if (known.length) {
    if (op === 'compare') value = missing.length ? null : values[0] - values[1];
    else if (op === 'average')
      value =
        Math.round((total * (metric === 'salesCents' ? 1 : 100)) / known.length) /
        (metric === 'salesCents' ? 1 : 100);
    else if (op === 'max') value = Math.max(...values);
    else if (op === 'min') value = Math.min(...values);
    else value = total;
  }
  const marks = op === 'max' || op === 'min' ? known.filter((d) => d[metric] === value) : known;
  return { scope, known, missing, marks, value, total, rows: scope.flatMap((d) => d.rows) };
}
