import { action as primary } from '../studio-action.js';
import { h } from '../../pieces/core.js';
import { key, mark } from '../specimen.js';
import { studio, photo, select, code, head, state, reveal, row } from '../studio.js';

export const id = 'stories',
  name = 'Stories',
  about = 'Tap through prints';
export const use =
  'Tap the left or right side of the artwork to browse the series. The progress bars show which print is open.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'mode', 'Print', 'first', ['First', 'Second', 'Third', 'Fourth'], 'Choose the starting print.'),
];
export const variants = [
  ['First', { mode: 'first' }],
  ['Second', { mode: 'second' }],
  ['Third', { mode: 'third' }],
  ['Fourth', { mode: 'fourth' }],
];
export const connect = `const demo = document.querySelector('#stories');
mount(demo, pictures, demo.dataset);
demo.addEventListener('storieschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'storieschange');
  let index = Math.max(0, ['first', 'second', 'third', 'fourth'].indexOf(options.mode));
  const image = photo(pictures[index]),
    title = head(''),
    count = code('');
  const segments = pictures.slice(0, 4).map(() => h('i'));
  const prev = key('Previous story', mark('M15 5l-7 7 7 7'), () => go(-1), 'hit-zone');
  const next = key('Next story', mark('M9 5l7 7-7 7'), () => go(1), 'hit-zone');
  const deck = h(
    'div',
    { class: 'story-cover st-cut' },
    image,
    h('div', { class: 'segments' }, segments),
    prev,
    next,
    h('div', { class: 'caption-bar' }, count, title),
  );
  const beats = ['First light', 'The crossing', 'The break', 'After dark'];
  const captions = [
    'A figure looks up. The sky is starting to burn.',
    'A doorway opens in the blue. There is one way through.',
    'The last of the blue gives way to fire.',
    'By midnight the fire has settled into streetlights.',
  ];
  const caption = h('p', { role: 'status', class: 'story-line' });
  const saved = new Set(),
    note = state('');
  const save = primary(onClose, ['Save print', 'Unsave'], () => {
    if (saved.has(index)) saved.delete(index);
    else saved.add(index);
    reflect();
  });
  function reflect() {
    note.textContent = saved.size + ' saved';
    save.say(saved.has(index) ? 'Unsave' : 'Save print');
  }
  function go(d) {
    index = (index + d + 4) % 4;
    const p = pictures[index];
    reflect();
    image.src = p.src;
    image.alt = p.alt;
    title.textContent = p.name;
    count.textContent = p.title + '   0' + (index + 1) + ' / 04';
    caption.textContent = beats[index] + ' · ' + captions[index];
    segments.forEach((s, i) => s.classList.toggle('seen', i <= index));
    if (d) {
      reveal(title);
      reveal(image);
      emit({ index, title: p.name, chapter: beats[index], complete: index === 3 });
    }
  }
  host.replaceChildren(deck, caption, row(note, save));
  go(0);
  return { destroy: dispose };
}
