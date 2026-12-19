import { action as primary } from '../studio-action.js';
import { h } from '../../pieces/core.js';
import { key, press, choices } from '../specimen.js';
import { studio, photo, select } from '../studio.js';

export const id = 'booking-bar',
  name = 'Booking bar',
  about = 'Book a visit';
export const use =
  'Choose a day and a studio visit time. Confirm to hold the slot in this demo. Change the booking to pick again.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'day', 'Visit', 'fri', ['Fri', 'Sat', 'Sun'], 'Choose the first available day.'),
  t.B('held', 'Confirmed', false, 'Show the booking receipt.'),
];
export const variants = [
  ['Morning', { day: 'sat' }],
  ['Afternoon', { day: 'sun', slot: 2 }],
  ['Booked', { held: true }],
];
export const connect = `const demo = document.querySelector('#booking-bar');
mount(demo, pictures, demo.dataset);
demo.addEventListener('bookingchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, pop, dispose, onClose } = studio(host, id, 'bookingchange');
  const days = ['Fri', 'Sat', 'Sun'],
    times = ['10:00', '12:30', '15:00'],
    taken = [1, 2, 0];
  let d = Math.max(
      0,
      days.findIndex((day) => day.toLowerCase() === options.day),
    ),
    slot = options.slot ?? Number(d === 2),
    held = String(options.held) === 'true';
  const day = choices('Visit day', days, (i) => {
    d = i;
    if (taken[d] === slot) slot = (slot + 1) % 3;
    show(true);
  });
  const slots = times.map((t, i) =>
    key(
      t,
      t,
      () => {
        slot = i;
        show(true);
      },
      'st-on',
    ),
  );
  const prompt = h('span'),
    summary = h('strong', { role: 'status' });
  const book = primary(onClose, ['Book visit', 'Change booking'], () => {
    held = !held;
    show(true);
    pop(summary);
  });
  const optionsBox = h('div', { class: 'visit-options' }, day.row, h('div', { class: 'st-row' }, slots));
  const pass = h('div', { class: 'visit-pass st-cut' }, photo(pictures[0]), prompt, summary);
  host.replaceChildren(pass, optionsBox, book);
  function show(change) {
    day.show(d);
    slots.forEach((b, i) => {
      b.disabled = taken[d] === i;
      press(b, i === slot);
    });
    prompt.textContent = held ? 'Visit confirmed' : 'Studio visit · 45 min';
    summary.textContent = days[d] + ' · ' + times[slot];
    book.say(held ? 'Change booking' : 'Book visit');
    optionsBox.hidden = held;
    pass.toggleAttribute('data-held', held);
    if (change) emit({ day: days[d], time: times[slot], confirmed: held });
  }
  show(false);
  return { destroy: dispose };
}
