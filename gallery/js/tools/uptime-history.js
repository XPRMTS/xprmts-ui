import { uptime, showIssue } from "../record-inputs.js";
import { h } from '../../pieces/core.js';
import { key, choices } from '../specimen.js';
import { inspect } from '../inspect.js';
import { studio, select } from '../studio.js';

export const id = 'uptime-history',
  name = 'Uptime history',
  about = 'Review uptime';
export const use =
  'Slide across the bars to compare days. Tap to pin an incident. Jump between incidents or switch services. The tallest fill marks the most downtime. Uptime excludes hatched days with no report.';
export const keys = [
  ['Left or Right', 'Inspect the previous or next day'],
  ['Space or Enter', 'Pin or unpin the selected day'],
  ['Escape', 'Clear the pin'],
];
export const settings = (t) => [
  select(t, 'service', 'Service', 'gallery', ['Gallery', 'Exports', 'Orders'], 'Compare the service history.'),
];
export const variants = [
  ['Fully available', { service: 'orders' }],
  ['Export delay', { service: 'exports', day: 4 }],
  ['Restored', { day: 13 }],
];
export const connect = `const demo = document.querySelector('#uptime-history');
mount(demo, [], demo.dataset);
demo.addEventListener('uptimeselect', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const dated = Object.hasOwn(options, 'services') || Object.hasOwn(options, 'start');
  if (dated) {
    const issue = uptime(options);
    if (issue) return showIssue(host, issue);
  }
  const { emit, number, dispose } = studio(host, id, 'uptimeselect');
  const services = options.services ?? [
    { name: 'Gallery', minutes: [0,0,0,12,0,0,0,0,0,0,31,0,0,0] },
    { name: 'Exports', minutes: [0,0,0,0,55,0,0,3,0,0,0,0,22,0] },
    { name: 'Orders', minutes: Array(14).fill(0) },
  ];
  const names = services.map(row => row.name.trim());
  let service = Math.max(0, names.findIndex(n => n.toLowerCase() === options.service));
  const count = services[0].minutes.length;
  const dates = Array.from({length:count}, (_, i) =>
    dated ? new Date(Date.parse(options.start) + i * 86400000).toISOString().slice(0, 10) : null);
  const score = h('strong');
  const summary = h('span', { class: 'st-sub' });
  const peakLabel = h('span', {class:'uptime-peak'});
  const caption = h('span', { class: 'uptime-caption' });
  const announcement = h('span', { class: 'ec-sr', role: 'status' });
  const choice = choices('Service', names, i => {
    if (i === service) return;
    service = i;
    show(true);
  });
  const next = key('Next incident', 'Next incident', () => {
    const days = services[service].minutes;
    const after = days.findIndex((m, i) => i > history.index && m > 0);
    history.select(after < 0 ? days.findIndex(m => m > 0) : after);
  });
  const cells = dates.map(() => h('i', {'aria-hidden':'true'}));
  const strip = h('div', { class: 'uptime-strip', dir:'ltr' }, cells);
  function describe(i) {
    const minutes = services[service].minutes[i];
    const date = dates[i] ?? 'Day ' + (i + 1);
    return date + ' · ' + (minutes === null ? 'No report' : minutes ? minutes + ' min down' : 'Online');
  }
  const history = inspect(strip, {
    label: 'Daily uptime', count, minimum: 0, tooltip: false,
    start: dated ? count - 1 : (options.day ?? 10),
    describe,
    paint(i, active, pin) {
      cells.forEach((cell, j) => {
        cell.classList.toggle('picked', i === j);
        cell.classList.toggle('held', pin === j);
      });
      const text = describe(i);
      if (dated) {
        const [date, state] = text.split(' · ');
        caption.replaceChildren(h('span', {}, date), h('span', {}, state));
      } else caption.textContent = text;
    },
    commit(i) {
      const detail = { service: names[service], day: i + 1, minutes: services[service].minutes[i] };
      if (dated) detail.isoDate = dates[i];
      if (!strip.matches(':focus')) announcement.textContent = names[service] + ' · ' + describe(i);
      emit(detail);
    },
  });
  host.replaceChildren(
    names.length === 1 ? h('b', {class:'uptime-name'}, names[0]) : choice.row,
    h('div', { class: 'xpui-tool-row' }, score, summary),
    h('div', {class:'uptime-track'}, strip, peakLabel),
    h('div', { class: 'xpui-tool-row' }, caption, next, announcement),
  );
  function show(change) {
    const days = services[service].minutes;
    const reports = days.filter(m => m !== null);
    const total = reports.reduce((a, b) => a + b, 0);
    const peak = Math.max(0, ...reports);
    const percent = reports.length ? 100 - total * 100 / (reports.length * 1440) : null;
    const precision = (total > 0 && percent >= 99.995) || (percent > 0 && percent <= 0.005) ? 3 : 2;
    choice.show(service);
    number(score, reports.length ? percent.toFixed(precision) + '%' : 'N/A');
    const coverage = reports.length === count ? count + (count === 1 ? ' day' : ' days') :
      reports.length + '/' + count + ' days reported';
    summary.replaceChildren(h('span', {}, reports.length ? coverage : 'No reports'),
      h('span', {}, reports.length ? total + ' min down' : 'Uptime unknown'));
    next.disabled = !total;
    peakLabel.textContent = peak ? 'Peak downtime · ' + peak + ' min' :
      reports.length ? 'No recorded downtime' : 'Missing data';
    strip.setAttribute('aria-label', names[service] + ' daily uptime');
    strip.setAttribute('aria-description', peak ? 'Bars show minutes down relative to the highest daily total, ' + peak + ' minutes. Hatched days have no report.' : coverage);
    cells.forEach((cell, i) => {
      const minutes = days[i];
      cell.classList.toggle('missing', minutes === null);
      cell.classList.toggle('outage', minutes > 0);
      cell.style.setProperty('--outage', (peak ? minutes / peak * 100 : 0) + '%');
    });
    if (change) history.select(history.index, false);
    else history.draw();
  }
  show(false);
  return { destroy: dispose };
}
