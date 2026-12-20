// Each standalone download imports only its own check.
const whole = (n, max, min = 0) => Number.isSafeInteger(n) && n >= min && n <= max;
const list = (items, min, max, test) =>
  Array.isArray(items) && whole(items.length, max, min) && Array.from(items).every(test);
const name = (value, max = 16) => typeof value === 'string' && value.trim() && value.length <= max;
const distinct = (values) => new Set(values.map((s) => s.trim().toLowerCase())).size === values.length;
const series = (values, length, max) => list(values, length, length, (n) => whole(n, max));
const named = (items, max, test, length = 16) =>
  list(items, 1, max, (row) => name(row?.name, length) && test(row)) &&
  distinct(items.map((row) => row.name));

function dateIssue(start) {
  const date = typeof start === 'string' && /^[1-9]\d{3}-\d\d-\d\d$/.test(start) ? Date.parse(start) : NaN;
  if (!Number.isFinite(date) || new Date(date).toISOString().slice(0, 10) !== start)
    return 'Use an existing date from year 1000 to 9999 in YYYY-MM-DD format.';
}

export function uptime({start, services}) {
  const error = dateIssue(start);
  if (error) return error;
  if (!named(services, 3, () => true, 24))
    return 'Supply 1–3 unique service names, each 1–24 characters.';
  const days = services[0].minutes?.length;
  if (!whole(days, 31, 1) || !services.every(row =>
    list(row.minutes, days, days, n => n === null || whole(n, 1440))))
    return 'Give each service the same 1–31 days. Use 0–1440 whole minutes down per day or null for no report.';
  if (Date.parse(start) + (days - 1) * 86400000 > Date.UTC(9999, 11, 31))
    return 'End the history before year 10000.';
}

export function activity({start, counts, unit}) {
  const error = dateIssue(start);
  if (error) return error;
  if (!name(unit, 16)) return 'Use a unit label of 1–16 characters.';
  if (!list(counts, 1, 1096, n => n === null || whole(n, 9999999)))
    return 'Supply 1–1,096 daily counts from 0 to 9,999,999. Use null for a missing report.';
  if (Date.parse(start) + (counts.length - 1) * 86400000 > Date.UTC(9999, 11, 31))
    return 'End the calendar before year 10000.';
}

