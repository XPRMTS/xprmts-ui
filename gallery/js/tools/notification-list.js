import { action as primary } from '../studio-action.js';
import { h } from '../../pieces/core.js';
import { key } from '../specimen.js';
import { studio, photo, stack, select, row, pile, code, head, state, reveal } from '../studio.js';

export const id = 'notification-list',
  name = 'Notification list',
  about = 'Read updates';
export const use = 'Open an update to read the full note. Mark the rest as read or restore the sample inbox.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'mode', 'Inbox', 'new', ['New', 'One left', 'Read'], 'Choose the starting inbox.'),
];
export const variants = [
  ['New', { mode: 'new' }],
  ['One left', { mode: 'one left' }],
  ['Read', { mode: 'read' }],
];
export const connect = `const demo = document.querySelector('#notification-list');
mount(demo, pictures, demo.dataset);
demo.addEventListener('notificationlistchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, number, dispose, onClose } = studio(host, id, 'notificationlistchange');
  let open = -1;
  const unread = [3, 1, 0][Math.max(0, ['new', 'one left', 'read'].indexOf(options.mode))];
  const messages = ['Proof ready', 'Comment from Kai', 'Edition packed'];
  const details = [
    'The color proof is ready for review.',
    '“Keep the deep blue in the margin.”',
    'Your last three prints are in the mail.',
  ];
  const flags = messages.map((_, i) => i < unread);
  const total = code(''),
    all = primary(onClose, ['Mark all read', 'Reset inbox'], () => {
      flags.fill(!flags.some(Boolean));
      open = -1;
      draw(true);
    });
  const notes = messages.map((s, i) =>
    key(
      null,
      [photo(pictures[i], '', ''), stack(s, ['Just now', '18 min ago', 'Yesterday'][i]), h('i')],
      () => {
        open = open === i ? -1 : i;
        flags[i] = false;
        draw(true);
      },
      'st-wide',
    ),
  );
  const note = state('');
  function draw(send) {
    const n = flags.filter(Boolean).length;
    number(total, n);
    all.say(n ? 'Mark all read' : 'Reset inbox');
    notes.forEach((b, i) => {
      b.lastChild.hidden = !flags[i];
      b.setAttribute('aria-expanded', i === open);
    });
    note.hidden = open < 0;
    note.textContent = details[open] ?? '';
    if (send) {
      reveal(note);
      emit({ unread: n, open });
    }
  }
  host.replaceChildren(row(head('Updates'), total), pile(...notes), note, all);
  draw(false);
  return { destroy: dispose };
}
