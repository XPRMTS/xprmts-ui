import { h, clamp } from '../../pieces/core.js';
import { key, press, arrow } from '../specimen.js';
import { studio, select } from '../studio.js';
import { activity, showIssue } from '../record-inputs.js';

export const id = 'activity-calendar', name = 'Activity calendar', about = 'Daily work';
export const use = 'Select a day to inspect its count. Peak jumps to the busiest day in the month. Stripes mark missing reports. The gallery shows sample proofs.';
export const keys = [
  ['Arrows', 'Move by one day or week'],
  ['Page Up or Page Down', 'Change month'],
  ['Home or End', 'First or last date in the month'],
];
export const settings = t => [select(t, 'month', 'Month', 'jun', ['May', 'Jun', 'Jul'], 'Select a sample month.')];
export const variants = [['Last day', {month:'may', day:31}], ['Peak', {day:1}], ['No proofs', {day:25}]];
export const connect = `const demo = document.querySelector('#activity-calendar');
mount(demo, [], demo.dataset);
demo.addEventListener('activityday', e => {
  console.log(e.detail);
});`;

const DAY = 86400000;
const monthName = new Intl.DateTimeFormat('en', {month:'long', timeZone:'UTC'});
const sample = [31, 30, 31].flatMap((length, m) => Array.from({length}, (_, i) =>
  ((i + 1) * 19 + Math.floor((i + 1) / 4) * 3 + m * 13) % 11));

