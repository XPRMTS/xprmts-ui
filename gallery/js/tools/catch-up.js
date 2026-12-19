import { h } from '../../pieces/core.js';
import { key, mark, press } from '../specimen.js';
import { navigate } from '../agent-ui.js';
import { studio, select, row, code, head, hint, icons, reveal } from '../studio.js';
import { action } from '../studio-action.js';
import { label } from '../workshop.js';

export const id = 'catch-up',
  name = 'Catch up',
  about = 'Review updates';
export const use =
  'Read one update at a time. Mark it read to advance to the next unread channel, or reopen a channel to undo.';
export const keys = [
  ['Arrow keys', 'Change the selection.'],
  ['Space or Enter', 'Choose the focused item.'],
];
const modes = ['Design', 'Orders', 'Shop'];
export const settings = (t) => [
  select(t, 'mode', 'Channel', 'design', modes, 'Choose the starting channel.'),
];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#catch-up');
mount(demo, [], demo.dataset);
demo.addEventListener('catchupchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, number, onClose } = studio(host, id, 'catchupchange');
  const updates = options.updates ?? [
    {
      channel: 'Design',
      title: 'Cover approved',
      summary: 'Mina signed off on the blue cover. The press needs a paper test.',
      time: '09:10',
    },
    {
      channel: 'Orders',
      title: 'Two ready for pickup',
      summary: 'Six more orders need packing before the courier arrives.',
      time: '11:42',
    },
    {
      channel: 'Shop',
      title: 'New hours posted',
      summary: 'The studio opens Friday at noon. The shop page now shows the same hours.',
      time: '14:05',
    },
  ];
  if (!updates.length) {
    host.replaceChildren(hint('All caught up'));
    return { destroy: dispose };
  }
  let index = Math.max(
    0,
    updates.findIndex((u) => u.channel.toLowerCase() === options.mode),
  );
  const read = new Set();
  const count = code(''),
    article = h('div', { class: 'brief-story', 'aria-live': 'polite' });
  const tabs = updates.map((u, i) =>
    key(u.channel, [h('i'), u.channel], () => show(i, 'open'), 'brief-section'),
  );
  const next = action(onClose, ['Mark read', 'Mark unread'], () => {
    if (read.delete(index)) return show(index, 'unread');
    read.add(index);
    const following = updates.findIndex((_, j) => !read.has((index + j + 1) % updates.length));
    show(following < 0 ? index : (index + following + 1) % updates.length, 'read', index);
  });
  function show(i, action, changed = i) {
    index = i;
    const u = updates[i];
    number(count, read.size === updates.length ? 'All caught up' : updates.length - read.size + ' unread');
    tabs.forEach((b, j) => {
      press(b, i === j);
      b.toggleAttribute('data-read', read.has(j));
      b.setAttribute('aria-description', read.has(j) ? 'Read' : 'Unread');
    });
    article.replaceChildren(
      row(code(u.time), read.has(i) ? mark(icons.check) : null),
      head(u.title),
      hint(u.summary),
    );
    next.say(read.has(i) ? 'Mark unread' : 'Mark read');
    if (action) {
      reveal(article);
      emit({ index: changed, selection: updates[changed].channel, action, read: [...read], current: index });
    }
  }
  navigate(tabs);
  host.replaceChildren(
    row(label('While you were away'), count),
    h('div', { class: 'brief-nav' }, tabs),
    article,
    next,
  );
  show(index);
  return { destroy: dispose };
}
