import { action as primary } from '../studio-action.js';
import { h } from '../../pieces/core.js';
import { key, mark, press } from '../specimen.js';
import { studio, photo, stack, select, icons } from '../studio.js';

export const id = 'follow-button',
  name = 'Follow button',
  about = 'Follow an artist';
export const use =
  'Follow the artist, then turn on the bell for new print drops. Unfollowing clears alerts. The demo keeps your choices here.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(
    t,
    'state',
    'Relationship',
    'new',
    ['New', 'Following', 'Alerts'],
    'Start with this level of updates.',
  ),
];
export const variants = [
  ['New artist', {}],
  ['In your feed', { state: 'following' }],
  ['All drops', { state: 'alerts' }],
];
export const connect = `const demo = document.querySelector('#follow-button');
mount(demo, pictures, demo.dataset);
demo.addEventListener('followchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, pop, dispose, onClose } = studio(host, id, 'followchange');
  let following = options.state === 'following' || options.state === 'alerts',
    alerts = options.state === 'alerts';
  const symbol = mark(icons.plus);
  const bell = key(
    'Print alerts',
    mark('M4 17h16l-2-4V9a6 6 0 0 0-12 0v4ZM10 20q2 3 4 0'),
    () => {
      alerts = !alerts;
      show(true);
      pop(bell);
    },
    'st-icon st-on',
  );
  const follow = primary(
    onClose,
    ['Follow', 'Following'],
    () => {
      following = !following;
      if (!following) alerts = false;
      show(true);
      pop(symbol);
    },
    { symbol },
  );
  const detail = h('span', { role: 'status' });
  const strip = h(
    'div',
    { class: 'follow-strip' },
    pictures.map((p) => photo(p)),
  );
  host.replaceChildren(strip, h('div', { class: 'st-row' }, stack('TETRA', detail), bell), follow);
  function show(emitChange) {
    press(follow.button, following);
    press(bell, alerts);
    bell.disabled = !following;
    follow.say(following ? 'Following' : 'Follow', following ? 'Following TETRA' : 'Follow TETRA');
    detail.textContent = alerts ? 'New print alerts on' : following ? 'In your feed' : 'Artist · 4 series';
    symbol.querySelector('path').setAttribute('d', following ? icons.check : icons.plus);
    strip.toggleAttribute('data-following', following);
    if (emitChange) emit({ following, alerts });
  }
  show(false);
  return { destroy: dispose };
}
