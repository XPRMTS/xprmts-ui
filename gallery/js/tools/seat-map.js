import { actionKey } from '../studio-action.js';
import { h } from '../../pieces/core.js';
import { key, mark, press } from '../specimen.js';
import { counts } from '../charts/counts.js';
import { seats, plans, together, move, width } from '../seating.js';

export const id = 'seat-map',
  name = 'Seat map',
  about = 'Find seats together';
export const use =
  'Choose seats for $18 each. Select “Find a pair” to start near the center, then “Next pair” to compare. A slash marks a taken seat.';
export const keys = [
  ['Arrows', 'Move to the next open seat'],
  ['Space or Enter', 'Pick or release a seat'],
  ['Escape', 'Clear your picks'],
];
export const settings = (t) => [
  t.E(
    'house',
    'Availability',
    'open',
    [
      ['open', 'Open'],
      ['busy', 'Nearly full'],
      ['full', 'Sold out'],
    ],
    'See which seats are still open.',
  ),
  t.E(
    'group',
    'Find together',
    '2',
    [
      ['1', 'One'],
      ['2', 'Two'],
      ['3', 'Three'],
    ],
    'Find this many seats in the same row.',
  ),
];
export const variants = [
  ['First choice', { group: '1', picks: ['C3'] }],
  ['Last pair', { house: 'busy', picks: ['D4', 'D5'] }],
  ['Sold out', { house: 'full' }],
];
export const connect = `const map = document.querySelector('#seat-map');
mount(map, [], map.dataset);
map.addEventListener('seatchange', e => {
  const {seats, total} = e.detail;
  showSelection(seats, total);
});`;

export function mount(host, _pictures, options = {}) {
  host.classList.add('xpui-seats');
  const blocked = options.taken ?? plans[options.house] ?? plans.open;
  const group = Number(options.group) || 2;
  const matches = together(blocked, group);
  const sold = seats.every((s) => blocked.includes(s));
  const numbers = counts();
  let chosen = new Set((options.picks ?? []).filter((s) => seats.includes(s) && !blocked.includes(s)));
  let active = seats.findIndex((s) => chosen.has(s));
  if (active === -1) active = seats.findIndex((s) => !blocked.includes(s));
  const label = h('strong');
  const amount = h('strong', { class: 'xpui-seat-price', 'aria-hidden': true });
  const status = h('span', { class: 'ec-sr', role: 'status' });
  const screen = h('div', {
    class: 'xpui-seat-screen',
    'aria-hidden': true,
    html: '<svg viewBox="0 0 320 38" preserveAspectRatio="none"><path d="M15 26 Q160 -6 305 26" stroke="currentColor" stroke-width="4" stroke-linecap="round" fill="none"/></svg><span>Screen</span>',
  });
  const beam = h('div', { class: 'xpui-seat-light' }, h('i'));
  const places = seats.map((place, i) => {
    const taken = blocked.includes(place);
    const b = h(
      'button',
      {
        type: 'button',
        'data-seat': place,
        'aria-label': place + (taken ? ', taken' : ''),
        disabled: taken,
        tabindex: i === active ? 0 : -1,
        onclick: () => pick(place),
      },
      h(
        'span',
        { 'aria-hidden': true },
        taken ? mark('M6 18 18 6') : [h('b', {}, place), mark('M5 12l5 5 9-10')],
      ),
    );
    b.style.setProperty('--column', (i % width) - 2);
    b.style.setProperty('--curve', Math.pow((i % width) - 2, 2));
    if (!taken) {
      b.onfocus = () => {
        places[active].tabIndex = -1;
        b.tabIndex = 0;
        active = i;
        light(i);
      };
      b.onpointerenter = (e) => {
        if (e.pointerType === 'mouse') light(i);
      };
      b.onblur = b.onpointerleave = () => light();
      b.onkeydown = (e) => {
        if (e.key === 'Escape') {
          reset();
          return;
        }
        if (!e.key.startsWith('Arrow')) return;
        e.preventDefault();
        places[move(i, e.key, blocked)].focus();
      };
    }
    return b;
  });
  const grid = h(
    'div',
    { class: 'xpui-seat-grid', role: 'group', 'aria-label': 'Screening room' },
    beam,
    screen,
    places,
  );
  const clear = key('Clear seats', 'Clear', reset);
  const suggest = actionKey(null, '', suggestSeats);
  const summary = h('div', { class: 'xpui-tool-row xpui-seat-summary' }, label, amount, status);
  const heading = h(
    'div',
    { class: 'xpui-tool-row' },
    h('strong', {}, sold ? 'Screening room' : 'Choose seats'),
    h('span', { class: 'sample-label' }, sold ? 'Sold out' : '$18 each'),
  );
  host.replaceChildren(heading, grid);
  if (!sold) host.append(summary, h('div', { class: 'xpui-tool-row' }, clear, suggest));
  function light(i) {
    const indices = i === undefined ? [...chosen].map((s) => seats.indexOf(s)) : [i];
    const columns = indices.map((n) => n % width);
    const reach = indices.length ? Math.max(...indices.map((n) => Math.floor(n / width))) : -1;
    const left = columns.length ? Math.min(...columns) : 1;
    const right = columns.length ? Math.max(...columns) : 3;
    beam.style.setProperty('--start', (left + 0.26) * 20 + '%');
    beam.style.setProperty('--end', (right + 0.74) * 20 + '%');
    beam.style.setProperty('--reach', 28 + reach * 14 + '%');
  }
  function reset() {
    chosen.clear();
    show();
  }
  function pick(s) {
    if (chosen.has(s)) chosen.delete(s);
    else chosen.add(s);
    show();
  }
  function suggestSeats() {
    const current = matches.findIndex((g) => g.length === chosen.size && g.every((s) => chosen.has(s)));
    chosen = new Set(matches[(current + 1) % matches.length]);
    show();
  }
  function show(emit = true) {
    const picked = seats.filter((s) => chosen.has(s)),
      total = 18 * picked.length;
    places.forEach((b, i) => {
      if (!b.disabled) press(b, chosen.has(seats[i]));
    });
    clear.disabled = !picked.length;
    const match = matches.some((g) => g.length === picked.length && g.every((s) => chosen.has(s)));
    const noun = ['', 'seat', 'pair', 'trio'][group];
    suggest.disabled = !matches.length || (match && matches.length === 1);
    suggest.say(
      !matches.length
        ? 'No seats together'
        : match
          ? matches.length === 1
            ? 'Last ' + noun
            : 'Next ' + noun
          : 'Find a ' + noun,
    );
    label.textContent =
      picked.length > 5
        ? picked.length + ' seats selected'
        : picked.length
          ? picked.join(', ')
          : 'No seats selected';
    numbers.set(amount, '$' + total);
    status.textContent = (picked.length ? picked.join(', ') : label.textContent) + ', $' + total;
    light();
    if (emit)
      host.dispatchEvent(new CustomEvent('seatchange', { bubbles: true, detail: { seats: picked, total } }));
  }
  show(false);
  return {
    destroy() {
      suggest.destroy();
      numbers.destroy();
    },
  };
}
