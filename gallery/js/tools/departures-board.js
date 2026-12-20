import { accepts, departures_board as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { h, still, T } from '../../pieces/core.js';
import { arrow } from '../specimen.js';

export const id = 'departures-board',
  name = 'Departures board',
  about = 'Next train';
export const use = 'Choose another departure to flip the board. The train times are examples.';
export const keys = [
  ['Left and right', 'Earlier or later train'],
  ['Home and End', 'First or last train'],
];
export const settings = (t) => [
  t.E(
    'train',
    'Destination',
    '0',
    [
      ['0', 'Kyoto'],
      ['1', 'Osaka'],
      ['2', 'Tokyo'],
    ],
    'Choose a departure.',
  ),
  t.B('scene', 'View from the platform', true, 'Show the landscape above the board.'),
];
export const variants = [
  ['Sunset', { train: 0 }],
  ['After dark', { train: 2 }],
  ['Station clock', { train: 1, scene: false }],
];
export const connect = `const host = document.querySelector('#departures-board');
const board = mount(host, [], host.dataset);
board.show(1);
host.addEventListener('departurechange', e => {
  showPlatform(e.detail.platform);
});`;

const demoTrips = [
  { city: 'KYOTO', time: '17:42', platform: '03', name: 'Evening express' },
  { city: 'OSAKA', time: '18:16', platform: '08', name: 'Local service' },
  { city: 'TOKYO', time: '21:05', platform: '12', name: 'Night express' },
];
const repeat = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('');
// Original miniature platform views. Every scene meets the same track.
function scene(i) {
  const tower = [
    '<path d="M0 0v14m-1-6h2" stroke="currentColor"/>' +
      repeat(5, (j) => {
        const w = 8 + j * 2,
          y = 14 + 7 * j;
        return (
          '<path d="M0 ' +
          y +
          'q-' +
          (w - 2) +
          ' 5 -' +
          w +
          ' 3l3 3h' +
          (2 * w - 6) +
          'l3-3q-2 2 -' +
          w +
          '-3M-5 ' +
          (y + 5) +
          'h10v5h-10z"/>'
        );
      }),
    '<path d="M-18 54l2-14h6V23l-5-2L0 9l15 12-5 2v17h6l2 14M-17 27L0 17l17 10-2 2h-30zM-20 35L0 24l20 11-2 2h-36z"/>',
    '<path fill="none" stroke="currentColor" stroke-width="1.8" d="M0-8V9Q0 33-14 54M0 9Q0 33 14 54M-8 40L6 32-3 24 2 17M8 40L-6 32 3 24-2 17M-10 42h20M-6 30h12M-3 12h6"/>',
  ][i];
  const x = [238, 99, 222][i];
  const skyline = repeat(34, (k) => {
    const height = 4 + ((k * 73 + i * 31) % (i ? 26 : 9));
    const left = k * 10,
      bottom = 92 - height;
    return (
      '<rect x="' +
      left +
      '" y="' +
      bottom +
      '" width="11" height="' +
      height +
      '"/>' +
      (k % 3
        ? '<rect fill="#ffcc83" x="' + (left + 3) + '" y="' + (bottom + 3) + '" width="3" height="1"/>'
        : '')
    );
  });
  const stars = repeat(
    26,
    (k) =>
      '<circle fill="#ffe6c3" cx="' + ((k * 83) % 315) + '" cy="' + (4 + ((k * 59) % 40)) + '" r=".65"/>',
  );
  return (
    '<svg viewBox="0 0 320 120" aria-hidden="true" fill="currentColor">' +
    (i ? stars : '') +
    '<circle fill="#fff0c5" cx="' +
    [76, 215, 76][i] +
    '" cy="' +
    [46, 35, 27][i] +
    '" r="' +
    [26, 15, 12][i] +
    '"/>' +
    '<path opacity=".36" d="M0 76L43 51 73 66 119 42 150 50 211 28 253 54 290 45 320 57V100H0Z"/>' +
    '<path opacity=".62" d="M0 53L76 78 118 64 172 76 229 54 278 69 320 46V96H0Z"/>' +
    '<g transform="translate(' +
    x +
    ' 33)">' +
    tower +
    '</g>' +
    skyline +
    '<path d="M0 92h320v5H0zM0 100h320v20H0z"/>' +
    repeat(
      6,
      (k) =>
        '<path d="M' +
        k * 60 +
        ' 56v45m-2-39h10M' +
        k * 60 +
        ' 60q30 8 60 0" stroke="currentColor" fill="none"/>',
    ) +
    '</svg>'
  );
}

function flap() {
  const half = (side) => h('span', { class: 'xpui-flap-' + side }, h('i'));
  const top = half('top'),
    bottom = half('bottom'),
    fall = half('top'),
    rise = half('bottom');
  const el = h('span', { class: 'xpui-flap' }, top, bottom, fall, rise);
  let current = '',
    turns = [];
  function render(next, delay, instant) {
    if (next === current) return;
    const old = current;
    current = next;
    turns.forEach((a) => a.cancel());
    turns = [];
    top.firstChild.textContent = bottom.firstChild.textContent = next;
    fall.hidden = rise.hidden = true;
    if (!old || instant || still.matches || !el.animate) return;
    // Old top falls toward the viewer. The reverse side lands below the seam.
    fall.firstChild.textContent = bottom.firstChild.textContent = old;
    rise.firstChild.textContent = next;
    fall.hidden = rise.hidden = false;
    const duration = T(150);
    const a = fall.animate([{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(-90deg)' }], {
      duration,
      delay: T(delay),
      fill: 'both',
      easing: 'ease-in',
    });
    const b = rise.animate([{ transform: 'rotateX(90deg)' }, { transform: 'rotateX(0deg)' }], {
      duration,
      delay: T(delay) + duration,
      fill: 'both',
      easing: 'ease-out',
    });
    turns = [a, b];
    b.onfinish = () => {
      if (turns[1] !== b) return;
      bottom.firstChild.textContent = next;
      fall.hidden = rise.hidden = true;
      a.cancel();
      b.cancel();
      turns = [];
    };
  }
  return {
    el,
    render,
    destroy() {
      turns.forEach((a) => a.cancel());
      turns = [];
    },
  };
}

export function mount(host, _pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Give three departures with a name, scheduled HH:MM time, delay in minutes (0–720), short platform and five capital letters for the flap display.',
    );
  const trips = input?.trains ?? demoTrips;
  host.classList.add('xpui-board');
  let current = -1;
  const letters = Array.from({ length: 5 }, flap);
  const scenic = String(options.scene) !== 'false';
  const views = scenic
    ? trips.map((_, i) =>
        h('div', { class: 'xpui-board-view', 'aria-hidden': true, 'data-view': i, html: scene(i) }),
      )
    : [];
  const railway = h(
    'div',
    { class: 'xpui-board-train' },
    Array.from({ length: 4 }, () => h('i')),
  );
  const station = h('div', { class: 'xpui-board-station' }, views, railway);
  const boards = h(
    'div',
    { class: 'xpui-board-tiles', 'aria-hidden': true },
    letters.map((l) => l.el),
  );
  const time = h('b'),
    platform = h('b'),
    label = h('strong');
  const read = h('span', { class: 'ec-sr', role: 'status' });
  const facts = h(
    'div',
    { class: 'xpui-board-facts', 'aria-hidden': true },
    h('span', {}, 'Departs', time),
    h('span', {}, 'Platform', platform),
  );
  const control = h(
    'div',
    { class: 'xpui-tool-row' },
    arrow('Previous departure', -1, step),
    label,
    arrow('Next departure', 1, step),
  );
  host.replaceChildren(
    h('div', { class: 'xpui-board-sign' }, scenic && station, boards, facts),
    control,
    read,
  );
  function step(by) {
    show((current + by + trips.length) % trips.length);
  }
  function show(i) {
    if (!Number.isInteger(i) || !trips[i] || i === current) return;
    const initial = current === -1;
    current = i;
    const trip = trips[i];
    host.dataset.train = i;
    letters.forEach((letter, k) => letter.render(trip.city[k], k * 46, initial));
    label.textContent = trip.name;
    const delay = trip.delayMinutes ?? 0;
    const minutes = Number(trip.time.slice(0, 2)) * 60 + Number(trip.time.slice(3)) + delay;
    const actual =
      String(Math.floor(minutes / 60) % 24).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
    time.textContent = actual;
    if (delay) label.textContent += ' · +' + delay + ' min';
    platform.textContent = trip.platform;
    read.textContent = trip.city + ', ' + actual + ', platform ' + trip.platform;
    if (scenic) {
      views.forEach((v, j) => v.toggleAttribute('data-active', j === i));
      if (still.matches) railway.getAnimations().forEach((a) => a.cancel());
      // Let the train finish its crossing on a rapid change. The track stays continuous.
      else if (!initial && !railway.getAnimations().length) {
        railway.animate(
          [
            { transform: 'translateX(0)', easing: 'ease-in' },
            { transform: 'translateX(125%)', offset: 0.45 },
            { transform: 'translateX(-125%)', offset: 0.45, easing: 'ease-out' },
            { transform: 'translateX(0)' },
          ],
          { duration: T(960) },
        );
      }
    }
    if (!initial)
      host.dispatchEvent(
        new CustomEvent('departurechange', {
          bubbles: true,
          detail: { ...trip, ...(input ? { actual } : {}) },
        }),
      );
  }
  control.onkeydown = (e) => {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    if (e.key === 'Home') show(0);
    else if (e.key === 'End') show(trips.length - 1);
    else step(e.key === 'ArrowRight' ? 1 : -1);
  };
  show(trips[options.train] ? Number(options.train) : 0);
  return {
    show,
    destroy() {
      letters.forEach((l) => l.destroy());
      railway.getAnimations().forEach((a) => a.cancel());
    },
  };
}
