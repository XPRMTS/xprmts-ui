import { h } from '../../pieces/core.js';
import { counterKey, press } from '../specimen.js';
import { studio, photo, stack, select } from '../studio.js';

export const id = 'emoji-reactions',
  name = 'Emoji reactions',
  about = 'React to a note';
export const use =
  'Tap any reaction to add it to the note. Tap again to remove yours. You can leave several different reactions.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'mood', 'Reactions', 'studio', ['Studio', 'Warm', 'Party'], 'Pick a set of reactions.'),
];
export const variants = [
  ['First reaction', { empty: true }],
  ['Hearts', { mood: 'warm', selected: [0, 1] }],
  ['Launch day', { mood: 'party', selected: [2] }],
];
export const connect = `const demo = document.querySelector('#emoji-reactions');
mount(demo, pictures, demo.dataset);
demo.addEventListener('reactionchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, number, pop, dispose } = studio(host, id, 'reactionchange');
  const set = { warm: ['❤️', '🫶', '😍'], party: ['🥳', '🎉', '🙌'] }[options.mood] ?? ['🔥', '👀', '💜'];
  const names = { warm: ['Love', 'Care', 'Adore'], party: ['Party', 'Celebrate', 'Cheer'] }[options.mood] ?? [
    'Fire',
    'Watching',
    'Heart',
  ];
  const mine = new Set(options.selected ?? []),
    base = options.empty ? [0, 0, 0] : [12, 8, 5];
  const status = h('span', { class: 'ec-sr', role: 'status' });
  const note = h(
    'div',
    { class: 'st-surface' },
    h('div', { class: 'st-row' }, photo(pictures[1]), stack('Mira', 'Studio · 9:42 AM')),
    h('p', {}, 'The first test print is dry. You can see the blue all the way through the paper.'),
  );
  const row = h(
    'div',
    { class: 'st-row' },
    set.map((emoji, i) => {
      const icon = h('span', { class: 'reaction-icon', 'aria-hidden': true }, emoji),
        score = h('span');
      const btn = counterKey(
        names[i],
        [icon, score],
        () => {
          if (!mine.delete(i)) mine.add(i);
          paint();
          pop(icon);
          const selected = [...mine].map((i) => names[i]);
          status.textContent = selected.join(', ') || 'Reactions removed';
          emit({ selected, totals: base.map((n, k) => n + Number(mine.has(k))) });
        },
        'st-on',
      );
      function paint() {
        press(btn, mine.has(i));
        number(score, base[i] + Number(mine.has(i)));
      }
      paint();
      return btn;
    }),
  );
  host.replaceChildren(note, row, status);
  return { destroy: dispose };
}
