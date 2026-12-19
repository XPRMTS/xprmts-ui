import { h } from '../../pieces/core.js';
import { counterKey, mark, press } from '../specimen.js';
import { studio, photo, select, icons } from '../studio.js';

export const id = 'upvote-button',
  name = 'Upvote button',
  about = 'Vote it up';
export const use =
  'Back one print request. Your vote moves it up the list. Press the same arrow to take it back.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'vote', 'Your vote', 'none', ['None', 'Atlas', 'Book'], 'Choose an idea to support.'),
];
export const variants = [
  ['Leading', { vote: 'book' }],
  ['Tied', { vote: 'atlas' }],
  ['Fresh list', { scores: [0, 0, 0] }],
];
export const connect = `const demo = document.querySelector('#upvote-button');
mount(demo, pictures, demo.dataset);
demo.addEventListener('upvotechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, number, pop, dispose } = studio(host, id, 'upvotechange');
  const names = ['A field book', 'A color atlas', 'A studio tour'];
  const scores = options.scores ?? [87, 86, 86];
  let current = ['book', 'atlas'].indexOf(options.vote);
  const status = h('span', { class: 'st-sub', role: 'status' });
  const rows = names.map((text, i) => {
    const total = h('span'),
      btn = counterKey(
        'Upvote ' + text,
        [mark(icons.up), total],
        () => {
          current = current === i ? -1 : i;
          show(true);
          pop(btn.querySelector('.sample-mark'));
        },
        'st-on',
      );
    const row = h('div', { class: 'st-row' }, photo(pictures[i]), h('strong', {}, text), btn);
    return { row, btn, total, i };
  });
  const board = h(
    'div',
    { class: 'vote-board' },
    rows.map((r) => r.row),
  );
  host.replaceChildren(h('strong', {}, 'Studio requests'), board, status);
  function show(change) {
    const score = (i) => scores[i] + Number(i === current);
    const rank = [...rows].sort(
      (a, b) => score(b.i) - score(a.i) || Number(b.i === current) - Number(a.i === current),
    );
    rank.forEach(({ btn, total, row, i }, k) => {
      press(btn, current === i);
      number(total, score(i));
      row.style.transform = 'translateY(' + k * 100 + '%)';
    });
    status.textContent = current < 0 ? 'One vote per person' : 'Your vote · ' + names[current];
    if (change) emit({ request: names[current] ?? null, score: current < 0 ? null : score(current) });
  }
  show(false);
  return { destroy: dispose };
}
