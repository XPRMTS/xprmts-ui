import { weather as validateRecords, showIssue } from '../record-inputs.js';
import { h } from '../../pieces/core.js';
import { studio, select } from '../studio.js';
import { tabbed } from '../workshop.js';
import { inspect } from '../inspect.js';

export const id = 'weather-card',
  name = 'Weather card',
  about = 'Explore a day';
export const use =
  'Scrub the local forecast from dawn to night. Pin an hour and switch cities to compare that time. Times and temperatures are samples.';
export const keys = [
  ['Arrows', 'Move two hours'],
  ['Home or End', 'First or last hour'],
  ['Enter or Space', 'Pin or release the hour'],
  ['Escape', 'Return to noon'],
];
const places = ['Kyoto', 'Seoul', 'Paris'];
const readings = [
  [15, 17, 19, 22, 21, 18, 16, 14, 13],
  [16, 15, 15, 14, 10, 9, 11, 10, 9],
  [12, 13, 15, 19, 21, 20, 15, 13, 11],
];
const hours = readings[0].map((_, i) => String(6 + 2 * i).padStart(2, '0'));
const phases = ['Dawn', 'Morning', 'Morning', 'Noon', 'Afternoon', 'Afternoon', 'Sunset', 'Dusk', 'Night'];
const skies = [
  ['#574579', '#ffad83'],
  ['#346998', '#ffe0a1'],
  ['#145987', '#a4dded'],
  ['#104888', '#8fd4ff'],
  ['#20579c', '#b8deff'],
  ['#465584', '#ffbf84'],
  ['#593269', '#ff8353'],
  ['#292954', '#cd7094'],
  ['#0a1029', '#45528a'],
];
const landmarks = [
  '<path d="M251 166v-16h-9l16-8v-8h-13l14-8v-7h-10l12-8v-6h-9l14-10 2-17 2 17 14 10h-9v6l12 8h-10v7l14 8h-13v8l16 8h-9v16z"/>',
  '<path d="M228 165q34-16 43-39l1-33h-3l-2-10h4v-8h2V57h2v18h2v8h4l-2 10h-3l1 33q16 17 51 39zM181 170v-35h8v12h6v-19h9v9h6v32zM317 165v-33h7v-14h10v47z"/>',
  '<path fill-rule="evenodd" d="M238 163q14-16 19-38h-3v-4h5q6-24 6-38h-2v-4h3l2-14 2 14h3v4h-2q0 14 6 38h5v4h-3q5 22 19 38h-12q-18-22-36 0zm24-42h12l-6-25zm-5 20h22l-6-15h-10z"/>',
];
function skyline() {
  const skyline = Array.from({ length: 52 }, (_, i) => {
    const y = 149 + ((i * 37) % 15);
    return '<path d="M' + i * 7 + ' ' + y + 'v26h8v-26z"/>';
  }).join('');
  const lights = Array.from(
    { length: 64 },
    (_, i) => '<circle cx="' + ((i * 47) % 360) + '" cy="' + (164 + ((i * 19) % 11)) + '" r=".85"/>',
  ).join('');
  const stars = Array.from(
    { length: 28 },
    (_, i) => '<circle cx="' + ((i * 53) % 360) + '" cy="' + (5 + ((i * 31) % 99)) + '" r=".85"/>',
  ).join('');
  const rain = Array.from(
    { length: 46 },
    (_, i) => 'M' + ((i * 41) % 360) + ' ' + ((i * 71) % 136) + 'l-4 10',
  ).join('');
  return h('div', {
    class: 'weather-skyline',
    'aria-hidden': true,
    html: `
    <svg viewBox="0 0 360 190" preserveAspectRatio="none" fill="currentColor">
      <g class="stars" fill="#fff">${stars}</g>
      <path opacity=".22" d="M0 96Q34 77 93 121T186 126T290 118T360 100V190H0Z"/>
      <path opacity=".44" d="M0 124Q30 111 99 139T203 127Q246 108 304 129L360 112V190H0Z"/>
      ${landmarks.map((d) => '<g class="landmark">' + d + '</g>').join('')}
      <g opacity=".82">${skyline}</g>
      <path d="M0 154L125 164L193 159L254 166L360 158V190H0Z"/>
      <g class="lights" fill="#ffdb80">${lights}</g>
      <path class="rain" d="${rain}" stroke="#dfedff" stroke-linecap="round" stroke-width="1.3"/>
    </svg>`,
  });
}
export const settings = (t) => [select(t, 'mode', 'City', 'kyoto', places, 'Choose the starting city.')];
export const variants = places.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#weather-card');
mount(demo, [], demo.dataset);
demo.addEventListener('weathercardchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  if (Object.hasOwn(options, 'cities')) {
    const issue = validateRecords(options);
    if (issue) return showIssue(host, issue);
  }
  const { emit, number, dispose } = studio(host, id, 'weathercardchange');
  const cities = options.cities?.map((c) => c.name) ?? places;
  const degrees = options.cities?.map((c) => c.degrees) ?? readings;
  let city = Math.max(
    0,
    cities.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const temp = h('strong'),
    condition = h('span'),
    clock = h('span', { class: 'st-inspect-tip' });
  const phase = h('span'),
    sun = h('i', { class: 'sun' });
  const art = skyline();
  const sky = h(
    'div',
    { class: 'sky' },
    sun,
    art,
    h('div', { class: 'sky-label' }, clock, phase),
    h('div', { class: 'sky-degrees' }, temp, condition),
  );
  const ticks = hours.map((hour) => h('span', {}, h('i'), hour));
  const rail = h('div', { class: 'hour-strip', 'aria-hidden': true }, h('b'), ticks);
  const plot = h('div', { class: 'forecast' }, sky, rail);
  const local = h('span');
  const range = h('span');
  const sample = (i) => ({
    city: cities[city],
    time: hours[i] + ':00',
    value: degrees[city][i],
    condition: options.cities
      ? options.cities[city].conditions[i]
      : city === 0
        ? 'Clear'
        : city === 1
          ? i < 6
            ? 'Rain'
            : 'Cloudy'
          : i < 5
            ? 'Hazy'
            : 'Clear',
  });
  const control = inspect(plot, {
    label: options.cities ? 'Local time' : 'Local time · sample forecast',
    count: hours.length,
    start: 3,
    releaseIndex: 3,
    tooltip: false,
    describe(i) {
      const s = sample(i);
      return s.city + ', ' + s.time + ', ' + s.value + '°C, ' + s.condition;
    },
    paint(i, active, pin) {
      const s = sample(i);
      sky.style.setProperty('--zenith', skies[i][0]);
      sky.style.setProperty('--dawn', skies[i][1]);
      sky.dataset.weather = s.condition;
      sky.dataset.city = options.cities ? places.indexOf(cities[city]) : city;
      sky.dataset.hour = i;
      sky.style.setProperty('--twilight', [0.5, 0, 0, 0, 0, 0, 0.5, 0.9, 1][i]);
      sun.style.left = [40, 42, 46, 52, 61, 76, 88, 84, 62][i] + '%';
      sun.style.top = [59, 44, 31, 23, 27, 42, 60, 44, 25][i] + '%';
      number(temp, s.value + '°');
      condition.textContent = s.condition;
      clock.textContent = s.time;
      phase.textContent = phases[i];
      rail.style.setProperty('--hour', i);
      ticks.forEach((node, j) => {
        node.toggleAttribute('data-current', i === j);
        node.toggleAttribute('data-pin', j === pin);
        node.firstElementChild.style.setProperty(
          '--level',
          options.cities
            ? (degrees[city][j] - Math.min(...degrees[city]) + 1) /
                (Math.max(...degrees[city]) - Math.min(...degrees[city]) + 1)
            : degrees[city][j] / 24,
        );
      });
      local.textContent =
        pin === i ? 'Pinned · ' + s.city : options.cities ? 'Local time' : 'Sample · local time';
      range.textContent = Math.min(...degrees[city]) + '° – ' + Math.max(...degrees[city]) + '°C';
    },
    commit(i, pinned) {
      emit({ ...sample(i), index: i, pinned });
    },
  });
  const tabs = tabbed('City', cities, city, (i) => {
    city = i;
    control.draw();
    emit({
      selection: cities[i],
      index: i,
      ...sample(control.index),
      pinned: plot.dataset.inspect === 'pinned',
    });
  });
  host.replaceChildren(tabs, plot, h('div', { class: 'xpui-tool-row forecast-foot' }, local, range));
  return { destroy: dispose };
}
