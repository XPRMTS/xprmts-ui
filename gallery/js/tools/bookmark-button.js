import { h } from '../../pieces/core.js';
import { key, mark, press, arrow } from '../specimen.js';
import { studio, photo, select, icons } from '../studio.js';

export const id = 'bookmark-button',
  name = 'Bookmark button',
  about = 'Save a series';
export const use =
  'Press the ribbon to save a series to your local list. Switch prints to see which ones you kept.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'shelf', 'Saved prints', 'one', ['None', 'One', 'All'], 'Start with a saved collection.'),
];
export const variants = [
  ['Empty shelf', { shelf: 'none' }],
  ['Saved', { index: 1 }],
  ['Complete', { shelf: 'all', index: 3 }],
];
export const connect = `const demo = document.querySelector('#bookmark-button');
mount(demo, pictures, demo.dataset);
demo.addEventListener('bookmarkchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, pop, dispose } = studio(host, id, 'bookmarkchange');
  let index = options.index ?? 0;
  const saved = new Set(options.shelf === 'all' ? pictures : options.shelf === 'none' ? [] : [pictures[1]]);
  const tab = key('Save print', mark(icons.save), toggle, 'st-ribbon');
  const frames = pictures.map((p) => photo(p));
  const title = h('strong'),
    count = h('span', { class: 'st-sub', role: 'status' });
  const stage = h('div', { class: 'st-cut' }, frames, tab, title);
  function move(d) {
    index = (index + d + pictures.length) % pictures.length;
    show();
  }
  function toggle() {
    const pic = pictures[index];
    if (!saved.delete(pic)) saved.add(pic);
    show();
    pop(tab);
    emit({ saved: [...saved].map((p) => p.name) });
  }
  function show() {
    press(tab, saved.has(pictures[index]));
    frames.forEach((f, i) => f.toggleAttribute('data-show', i === index));
    title.textContent = pictures[index].name;
    count.textContent = saved.size + ' of ' + pictures.length + ' saved';
  }
  host.replaceChildren(
    stage,
    h(
      'div',
      { class: 'xpui-tool-row' },
      arrow('Previous print', -1, move),
      count,
      arrow('Next print', 1, move),
    ),
  );
  show();
  return { destroy: dispose };
}
