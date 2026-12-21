import { captionField } from '../preview-field.js';
import { h } from '../../pieces/core.js';
import { key, mark, press, choices } from '../specimen.js';
import { studio, select, icons } from '../studio.js';

export const id = 'emoji-picker',
  name = 'Emoji picker',
  about = 'Add a reaction';
export const use = 'Place the cursor in your message or select text. Choose an emoji to insert it there.';
export const keys = [['Tab', 'Move to Message.'], ['Typing', 'Type a message and place the caret where the emoji should go.'], ['Space or Enter', 'Choose a group, then insert an emoji.']];
export const settings = (t) => [
  select(t, 'group', 'Group', 'faces', ['Faces', 'Hands', 'Nature'], 'Set the opening category.'),
];
export const variants = [
  ['Greeting', { group: 'hands', message: 'Hi there 👋' }],
  ['Outdoors', { group: 'nature', message: 'A walk in the woods 🍄' }],
  ['Blank note', { message: '' }],
];
export const connect = `const demo = document.querySelector('#emoji-picker');
mount(demo, [], demo.dataset);
demo.addEventListener('emojiinsert', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, pop, dispose, onClose } = studio(host, id, 'emojiinsert');
  const { root, input, api } = captionField('Message');
  input.value = options.message ?? 'Fresh off the press ';
  input.setSelectionRange(input.value.length, input.value.length);
  onClose(() => api.destroy());
  const groups = ['Faces', 'Hands', 'Nature'];
  const glyphs = [
    ['😀', '😂', '🥹', '😍', '🤓', '😎', '🤔', '😴', '😮', '😬', '🥳', '😌'],
    ['👋', '👌', '🤌', '✌️', '🤞', '🤙', '👍', '👏', '🙌', '🫶', '🤝', '🙏'],
    ['🌅', '🌙', '✨', '🔥', '🍄', '🌿', '🌻', '🌈', '🌊', '🦋', '🐝', '🌵'],
  ];
  const board = h('div', { class: 'emoji-board' });
  const clear = key(
    'Clear message',
    mark(icons.close),
    () => {
      input.value = '';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.focus();
    },
    'st-icon',
  );
  const messages = h('span', { role: 'status', class: 'ec-sr' });
  const tabs = choices('Emoji category', groups, show);
  host.replaceChildren(h('div', { class: 'st-row' }, root, clear), tabs.row, board, messages);
  function show(i) {
    tabs.show(i);
    board.replaceChildren(
      ...glyphs[i].map((emoji) =>
        key('Insert ' + emoji, emoji, (e) => {
          const start = input.selectionStart,
            end = input.selectionEnd;
          if (input.value.length + emoji.length - (end - start) > input.maxLength) {
            messages.textContent = 'Message is full';
            return;
          }
          input.setRangeText(emoji, start, end, 'end');
          input.dispatchEvent(new Event('input', { bubbles: true }));
          pop(e.currentTarget);
          messages.textContent = 'Added ' + emoji;
          emit({ emoji, message: input.value });
        }),
      ),
    );
  }
  show(
    Math.max(
      0,
      groups.findIndex((g) => g.toLowerCase() === options.group),
    ),
  );
  return { destroy: dispose };
}