export function mount(host, pictures, options = {}) {
  const custom = ['start', 'counts', 'unit'].some(k => Object.hasOwn(options, k));
  if (custom) {
    const issue = activity(options);
    if (issue) return showIssue(host, issue);
  }
  const {emit, number, dispose} = studio(host, id, 'activityday');
  const {start, counts, unit} = custom ? {...options, counts:options.counts.slice()} : {start:'2026-05-01', counts:sample, unit:'Proofs'};
  const first = Date.parse(start);
  const last = first + (counts.length - 1) * DAY;
  const sampleMonth = Math.max(0, ['may', 'jun', 'jul'].indexOf(options.month ?? 'jun'));
  const sampleDay = clamp(Math.floor(Number(options.day)) || 18, 1, sampleMonth === 1 ? 30 : 31);
  let selected = custom ? last : Date.UTC(2026, 4 + sampleMonth, sampleDay);
  let preferredDay = new Date(selected).getUTCDate();
  const title = h('strong'), summary = h('span'), dateLabel = h('span'), total = h('strong');
  const days = h('div', {class:'proof-days', role:'group', 'aria-label':'Daily counts'});
  const trace = h('div', {class:'proof-trace', 'aria-hidden':true});
  const status = h('span', {class:'ec-sr', role:'status', 'aria-atomic':true});
  const prev = arrow('Previous month', -1, page), next = arrow('Next month', 1, page);
  const peak = key('Select peak day', 'Peak', () => selectDate(busiest, true), 'proof-peak');
  host.replaceChildren(
    h('div', {class:'xpui-tool-row'}, prev, h('div', {class:'proof-heading'}, title, summary), next),
    days, trace, h('div', {class:'proof-readout'}, dateLabel, total, peak), status
  );

  let from, through, busiest, month;
  const cells = new Map();
  function page(delta, focus = false) {
    const date = new Date(selected);
    const year = date.getUTCFullYear(), index = date.getUTCMonth() + delta;
    const end = Date.UTC(year, index + 1, 0);
    const begin = Date.UTC(year, index, 1);
    if (end < first || begin > last) return;
    selectDate(clamp(Math.min(end, begin + (preferredDay - 1) * DAY), first, last), true, focus, true);
  }
  function buildMonth() {
    const date = new Date(selected), year = date.getUTCFullYear(), index = date.getUTCMonth();
    const begin = Date.UTC(year, index, 1), end = Date.UTC(year, index + 1, 0);
    from = Math.max(first, begin);
    through = Math.min(last, end);
    month = monthName.format(date);
    title.textContent = month + ' ' + year;
    prev.setAttribute('aria-disabled', String(from === first));
    next.setAttribute('aria-disabled', String(through === last));
    const values = counts.slice((from-first)/DAY, (through-first)/DAY+1);
    const reported = values.filter(n => n !== null);
    const max = Math.max(0, ...reported);
    busiest = from + values.indexOf(max) * DAY;
    peak.disabled = !max;
    const sum = reported.reduce((a,b) => a+b, 0);
    const partial = reported.length !== values.length;
    summary.textContent = reported.length ? unit + ' · ' + sum.toLocaleString('en') + (partial ? ' reported' : '') : 'No reports';
    const offset = new Date(begin).getUTCDay();
    days.style.setProperty('--weeks', Math.ceil((offset + new Date(end).getUTCDate()) / 7));
    const dates = [...'SMTWTFS'].map(s => h('span', {'aria-hidden':true}, s));
    cells.clear();
    for (let time = begin; time <= end; time += DAY) {
      const day = (time - begin) / DAY + 1;
      if (time < from || time > through) {
        dates.push(h('span', {class:'proof-outside', 'aria-hidden':true}, day));
        continue;
      }
      const value = counts[(time-first)/DAY];
      const text = value === null ? 'No report' : custom ? unit + ' ' + value.toLocaleString('en') : value + (value === 1 ? ' proof' : ' proofs');
      const label = month + ' ' + day + ', ' + year + ', ' + text;
      const button = key(label, String(day), () => selectDate(time, true));
      const bar = h('i');
      const level = max ? (value ?? 0) / max : 0;
      button.style.setProperty('--ink', (level > 0 ? 8 + level * 30 : 0) + '%');
      button.toggleAttribute('data-missing', value === null);
      bar.style.height = value === null ? '0' : Math.max(2, Math.round(level * 30)) + 'px';
      button.onkeydown = e => {
        if (e.altKey || e.metaKey || e.ctrlKey) return;
        const target = {
          ArrowLeft:time-DAY, ArrowRight:time+DAY, ArrowUp:time-7*DAY, ArrowDown:time+7*DAY,
          Home:from, End:through
        }[e.key];
        if (e.key === 'PageUp' || e.key === 'PageDown') {
          e.preventDefault();
          page(e.key === 'PageUp' ? -1 : 1, true);
        } else if (typeof target === 'number') {
          e.preventDefault();
          const to = clamp(target, first, last);
          if (to !== time) selectDate(to, true, true);
        }
      };
      button.addEventListener('pointerenter', e => {
        if (e.pointerType === 'mouse') preview(time);
      });
      button.addEventListener('pointerleave', () => preview(selected));
      dates.push(button);
      cells.set(time, {button, bar, value, day, label});
    }
    dates[7].style.gridColumnStart = offset + 1;
    days.replaceChildren(...dates);
    trace.replaceChildren(...Array.from(cells.values(), c => c.bar));
    if (!max) trace.replaceChildren(reported.length ? 'No recorded activity' : 'No daily counts');
    else if (values.length === 1) trace.replaceChildren('One reported day');
  }
  function preview(time) {
    const cell = cells.get(time);
    if (!cell) return;
    const {day, value} = cell;
    if (month.length > 6) dateLabel.replaceChildren(month.slice(0,3), h('span', {}, month.slice(3)), ' ' + day);
    else dateLabel.textContent = month + ' ' + day;
    number(total, value === null ? 'No report' : value.toLocaleString('en'));
    for (const [stamp, item] of cells) item.bar.toggleAttribute('data-active', stamp === time);
  }
  function selectDate(time, notify, focus = false, paging = false) {
    selected = time;
    if (!paging) preferredDay = new Date(time).getUTCDate();
    if (!cells.has(time)) buildMonth();
    const {button, value, day, label} = cells.get(time);
    for (const [stamp, cell] of cells) {
      const active = time === stamp;
      press(cell.button, active);
      cell.button.tabIndex = active ? 0 : -1;
    }
    const date = month + ' ' + day;
    preview(time);
    if (focus) button.focus();
    if (!notify) return;
    status.textContent = button.matches(':focus') ? '' : label;
    emit({
      date:date + ', ' + new Date(time).getUTCFullYear(), isoDate:new Date(time).toISOString().slice(0,10),
      count:value, unit, ...(!custom ? {proofs:value} : {})
    });
  }
  selectDate(selected, false);
  return {destroy:dispose};
}