export function inventory({ items }) {
  if (!named(items, 50, (r) => whole(r.copies, 999), 36))
    return 'Use 1–50 unique item names up to 36 characters and 0–999 copies per item.';
}
export function savings({ goals }) {
  if (
    !named(
      goals,
      3,
      (g) =>
        whole(g.targetCents, 100000000, 1) &&
        whole(g.savedCents, g.targetCents) &&
        whole(g.monthlyCents, 100000, 5000),
      10,
    )
  )
    return 'Use 1–3 unique goal names up to 10 characters. In whole cents, set a positive target up to 100,000,000, savings up to the target and a monthly deposit from 5,000 to 100,000.';
}
export function expenses({ runs, costs }) {
  if (
    !list(runs, 2, 2, (r) => name(r, 12)) ||
    !distinct(runs) ||
    !named(costs, 12, (r) => whole(r.planned, 999999) && series(r.actual, 2, 999999))
  )
    return 'Name two runs and 1–12 distinct costs. Give each cost a plan and two actual amounts in whole dollars up to 999,999.';
}
export function dividends({ positions }) {
  if (
    !list(
      positions,
      1,
      3,
      (r) =>
        typeof r?.symbol === 'string' &&
        /^[A-Z0-9.-]{1,6}$/.test(r.symbol) &&
        whole(r.shares, 100000) &&
        series(r.income, 4, 100000),
    ) ||
    !distinct(positions.map((p) => p.symbol))
  )
    return 'Supply 1–3 different symbols up to six uppercase characters. Use whole shares and four per-share payments in cents, each from 0 to 100,000.';
}
export function pivot({ orders }) {
  if (
    !list(orders, 1, 1000, (r) => name(r?.size) && name(r.channel) && name(r.day) && whole(r.copies, 999999))
  )
    return 'Use 1–1,000 orders. Supply size, channel and day up to 16 characters each and 0–999,999 copies.';
}
export function funnel({ stages }) {
  if (
    !list(stages, 3, 3, (s, i) => name(s?.label, 12) && whole(s.count, i ? stages[i - 1].count : 9999999)) ||
    !distinct(stages.map((s) => s.label))
  )
    return 'Use three distinct stage names up to 12 characters and descending counts from 9,999,999 to zero.';
}
export function weekly({ orders, visitors }) {
  if (!series(orders, 7, 9999999) || !series(visitors, 7, 9999999))
    return 'Supply seven daily counts from 0 to 9,999,999 for each series. Put Monday first.';
}
export function retention({ cohorts }) {
  if (!named(cohorts, 12, (c) => series(c.percent, 4, 100) && c.percent[0] === 100, 8))
    return 'Use 1–12 distinct group names up to eight characters. Start each row at 100 and add three weekly percentages from 0 to 100.';
}
export function radar({ profiles, axes }) {
  if (
    !list(axes, 5, 5, (a) => name(a, 8)) ||
    !distinct(axes) ||
    !list(profiles, 3, 3, (p) => name(p?.name, 10) && series(p.values, 5, 10)) ||
    !distinct(profiles.map((p) => p.name))
  )
    return 'Use five distinct axes up to eight characters and three unique names up to ten characters. Give each profile five scores from 0 to 10.';
}
export function servers({ nodes }) {
  if (!named(nodes, 12, (n) => series(n.steady, 15, 100) && series(n.spike, 15, 100)))
    return 'Supply 1–12 distinct node names and two sets of 15 one-minute CPU percentages from 0 to 100.';
}
export function weather({ cities }) {
  if (
    !named(
      cities,
      3,
      (c) =>
        list(c.degrees, 9, 9, (v) => whole(v, 60, -90)) &&
        list(c.conditions, 9, 9, (v) => ['Clear', 'Rain', 'Cloudy', 'Hazy'].includes(v)),
      12,
    )
  )
    return 'Supply 1–3 different cities with nine whole temperatures (−90 to 60 °C) and conditions (Clear, Rain, Cloudy or Hazy).';
}
export function speed({ benchmarks, tokens }) {
  if (
    !list(
      benchmarks,
      3,
      3,
      (m) => name(m?.name, 10) && whole(m.rate, 100000, 1) && whole(m.firstMs, 600000),
    ) ||
    !distinct(benchmarks.map((m) => m.name)) ||
    !whole(tokens, 1024, 1)
  )
    return 'Give three distinct benchmarks a positive rate up to 100,000 tokens/s and a first-token delay up to 600,000 ms. Choose 1–1,024 tokens.';
}
export function applause({ title, byline, others, n }) {
  if (!name(title, 80) || !name(byline, 80) || !whole(others, 99999999) || !whole(n, 10))
    return 'Supply a title and byline, 0–99,999,999 other claps and 0–10 personal claps.';
}
export function shortcut({ keys }) {
  if (!list(keys, 1, 5, (key) => name(key, 6))) return 'Use one to five short key names.';
}
export function clock({ instant }) {
  if (
    !Number.isFinite(Date.parse(instant)) ||
    new Date(instant).toISOString().replace('.000Z', 'Z') !== instant
  )
    return 'Use a UTC date and time like 2027-01-01T00:00:00Z.';
}
export function destination({ url }) {
  try {
    const parsed = new URL(url);
    if (
      ['https:', 'http:'].includes(parsed.protocol) &&
      !parsed.username &&
      !parsed.password &&
      parsed.href.length <= 256
    )
      return;
  } catch {}
  return 'Use a full HTTP or HTTPS link up to 256 bytes without credentials.';
}
export function message({ id, text }) {
  if (!name(id, 100) || !name(text, 8000)) return 'Supply a message ID and up to 8,000 characters of text.';
}
export function reaction({ message }) {
  if (!name(message, 60)) return 'Supply a message up to 60 characters.';
}
export function schedule({ text }) {
  if (
    !name(text, 100) ||
    !/\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\s+(?:at\s+)?([01]?\d|2[0-3]):[0-5]\d\b/i.test(
      text,
    )
  )
    return 'Include a weekday and a time like Monday at 09:30.';
}

export function showIssue(host, issue) {
  const note = document.createElement('p');
  note.setAttribute('role', 'status');
  note.textContent = issue;
  host.replaceChildren(note);
  return {
    destroy() {
      note.remove();
    },
  };
}
