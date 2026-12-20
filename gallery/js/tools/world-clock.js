import { clock as validateRecords, showIssue } from '../record-inputs.js';
import { h } from '../../pieces/core.js';
import { arrow, key, mark } from '../specimen.js';
import { counts } from '../charts/counts.js';
import { clockIn, shift } from '../local-times.js';

export const id = 'world-clock',
  name = 'World clock',
  about = 'Compare cities';
export const use =
  'Drag the scale to compare local times. The arrows move one hour. Back to now follows the clock again. The skies illustrate the hour.';
export const keys = [
  ['Arrows', 'Move 15 minutes'],
  ['Home or End', 'Move 12 hours back or ahead'],
  ['0', 'Return to now'],
];
export const settings = (t) => [
  t.E(
    'format',
    'Time',
    '24h',
    [
      ['12h', '12 hour'],
      ['24h', '24 hour'],
    ],
    'Show a 24-hour clock or use AM and PM.',
  ),
  t.B('cities', 'Show cities', true, 'Include each skyline.'),
];
export const variants = [
  ['Morning in New York', { instant: '2026-12-15T13:00:00Z', format: '12h' }],
  ['Midnight in Tokyo', { instant: '2026-12-15T15:00:00Z', cities: false }],
  ['New Year in London', { instant: '2027-01-01T00:00:00Z' }],
];
export const connect = `const clock = document.querySelector('#world-clock');
mount(clock, [], clock.dataset);
clock.addEventListener('timechange', e => {
  const start = new Date(e.detail.instant);
  setMeetingTime(start);
});`;

const cities = [
  ['New York', 'America/New_York'],
  ['London', 'Europe/London'],
  ['Tokyo', 'Asia/Tokyo'],
];
const faces = cities.map(([city, zone]) => ({ city, read: clockIn(zone) }));
const repeat = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const line = (path, w = 1) =>
  '<path d="' + path + '" stroke="currentColor" stroke-width="' + w + '" fill="none"/>';
const building = (path) => '<path d="' + path + '" fill="currentColor"/>';
const lights = (x, y, w, h) =>
  '<g class="xpui-world-windows">' +
  repeat(h, (r) =>
    repeat(w, (c) =>
      (c * 7 + r * 3 + x) % 5 < 2
        ? '<rect x="' + (x + c * 3) + '" y="' + (y + r * 4) + '" width="1" height="2"/>'
        : '',
    ),
  ) +
  '</g>';

// Custom silhouettes share a horizon, so switching the hour never moves a row.
function skyline(i) {
  const city = [
    building(
      'M14 108V87H24V78H41V92H53V68H66V77H76V54H82V36H93V58H98V84H105V62H116V80H125V46H128V32H131V26H138V32H141V46H144V78H152V54H168V89H178V60H191V74H206V108Z',
    ) +
      line('M134.5 29V7M133 29V19M136 29V19M86 37V25M92 37V21M112 62V51M160 54V42') +
      lights(129, 47, 5, 14) +
      lights(83, 41, 4, 15) +
      lights(154, 59, 4, 11),
    '<g transform="translate(91 57)" fill="none" stroke="currentColor">' +
      '<circle r="28" stroke-width="1.8"/><circle r="25" stroke-width=".7"/>' +
      repeat(
        18,
        (n) =>
          '<g transform="rotate(' +
          20 * n +
          ')"><path d="M0 0V28" stroke-width=".6"/><rect x="-1.2" y="-30" width="2.4" height="2.4"/></g>',
      ) +
      '</g>' +
      line('M81 92L91 57L102 92', 3) +
      building(
        'M5 108V92H32V84H46V89H69V83H82V88H105V78H110V71H113V79H118V69H120V78H135V62H137V37H135L138 32L142 22L144 7L146 22L151 32L153 37H151V62H153V79H161V67L167 54L172 67V78H190V69H210V108Z',
      ) +
      '<circle cx="144" cy="44" r="5.2" fill="#ffe4a0"/>' +
      '<g class="xpui-world-hands">' +
      line('M144 44V40', 1) +
      line('M144 44V41.2', 1.4) +
      '</g>' +
      lights(119, 81, 6, 4) +
      lights(139, 57, 4, 10),
    building(
      'M0 108V85H26V90H51V73H63V81H70V67H80V77H87V56H90V50H98V56H101V77H114V91H138V77H150V64H164V76H169V81H175V53H187V68H201V108Z',
    ) +
      line(
        'M108 99Q126 68 127 27Q128 68 146 99M112 90Q127 64 142 90M117 77L134 65L122 55L130 46L125 38M137 77L120 65L132 55L124 46L129 38',
        2,
      ) +
      line('M127 40V5M125 32H129', 1.8) +
      line('M116 64H138M121 44H133', 5) +
      lights(88, 59, 4, 9) +
      lights(152, 68, 4, 6) +
      lights(176, 57, 4, 12) +
      '<path d="M127 6v6M119 64h16M123 44h8" stroke="#ff7354" stroke-width="2"/>',
  ][i];
  const far = repeat(25, (k) => {
    const height = 12 + ((k * 53 + i * 11) % 33);
    return '<rect x="' + k * 9 + '" y="' + (108 - height) + '" width="10" height="' + height + '"/>';
  });
  return (
    '<svg viewBox="0 0 200 108" aria-hidden="true" preserveAspectRatio="xMaxYMax meet">' +
    '<g fill="currentColor" opacity=".32">' +
    far +
    '</g>' +
    city +
    '</svg>'
  );
}

