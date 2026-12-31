import { h } from '../../pieces/core.js';
import { key, press } from '../specimen.js';
import { studio, row, hint, select, state } from '../studio.js';
import { captionField } from '../preview-field.js';
import { actionKey } from '../studio-action.js';
import { samples, dataScript } from '../tool-samples.js';
import { days, ledger, ledgerIssue, metrics, parseQuestion, answer } from '../print-ledger.js';

export const id = 'ask-your-data',
  name = 'Ask your data',
  about = 'Check sales';
export const use =
  'Ask about sales, prints or orders. Try “Average daily sales”, “Mon to Wed prints” or “Tue vs Wed orders”. Tap a day again to return to the week. Open the rows to check the math. This local query tool excludes missing days and counts recorded zeros.';
export const keys = [
  ['Enter', 'Ask a question or select a day.'],
  ['Escape', 'Return to the full week.'],
];
export const settings = (t) => [
  select(t, 'mode', 'Start', 'week', ['Week', ...days], 'Choose the opening period.'),
];
export const variants = [
  ['Daily average', { query: 'Average sales' }],
  ['Compare days', { query: 'Tue vs Wed sales' }],
  ['Missing records', { mode: 'thu' }],
  ['Zero sales', { mode: 'fri' }],
];
export const connect = dataScript(id, 'askyourdatachange');

const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumSignificantDigits: 3 });
const format = (n, metric, short = false) => {
  const dollars = metric === 'salesCents',
    v = Math.abs(n) / (dollars ? 100 : 1);
  const text =
    short && v >= 1000
      ? compact.format(v)
      : v.toLocaleString('en-US', {
          minimumFractionDigits: dollars && n % 100 ? 2 : 0,
          maximumFractionDigits: 2,
        });
  return (n < 0 ? '−' : '') + (dollars ? '$' : '') + text;
};
const money = (n) => format(n, 'salesCents');
const names = (list) => list.map((d) => d.day).join(', ');
const count = (n, noun) => n.toLocaleString('en-US') + ' ' + noun + (n === 1 ? '' : 's');

