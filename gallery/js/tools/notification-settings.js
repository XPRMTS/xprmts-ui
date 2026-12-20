import { action as primary } from '../studio-action.js';
import { h } from '../../pieces/core.js';
import { key, mark, press } from '../specimen.js';
import { studio, select, icons, row, hint, code, head } from '../studio.js';

export const id = 'notification-settings',
  name = 'Notification settings',
  about = 'Alerts';
export const use =
  'Choose which events reach your inbox or phone. Mute the entire board and restore your previous choices.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'mode', 'Preset', 'quiet', ['Quiet', 'Orders', 'All'], 'Choose the starting preset.'),
];
export const variants = [
  ['Quiet', { mode: 'quiet' }],
  ['Orders', { mode: 'orders' }],
  ['All', { mode: 'all' }],
];
export const connect = `const demo = document.querySelector('#notification-settings');
mount(demo, [], demo.dataset);
demo.addEventListener('notificationsettingschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, pop, dispose, onClose } = studio(host, id, 'notificationsettingschange');
  const events = ['Sales', 'Proofs', 'Replies'],
    channels = ['Email', 'Push'];
  const stored = options.preferences;
  if (stored !== undefined && (!Array.isArray(stored?.matrix) || stored.matrix.length !== 6 ||
    ![...stored.matrix, stored.muted].every(value => typeof value === 'boolean')))
    throw TypeError('Provide six boolean channel preferences and a muted flag.');
  const matrix = stored ? [...stored.matrix] : [
    [true, false, false, false, false, false],
    [true, true, true, false, false, false],
    [true, true, true, true, true, true],
  ][Math.max(0, ['quiet', 'orders', 'all'].indexOf(options.mode))];
  let muted = stored?.muted ?? false;
  const count = code('');
  const buttons = matrix.map((_, i) =>
    key(
      events[i >> 1] + ' ' + channels[i % 2],
      mark(icons.check),
      () => {
        matrix[i] = !matrix[i];
        paint(true);
        pop(buttons[i].firstChild);
      },
      'st-on',
    ),
  );
  const mute = primary(onClose, ['Mute all', 'Restore alerts'], () => {
    muted = !muted;
    paint(true);
  });
  function paint(send) {
    buttons.forEach((b, i) => {
      press(b, !muted && matrix[i]);
      b.disabled = muted;
    });
    mute.say(muted ? 'Restore alerts' : 'Mute all');
    count.textContent = muted ? 'Muted' : matrix.filter(Boolean).length + ' of 6';
    if (send) emit({ matrix: [...matrix], muted });
  }
  host.replaceChildren(
    row(head('Studio alerts'), count),
    h(
      'div',
      { class: 'channels' },
      hint('Event'),
      channels.map(hint),
      events.map((s, i) => [s, buttons[2 * i], buttons[2 * i + 1]]),
    ),
    mute,
  );
  paint(false);
  return { destroy: dispose };
}
