// The same predicates run in the editor, standalone elements and starter ZIPs.
const text = (v, n = 32) => typeof v === 'string' && !!v.trim() && v.length <= n;
const num = (n, max = 1000000, min = 0) => Number.isSafeInteger(n) && n >= min && n <= max;
const list = (a, n, test, min = n) => Array.isArray(a) && num(a.length, n, min) && Array.from(a).every(test);
const unique = (a) => new Set(a.map((s) => String(s).trim().toLowerCase())).size === a.length;
const names = (a, n, size = 16) => list(a, n, (t) => text(t, size)) && unique(a);
const words = (a, n, size = 32) => list(a, n, (t) => text(t, size));
const values = (a, n, max, min) => list(a, n, (x) => num(x, max, min));
const clock = (s) => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const shape = (row, keys) =>
  !!row &&
  typeof row === 'object' &&
  !Array.isArray(row) &&
  Object.keys(row).length === keys.length &&
  keys.every((k) => Object.hasOwn(row, k));
export function accepts(input, rule) {
  return shape(input, rule.fields) && rule.check(input);
}
function publicLink(value) {
  try {
    const u = new URL(value);
    return u.protocol === 'https:' && !u.username && !u.password;
  } catch {
    return false;
  }
}

export const availability_picker = {
  fields: ['title', 'slots'],
  check: (d) => text(d.title, 18) && list(d.slots, 40, (n) => num(n, 39), 0) && unique(d.slots),
};
export const departures_board = {
  fields: ['trains'],
  check: (d) =>
    list(
      d.trains,
      3,
      (t) =>
        shape(t, ['name', 'time', 'platform', 'city', 'delayMinutes']) &&
        num(t.delayMinutes, 720) &&
        text(t.name, 20) &&
        clock(t.time) &&
        text(t.platform, 3) &&
        typeof t.city === 'string' &&
        /^[A-Z ]{5}$/.test(t.city) &&
        !!t.city.trim(),
    ),
};
export const charging_status = {
  fields: ['percent', 'connected', 'limit'],
  check: (d) =>
    num(d.percent, 100) && typeof d.connected === 'boolean' && num(d.limit, 100, 60) && d.limit % 5 === 0,
};
export const activity_landscape = {
  fields: ['orders'],
  check: (d) => list(d.orders, 7, (day) => values(day, 24, 999999)),
};
export const table_with_inner_rows = {
  fields: ['orders'],
  check: (d) =>
    list(
      d.orders,
      12,
      (r) =>
        shape(r, ['name', 'items']) &&
        text(r.name, 20) &&
        list(r.items, 20, (i) => shape(i, ['label', 'usd']) && text(i.label, 24) && num(i.usd, 99999), 1),
      1,
    ) && unique(d.orders.map((r) => r.name)),
};
export const branch_history = {
  fields: ['revisions', 'branches'],
  check: (d) => words(d.revisions, 5, 28) && names(d.branches, 2),
};
export const network_graph = {
  fields: ['people', 'links'],
  check: (d) =>
    names(d.people, 5, 4) &&
    list(d.links, 10, (p) => values(p, 2, 4) && p[0] !== p[1], 0) &&
    unique(d.links.map((p) => p.slice().sort().join('-'))),
};
export const build_your_own_plan = {
  fields: ['base', 'labels', 'fees'],
  check: (d) => num(d.base, 9999) && names(d.labels, 3) && values(d.fees, 3, 9999),
};
export const account_health = {
  fields: ['accounts', 'metrics'],
  check: (d) => names(d.accounts, 3, 10) && list(d.metrics, 3, (r) => values(r, 3, 100)),
};
export const price_forecast = {
  fields: ['title', 'today', 'estimates', 'spreads'],
  check: (d) =>
    text(d.title, 20) &&
    num(d.today, 99999) &&
    values(d.estimates, 3, 99999) &&
    values(d.spreads, 3, 99999) &&
    d.spreads.every((s, i) => s <= d.estimates[i]),
};
export const row_of_numbers = {
  fields: ['periods'],
  check: (d) => list(d.periods, 3, (p) => list(p, 2, (r) => values(r, 3, 99999))),
};
export const map = {
  fields: ['title', 'labels', 'positions', 'addresses'],
  check: (d) =>
    text(d.title, 24) &&
    names(d.labels, 3, 12) &&
    words(d.addresses, 3, 24) &&
    list(d.positions, 3, (p) => values(p, 2, 85, 15)) &&
    d.positions.every(([x, y], i) =>
      d.positions.slice(i + 1).every(([a, b]) => Math.abs(x - a) >= 20 || Math.abs(y - b) >= 32),
    ),
};
export const customer_map = {
  fields: ['edition', 'labels', 'prints'],
  check: (d) => text(d.edition, 18) && names(d.labels, 3, 12) && values(d.prints, 3, 99999),
};
export const live_visitors = {
  fields: ['labels', 'counts', 'end'],
  check: (d) => names(d.labels, 3, 10) && list(d.counts, 3, (r) => values(r, 17, 999999)) && text(d.end, 14),
};
export const flow_chart = {
  fields: ['labels', 'orders'],
  check: (d) => names(d.labels, 3, 6) && values(d.orders, 3, 999999),
};
export const flows_between_groups = { fields: ['transfers'], check: (d) => values(d.transfers, 3, 999999) };
export const data_flow_drawing = {
  fields: ['file', 'counts'],
  check: (d) => text(d.file, 24) && values(d.counts, 3) && d.counts.every((v, i, a) => !i || v <= a[i - 1]),
};
export const call_insights = {
  fields: ['speakers', 'turns', 'notes'],
  check: (d) =>
    names(d.speakers, 2, 10) &&
    !d.speakers.includes('Both') &&
    values(d.turns, 17, 2, 1) &&
    words(d.notes, 3, 150),
};
export const calendar = {
  fields: ['monday', 'time', 'booked', 'blocked'],
  check: (d) =>
    text(d.monday, 10) &&
    /^[1-9]\d{3}-\d\d-\d\d$/.test(d.monday) &&
    new Date(d.monday).getUTCDay() === 1 &&
    new Date(d.monday).toISOString().startsWith(d.monday) &&
    d.monday <= '9999-12-25' &&
    clock(d.time) &&
    num(d.booked, 6) &&
    list(d.blocked, 6, (i) => num(i, 6) && i !== d.booked, 0) &&
    unique(d.blocked),
};
export const expanding_status_window = {
  fields: ['job', 'detail', 'percent', 'seconds'],
  check: (d) => text(d.job, 22) && text(d.detail, 32) && num(d.percent, 100) && num(d.seconds, 86400),
};
export const model_details = {
  fields: ['labels', 'roles', 'context', 'cents'],
  check: (d) =>
    names(d.labels, 3, 12) &&
    words(d.roles, 3, 22) &&
    values(d.context, 3, 10000000, 1) &&
    values(d.cents, 3, 999999),
};
export const patient_details = {
  fields: ['labels', 'ages', 'times', 'visits', 'contact'],
  check: (d) =>
    names(d.labels, 3, 10) &&
    values(d.ages, 3, 130) &&
    words(d.times, 3, 16) &&
    words(d.visits, 3, 20) &&
    words(d.contact, 3, 12),
};
export const result_cards = {
  fields: ['labels', 'results'],
  check: (d) => names(d.labels, 3, 10) && list(d.results, 3, (r) => words(r, 3, 80)),
};
export const tournament_bracket = {
  fields: ['teams', 'winners'],
  check: (d) =>
    names(d.teams, 4, 12) &&
    list(d.winners, 3, (i) => num(i, 3), 0) &&
    d.winners.every((n, i, a) => (i === 2 ? a.slice(0, 2).includes(n) : Math.floor(n / 2) === i)),
};
export const conversation_thread = {
  fields: ['title', 'messages', 'unread'],
  check: (d) =>
    text(d.title, 24) && list(d.messages, 30, (t) => text(t, 160), 1) && num(d.unread, d.messages.length),
};
export const explained_number = { fields: ['counts'], check: (d) => values(d.counts, 3, 99999) };
export const sourced_draft = { fields: ['claims'], check: (d) => list(d.claims, 3, (r) => words(r, 3, 60)) };
export const heart_rate = {
  fields: ['start', 'bpm'],
  check: (d) => clock(d.start) && list(d.bpm, 240, (n) => num(n, 300, 1), 2),
};
export const billing_overview = {
  fields: ['labels', 'base', 'price', 'limit', 'prints'],
  check: (d) =>
    names(d.labels, 3, 10) &&
    num(d.base, 9999) &&
    num(d.price, 999) &&
    num(d.limit, 9999, 1) &&
    values(d.prints, 3, 9999),
};
export const forecast_card = {
  fields: ['percent', 'quotes'],
  check: (d) =>
    values(d.percent, 4, 100) && values(d.quotes, 4, 100) && d.percent.reduce((a, b) => a + b, 0) === 100,
};
export const currency_swap = {
  fields: ['asOf', 'currencies', 'rates'],
  check: (d) =>
    text(d.asOf, 20) &&
    names(d.currencies, 3, 3) &&
    d.currencies.every((s) => /^[A-Z]{3}$/.test(s) && s !== 'USD') &&
    list(d.rates, 3, (n) => Number.isFinite(n) && n >= 0.0001 && n <= 100000),
};
export const feedback_board = {
  fields: ['topic', 'requests'],
  check: (d) => text(d.topic, 20) && list(d.requests, 24, (s) => text(s, 64), 0) && unique(d.requests),
};
export const search_results_page = {
  fields: ['rows'],
  check: (d) =>
    list(d.rows, 40, (r) => words(r, 3, 64) && text(r[0], 26), 1) && unique(d.rows.map((r) => r[0])),
};
export const team_directory_page = {
  fields: ['rows'],
  check: (d) =>
    list(d.rows, 40, (r) => words(r, 3, 64) && text(r[0], 26), 1) && unique(d.rows.map((r) => r[0])),
};
export const dashboard = {
  fields: ['visits', 'orders', 'prints'],
  check: (d) => values(d.visits, 3) && values(d.orders, 3) && list(d.prints, 3, (p) => values(p, 12, 99999)),
};
export const project_timeline = {
  fields: ['month', 'labels', 'days'],
  check: (d) => text(d.month, 9) && names(d.labels, 3, 12) && values(d.days, 3, 10, 1),
};
export const people_overview_page = {
  fields: ['labels', 'people', 'shifts'],
  check: (d) =>
    names(d.labels, 3, 9) &&
    names(d.people, 4, 9) &&
    list(d.shifts, 3, (day) => list(day, 4, (p) => p === null || (values(p, 2, 18, 9) && p[0] < p[1]))),
};
export const invoice_page = {
  fields: ['recipient', 'item', 'price', 'quantity'],
  check: (d) => text(d.recipient, 30) && text(d.item, 18) && num(d.price, 99999) && num(d.quantity, 12, 1),
};
export const paper_order = {
  fields: ['cashCents', 'quotes'],
  check: (d) =>
    num(d.cashCents, 999999999) &&
    list(
      d.quotes,
      3,
      (q) =>
        shape(q, ['symbol', 'shares', 'pricesCents']) &&
        text(q.symbol, 5) &&
        /^[A-Z]+$/.test(q.symbol) &&
        num(q.shares, 9999) &&
        values(q.pricesCents, 9, 1000000, 1),
    ) &&
    unique(d.quotes.map((q) => q.symbol)),
};
export const trading_calendar = {
  fields: ['start', 'ledger'],
  check: (d) =>
    typeof d.start === 'string' &&
    /^20[0-9]{2}-(0[1-9]|1[0-2])$/.test(d.start) &&
    list(d.ledger, 3, (a) => list(a, 23, (v) => num(v, 99999999, -99999999), 1)) &&
    d.ledger.every((a, i) => {
      const start = new Date(d.start + '-01T00:00:00Z');
      start.setUTCMonth(start.getUTCMonth() + i);
      const month = start.getUTCMonth();
      let count = 0;
      while (start.getUTCMonth() === month) {
        if (start.getUTCDay() % 6) count++;
        start.setUTCDate(start.getUTCDate() + 1);
      }
      return a.length <= count;
    }),
};
export const red_pen_notes = {
  fields: ['title', 'parts', 'edits'],
  check: (d) =>
    text(d.title, 24) &&
    list(d.parts, 4, (t) => typeof t === 'string' && t.length <= 60) &&
    list(d.edits, 3, (e) => words(e, 3, 18) && e[0] !== e[1]),
};
export const decoding_text = {
  fields: ['word'],
  check: (d) => text(d.word, 7) && /^[a-zA-Z]+$/.test(d.word),
};
export const word_behind_mist = {
  fields: ['word'],
  check: (d) => text(d.word, 7) && /^[a-zA-Z]+$/.test(d.word),
};
export const word_that_keeps_heat = {
  fields: ['word'],
  check: (d) => text(d.word, 7) && /^[a-zA-Z]+$/.test(d.word),
};
export const hidden_text = {
  fields: ['question', 'answer'],
  check: (d) => text(d.question, 95) && text(d.answer, 26),
};
export const struck_headline = {
  fields: ['line', 'words'],
  check: (d) => text(d.line, 16) && names(d.words, 3, 9),
};
export const text_shimmer = { fields: ['stages'], check: (d) => names(d.stages, 3, 24) };
export const round_menu = { fields: ['finishes'], check: (d) => names(d.finishes, 4, 7) };
export const terminal_replay = {
  fields: ['lines', 'intervalMs'],
  check: (d) => words(d.lines, 6, 72) && num(d.intervalMs, 5000, 100),
};
export const code_diff = {
  fields: ['label', 'radius', 'padding'],
  check: (d) => text(d.label, 16) && values(d.radius, 2, 48) && values(d.padding, 2, 24),
};
export const private_data_mask = {
  fields: ['name', 'email', 'order'],
  check: (d) => text(d.name, 28) && text(d.email, 60) && text(d.order, 18),
};
export const mentions_and_commands = {
  fields: ['entries'],
  check: (d) =>
    list(d.entries, 16, (s) => text(s, 24) && /^[@/][a-z0-9_-]+$/i.test(s), 2) &&
    unique(d.entries) &&
    ['@', '/'].every((p) => d.entries.some((s) => s.startsWith(p))),
};
export const menu_bar = {
  fields: ['labels', 'commands'],
  check: (d) => names(d.labels, 3, 10) && list(d.commands, 3, (a) => names(a, 3, 22)),
};
export const autocomplete = {
  fields: ['sentence'],
  check: (d) => text(d.sentence, 90) && /^[^ ]+ [^ ]/.test(d.sentence),
};
export const automation_step = {
  fields: ['labels', 'trigger'],
  check: (d) => names(d.labels, 3, 10) && text(d.trigger, 15),
};
export const how_a_model_picks_experts = {
  fields: ['labels', 'tokens', 'groups', 'weights'],
  check: (d) =>
    names(d.labels, 3, 10) &&
    names(d.groups, 3, 10) &&
    words(d.tokens, 3, 15) &&
    list(d.weights, 3, (w) => values(w, 3, 100) && w.reduce((a, b) => a + b) === 100),
};
export const how_an_agent_loops = {
  fields: ['ref', 'item', 'value', 'question', 'reply', 'notes'],
  check: (d) =>
    text(d.ref, 16) &&
    text(d.item, 16) &&
    text(d.value, 8) &&
    text(d.question, 55) &&
    text(d.reply, 45) &&
    words(d.notes, 3, 85),
};
export const how_drafting_ahead_works = {
  fields: ['tokens', 'replacement'],
  check: (d) => words(d.tokens, 3, 10) && text(d.replacement, 10) && d.replacement !== d.tokens[2],
};
export const falling_words = { fields: ['words'], check: (d) => words(d.words, 4, 9) };
export const share_button = {
  fields: ['url', 'title', 'message'],
  check: (d) => text(d.title, 24) && text(d.message, 150) && text(d.url, 500) && publicLink(d.url),
};
export const smooth_scroll = {
  fields: ['labels', 'lines'],
  check: (d) => names(d.labels, 3, 10) && words(d.lines, 3, 55),
};
export const scroll_manifesto = {
  fields: ['labels', 'lines'],
  check: (d) => names(d.labels, 3, 10) && words(d.lines, 3, 55),
};
export const code_beneath_the_page = {
  fields: ['title', 'caption', 'source'],
  check: (d) => text(d.title, 22) && text(d.caption, 18) && text(d.source, 100),
};
export const how_a_web_address_is_found = {
  fields: ['host', 'ip'],
  check: (d) =>
    text(d.host, 50) &&
    d.host.split('.').length >= 2 &&
    d.host.split('.').every((s) => /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(s)) &&
    text(d.ip, 15) &&
    list(d.ip.split('.'), 4, (s) => /^(0|[1-9][0-9]{0,2})$/.test(s) && Number(s) <= 255),
};
export const personal_note = {
  fields: ['subject', 'recipient', 'fromName', 'message'],
  check: (d) => text(d.subject, 16) && text(d.recipient, 20) && text(d.fromName, 20) && text(d.message, 75),
};
export const how_a_backup_region_takes_over = { fields: ['regions'], check: (d) => names(d.regions, 2, 10) };
export const onboarding_drawing = {
  fields: ['title', 'done', 'label', 'radii', 'rings'],
  check: (d) =>
    text(d.title, 22) &&
    text(d.done, 22) &&
    text(d.label, 12) &&
    values(d.radii, 2, 90, 5) &&
    num(d.rings, 48, 4),
};
export const how_a_card_payment_travels = {
  fields: ['item', 'amountCents', 'receipt'],
  check: (d) => text(d.item, 24) && num(d.amountCents, 9999999, 1) && text(d.receipt, 14),
};
export const team_introduction = {
  fields: ['labels', 'records'],
  check: (d) =>
    names(d.labels, 3, 14) && list(d.records, 3, (r) => words(r, 3, 80) && text(r[0], 16) && text(r[2], 18)),
};
export const help_center = {
  fields: ['title', 'items'],
  check: (d) =>
    text(d.title, 24) &&
    list(d.items, 30, (r) => words(r, 3, 200) && text(r[0], 45) && text(r[1], 18), 1) &&
    unique(d.items.map((r) => r[0])),
};
export const credits_roll = {
  fields: ['title', 'roles', 'names'],
  check: (d) =>
    text(d.title, 20) && list(d.roles, 16, (s) => text(s, 18), 1) && words(d.names, d.roles.length, 26),
};
export const video_chapters = {
  fields: ['labels', 'seconds'],
  check: (d) =>
    names(d.labels, 3, 12) &&
    values(d.seconds, 3, 86400) &&
    d.seconds[0] === 0 &&
    d.seconds.every((s, i) => !i || s > d.seconds[i - 1]),
};