export function mount(host, pictures, options = {}) {
  const { number, emit, dispose, onClose } = studio(host, id, 'askyourdatachange');
  const rows = options.orders === undefined ? samples[id][1].orders : options.orders;
  const invalid = ledgerIssue(rows);
  if (invalid) {
    host.replaceChildren(hint(invalid));
    return { destroy: dispose };
  }
  const data = ledger(rows.map((r) => ({ ...r })));
  const day = days.find((d) => d.toLowerCase() === options.mode);
  let query = { metric: 'salesCents', op: 'total', days: day ? [day] : days };
  if (options.query) {
    const start = parseQuestion(options.query, query);
    if (!start.error) query = start;
  }
  const title = h('strong'),
    value = h('strong', { class: 'ledger-value' }),
    unit = hint('');
  const summary = h('summary'),
    evidence = h('div', { class: 'ledger-evidence' });
  const details = h('details', {}, summary, evidence);
  const message = state(''),
    note = hint(''),
    error = h('div', { role: 'alert', hidden: true });
  message.classList.add('ec-sr');
  const field = captionField('Ask about sales, prints or orders');
  onClose(() => field.api.destroy());
  const submit = actionKey('Ask', 'Ask', () => ask(field.input.value));
  onClose(submit.destroy);
  let context = '';
  const columns = data.map((d) => {
    const mark = h('span', { class: 'ledger-bar' }),
      amount = h('span');
    const cell = key(
      null,
      [amount, h('span', { class: 'ledger-track' }, mark), h('span', {}, d.day)],
      () => {
        const whole = query.days.length === 1 && query.days[0] === d.day;
        run({ metric: query.metric, op: 'total', days: whole ? days : [d.day] }, whole ? 'This week' : d.day);
      },
      'ledger-day',
    );
    const peek = () => {
      note.textContent =
        d.day +
        ' · ' +
        (d.orders
          ? count(d.orders, 'order') + ' · ' + count(d.prints, 'print') + ' · ' + money(d.salesCents)
          : 'No records');
    };
    const restore = () => {
      note.textContent = context;
    };
    cell.onpointerenter = (e) => {
      if (e.pointerType === 'mouse') peek();
    };
    cell.onpointerleave = restore;
    cell.onfocus = () => {
      if (cell.matches(':focus-visible')) peek();
    };
    cell.onblur = restore;
    return { mark, amount, cell };
  });
  const average = h('span', { class: 'ledger-mean', hidden: true });
  const chart = h(
    'div',
    { class: 'ledger-days', role: 'group', 'aria-label': 'Choose a weekday' },
    columns.map((c) => c.cell),
    average,
  );
  const pair = data
    .filter((d) => d.orders)
    .sort((a, b) => b.salesCents - a.salesCents)
    .slice(0, 2);
  field.input.placeholder = pair[0].day + ' prints?';
  const questions = [
    'Best day',
    'Daily avg',
    pair.length === 2 ? names(pair).replace(', ', ' vs ') : 'Orders',
  ];
  const suggestions = questions.map((q) =>
    key(
      q,
      q,
      () => ask(q === 'Orders' ? 'Orders this week' : q + ' ' + metrics[query.metric]),
      'ledger-query',
    ),
  );
  const week = key(
    'Show full week',
    'Week',
    () => {
      const focused = week.matches(':focus-visible');
      run({ metric: query.metric, days, op: 'total' }, 'This week');
      if (focused) summary.focus({ preventScroll: true });
    },
    'ledger-week',
  );
  const heading = h('div', { class: 'ledger-head' }, title, week, details);
  function ask(text) {
    const next = parseQuestion(text, query);
    if (next.error) {
      field.input.setAttribute('aria-invalid', 'true');
      error.hidden = false;
      error.textContent = next.error;
      field.input.focus();
      return;
    }
    run(next, text.trim());
  }
  function run(next, text) {
    query = next;
    field.input.value = '';
    field.input.dispatchEvent(new Event('input', { bubbles: true }));
    const r = render();
    emit({
      text,
      mode:
        query.days.length === days.length
          ? 'Week'
          : query.days.join(query.op === 'compare' ? ' vs ' : query.pair ? ' + ' : '–'),
      answer: message.textContent,
      metric: query.metric,
      value: r.value,
      rows: r.rows.map((d) => d.id),
    });
  }
  function render() {
    const { metric, op } = query,
      measure = metrics[metric];
    const r = answer(data, query);
    const { scope, known, missing, marks, value: n } = r,
      compare = op === 'compare';
    const specific = scope.length === 1,
      ranked = op === 'max' || op === 'min';
    const period = specific
      ? scope[0].day
      : scope[0].day + (compare ? ' vs ' : query.pair ? ' + ' : ' – ') + scope.at(-1).day;
    const label = {
      average: 'Daily average',
      max: 'Best day',
      min: 'Lowest day',
      compare: 'Difference',
      total: period,
    }[op];
    const result = n === null ? 'N/A' : (compare && n > 0 ? '+' : '') + format(n, metric);
    const suffix =
      n === null
        ? 'No records'
        : metric === 'salesCents'
          ? 'in sales'
          : Math.abs(n) === 1
            ? measure.slice(0, -1).toLowerCase()
            : measure.toLowerCase();
    title.textContent = label + ' · ' + measure;
    value.classList.toggle('ledger-wide', result.length > 10);
    week.hidden = op === 'total' && scope.length === days.length;
    number(value, result);
    const prints = known.reduce((sum, d) => sum + d.prints, 0);
    const amount = known.reduce((sum, d) => sum + d.salesCents, 0);
    const related =
      metric === 'salesCents'
        ? count(prints, 'print') + ' · ' + count(r.rows.length, 'order')
        : money(amount) + ' in sales';
    unit.textContent =
      n === null
        ? 'No records'
        : compare
          ? period
          : ranked
            ? names(marks)
            : op === 'average'
              ? 'per day'
              : related;
    const equation =
      compare && n !== null
        ? known.map((d) => format(d[metric], metric)).join(' − ')
        : op === 'average' && n !== null
          ? format(r.total, metric) + ' ÷ ' + known.length
          : ranked
            ? names(marks)
            : known.map((d) => format(d[metric], metric)).join(' + ');
    context =
      n === null
        ? 'No records for ' + names(missing)
        : compare
          ? equation + ' = ' + result
          : specific
            ? scope[0].day +
              ' · ' +
              (r.rows.length === 1
                ? money(scope[0].rows[0].unitCents) + ' per print'
                : count(r.rows.length, 'order') + ' recorded')
            : count(known.length, 'day') +
              ' reported' +
              (missing.length ? ' · ' + names(missing) + ' missing' : '');
    if (specific && scope[0].orders && !scope[0].prints)
      context = 'Recorded zero · ' + count(r.rows.length, 'order');
    note.textContent = context;
    message.textContent = n === null ? context : result + ' ' + suffix + ' · ' + label + ' · ' + context;
    summary.textContent = count(r.rows.length, 'row');
    const showRows = () =>
      evidence.replaceChildren(
        h('strong', {}, period + ' · ' + measure),
        h('div', { class: 'ledger-math' }, n === null ? context : equation + ' = ' + result),
        ...scope.flatMap((d) =>
          d.orders
            ? d.rows.map((rec) =>
                row(
                  h(
                    'span',
                    {},
                    rec.day +
                      ' · ' +
                      rec.id +
                      ' · ' +
                      count(rec.prints, 'print') +
                      ' × ' +
                      money(rec.unitCents),
                  ),
                  h('strong', {}, money(rec.unitCents * rec.prints)),
                ),
              )
            : [hint(d.day + ' · No records')],
        ),
      );
    details.ontoggle = () => {
      if (details.open) showRows();
    };
    if (details.open) showRows();
    const peak = Math.max(1, ...data.map((d) => d[metric]));
    data.forEach((d, i) => {
      const { cell, amount, mark } = columns[i];
      const active = marks.includes(d) || (specific && scope[0] === d);
      press(cell, active && (ranked || scope.length < days.length));
      cell.dataset.state = !d.orders ? 'missing' : d[metric] === 0 ? 'zero' : 'observed';
      cell.dataset.tone = active
        ? compare && i === days.indexOf(scope[1].day)
          ? 'reference'
          : 'active'
        : 'quiet';
      cell.setAttribute(
        'aria-description',
        d.orders ? format(d[metric], metric) + ' ' + measure : 'No records',
      );
      amount.textContent = d.orders ? format(d[metric], metric, true) : 'N/A';
      mark.style.setProperty('--level', d[metric] / peak);
    });
    average.hidden = n === null || (op !== 'average' && !compare);
    if (!average.hidden) {
      const level = compare ? Math.min(...known.map((d) => d[metric])) : n;
      const positions = scope.map((d) => data.indexOf(d));
      average.style.bottom = 32 + (78 * level) / peak + 'px';
      average.style.insetInlineStart = 20 * Math.min(...positions) + '%';
      average.style.insetInlineEnd = 20 * (4 - Math.max(...positions)) + '%';
    }
    suggestions.forEach((b, i) =>
      press(b, op === ['max', 'average', 'compare'][i] && (i !== 2 || period === questions[2])),
    );
    field.input.removeAttribute('aria-invalid');
    error.hidden = true;
    return r;
  }
  const block = h(
    'div',
    { class: 'ledger-readout' },
    heading,
    h('div', { class: 'ledger-sum' }, value, unit),
    chart,
    note,
    message,
  );
  const actions = h('div', { class: 'ledger-suggestions' }, suggestions);
  const askBox = h('div', { class: 'ledger-ask' }, field.root, submit);
  field.input.onkeydown = (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      ask(field.input.value);
    }
  };
  const reset = (e) => {
    if (e.key !== 'Escape' || e.isComposing) return;
    if (
      !details.open &&
      !field.input.value &&
      error.hidden &&
      query.op === 'total' &&
      query.days.length === 5
    )
      return;
    if (details.open) {
      details.open = false;
      summary.focus();
    } else run({ metric: query.metric, op: 'total', days }, 'This week');
    e.stopPropagation();
  };
  host.addEventListener('keydown', reset);
  onClose(() => host.removeEventListener('keydown', reset));
  host.replaceChildren(block, actions, askBox, error);
  render();
  return { destroy: dispose };
}
