import { mark, key, press } from '../specimen.js';
import { studio, select, stack, icons, row, pile, hint, code, head, panel, reveal } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { tile } from '../workshop.js';

export const id = 'inbox-page',
  name = 'Inbox page',
  about = 'Read and archive';
export const use = 'Read a message or archive it. When the inbox is clear, restore the three messages.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Lou', 'Ari', 'Kit'];
export const settings = (t) => [
  select(t, 'mode', 'First message', 'lou', modes, 'Choose the starting first message.'),
];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#inbox-page');
mount(demo, [], demo.dataset);
demo.addEventListener('inboxpagechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'inboxpagechange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const notes = [
      ['Print run', 'We have paper for 24 more prints.'],
      ['Proof', 'The second proof looks good.'],
      ['Frame', 'Can we try ash instead of oak?'],
    ],
    archived = [],
    list = pile(),
    count = code(''),
    body = panel();
  const action = primary(onClose, ['Archive', 'Restore all'], () => {
    if (index < 0) {
      archived.length = 0;
      index = 0;
    } else {
      archived.push(index);
      index = modes.findIndex((_, i) => !archived.includes(i));
    }
    show();
    emit({ archived: archived.map((i) => modes[i]) });
  });
  function read(i) {
    index = i;
    for (const b of list.children) press(b, b === messages[i]);
    body.replaceChildren(
      i < 0 ? head('Inbox clear') : stack(modes[i], notes[i][0]),
      hint(i < 0 ? 'All messages archived.' : notes[i][1]),
    );
    reveal(body);
  }
  const messages = modes.map((name, i) =>
    key(null, [tile(name[0], true), stack(name, notes[i][0]), mark(icons.arrow)], () => read(i), 'st-wide'),
  );
  function show() {
    const left = messages.length - archived.length;
    count.textContent = left + ' left';
    action.say(left ? 'Archive' : 'Restore all');
    list.replaceChildren(...messages.filter((_, i) => !archived.includes(i)));
    list.hidden = !left;
    read(index);
  }
  host.replaceChildren(row(head('Inbox'), count), list, body, action);
  show();
  return { destroy: dispose };
}