export function mount(host, _pictures, options = {}) {
  if (Object.hasOwn(options, 'instant')) {
    const issue = validateRecords(options);
    if (issue) return showIssue(host, issue);
  }
  host.classList.add('xpui-world');
  const demo = options.instant ? Date.parse(options.instant) : undefined;
  const numbers = counts();
  const twelve = options.format === '12h';
  let minutes = 0,
    anchor = demo ?? Date.now(),
    timer;
  const rows = faces.map(({ city, read }, i) => {
    const date = h('span', { class: 'xpui-world-date' });
    const time = h('span', { class: 'xpui-world-time' });
    const suffix = h('span', { class: 'xpui-world-suffix' });
    const scene = h(
      'span',
      { class: 'xpui-world-scene', 'aria-hidden': true },
      h('i', { class: 'xpui-world-orb' }),
      String(options.cities) !== 'false' ? h('span', { class: 'xpui-world-line', html: skyline(i) }) : null,
    );
    const row = h(
      'div',
      { class: 'xpui-world-city' },
      scene,
      h('div', { class: 'xpui-world-place' }, city, date),
      h('div', { class: 'xpui-world-digits' }, time, suffix),
    );
    return { row, time, date, suffix, read, city, hands: scene.querySelectorAll('.xpui-world-hands path') };
  });
  const local = clockIn();
  const localTime = h('span', { class: 'xpui-world-local' });
  const offset = h('span', { class: 'sample-label' });
  const status = h('div', { class: 'xpui-world-status' }, localTime, offset);
  const back = key(
    'Back to now',
    [mark('M4 4v5h5M4 9a6.4 6.4 0 1 1 1.8 6'), h('span', {}, 'Now')],
    () => set(0),
    'xpui-world-back',
  );
  const scrub = h('input', {
    type: 'range',
    min: -720,
    max: 720,
    step: 15,
    value: 0,
    'aria-label': 'Compare times',
  });
  const smaller = arrow('One hour earlier', -1, () => set(minutes - 60));
  const later = arrow('One hour later', 1, () => set(minutes + 60));
  const ticks = h(
    'span',
    { class: 'xpui-world-marks', 'aria-hidden': true },
    Array.from({ length: 49 }, () => h('i')),
  );
  const timeline = h('div', { class: 'xpui-world-scale' }, ticks, scrub);
  const head = h('div', { class: 'xpui-tool-row' }, status, back);
  host.replaceChildren(
    ...rows.map((r) => r.row),
    h('div', { class: 'xpui-tool-row' }, smaller, timeline, later),
    head,
  );
  function show() {
    const instant = anchor + minutes * 60000;
    const labels = [];
    for (const { row, time, date, suffix, read, city, hands } of rows) {
      const stamp = read(instant, twelve);
      const { hour } = stamp;
      const night = hour < 6 || hour >= 19;
      row.dataset.sky = night ? 'night' : hour < 8 ? 'dawn' : hour >= 17 ? 'dusk' : 'day';
      const t = night ? ((hour + 5) % 24) / 11 : (hour - 6) / 13;
      row.style.setProperty('--sun-x', 36 + t * 42 + '%');
      row.style.setProperty('--sun-y', 47 - 32 * Math.sin(t * Math.PI) + '%');
      hands.forEach((hand, i) =>
        hand.setAttribute('transform', 'rotate(' + hour * (i ? 30 : 360) + ' 144 44)'),
      );
      date.textContent = stamp.date + ' ' + stamp.month;
      date.title = stamp.month + ' · ' + stamp.zone;
      numbers.set(time, stamp.time);
      suffix.textContent = stamp.suffix;
      labels.push(city + ' ' + stamp.date + ' ' + stamp.time + stamp.suffix);
    }
    const here = local(instant, twelve);
    const description = shift(minutes);
    scrub.value = minutes;
    scrub.setAttribute('aria-valuetext', description + '. ' + labels.join('. '));
    timeline.style.setProperty('--at', ((minutes + 720) / 1440) * 100 + '%');
    numbers.set(localTime, 'You · ' + here.time + (here.suffix ? ' ' + here.suffix : ''));
    offset.textContent = minutes ? description : demo !== undefined ? 'Example' : here.zone;
    back.disabled = !minutes;
    back.lastChild.textContent = demo !== undefined ? 'Reset' : 'Now';
    back.setAttribute('aria-label', demo !== undefined ? 'Reset time' : 'Back to now');
    smaller.disabled = minutes === -720;
    later.disabled = minutes === 720;
    return instant;
  }
  function tick() {
    clearTimeout(timer);
    if (minutes || demo !== undefined || document.hidden) return;
    anchor = Date.now();
    show();
    timer = setTimeout(tick, 60010 - (anchor % 60000));
  }
  function set(value) {
    clearTimeout(timer);
    if (!minutes || !value) anchor = demo ?? Date.now();
    minutes = Math.min(720, Math.max(-720, value));
    const instant = show();
    if (!minutes && demo === undefined) timer = setTimeout(tick, 60010 - (anchor % 60000));
    host.dispatchEvent(new CustomEvent('timechange', { bubbles: true, detail: { instant, minutes } }));
  }
  scrub.oninput = () => set(Number(scrub.value));
  scrub.onkeydown = (e) => {
    if (e.key === '0') set(0);
  };
  if (demo !== undefined || document.hidden) show();
  if (demo === undefined) {
    tick();
    document.addEventListener('visibilitychange', tick);
  }
  return {
    destroy() {
      document.removeEventListener('visibilitychange', tick);
      clearTimeout(timer);
      numbers.destroy();
    },
  };
}
