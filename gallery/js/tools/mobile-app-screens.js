import { h } from '../../pieces/core.js';
import { key, press, arrow, mark } from '../specimen.js';
import { studio, select, photo, state, row, reveal } from '../studio.js';

export const id = 'mobile-app-screens',
  name = 'Mobile app screens',
  about = 'Build a print show';
export const use =
  'Browse prints and save your picks. Choose a saved print to exhibit. Show follows your collection in order. Changes stay in the demo.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Home', 'Saved', 'Show'];
export const settings = (t) => [select(t, 'mode', 'Screen', 'home', modes, 'Choose the starting screen.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#mobile-app-screens');
mount(demo, pictures, demo.dataset);
demo.addEventListener('mobileappscreenschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'mobileappscreenschange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const prints = pictures.slice(0, 6);
  const saved = new Set([1, 2].filter((i) => prints[i]));
  let at = index === 0 ? 0 : ([...saved][0] ?? 0);
  const label = (i) => prints[i].title || prints[i].name || 'Print ' + (i + 1);
  const status = state(''),
    tally = h('span');
  const book = h('div', { class: 'app-book' });
  const screens = ['Discover prints', 'Your collection', 'Gallery view'];
  const symbols = [
    'M3 10l9-7 9 7v11h-6v-7H9v7H3z',
    'M5 3h14v18l-7-5-7 5z',
    'M3 4h18v16H3zM6 15l4-4 4 4 2-2 2 2',
  ];
  const nav = modes.map((title, i) => key(title, [mark(symbols[i]), title], () => go(i), 'app-link'));
  const art = prints.map((pic) => photo(pic, 'app-image', pic.alt || ''));
  const stage = h('div', { class: 'app-stage' }, art);
  const store = key(
    'Save print',
    mark(symbols[1]),
    () => {
      if (saved.has(at)) saved.delete(at);
      else saved.add(at);
      draw(true);
    },
    'app-save',
  );
  const title = h('b'),
    count = h('span');
  const caption = h('div', { class: 'app-caption' }, title, count);
  const buttons = row(arrow('Previous print', -1, step), caption, arrow('Next print', 1, step));
  const grid = h('div', { class: 'app-grid' });
  const blank = key(
    null,
    'Browse prints',
    () => {
      go(0);
      store.focus({ preventScroll: true });
    },
    'app-browse',
  );
  book.append(stage, grid, buttons, blank);
  const header = row(status, tally);
  header.classList.add('app-top');
  const shell = h('div', { class: 'app-device' }, header, book, h('div', { class: 'app-nav' }, nav));
  function sequence() {
    return index === 0 ? prints.map((_, i) => i) : [...saved];
  }
  function step(delta) {
    const list = sequence();
    at = list[(list.indexOf(at) + delta + list.length) % list.length];
    draw(true);
  }
  function go(i) {
    if (i === index) return;
    index = i;
    if (index === 2 && saved.size && !saved.has(at)) at = saved.values().next().value;
    draw(true);
    reveal(book);
  }
  function draw(send) {
    const list = sequence();
    const empty = list.length === 0;
    nav.forEach((button, i) => press(button, i === index));
    status.textContent = screens[index];
    tally.textContent = saved.size + ' saved';
    shell.dataset.page = modes[index];
    stage.hidden = buttons.hidden = index === 1 || empty;
    grid.hidden = index !== 1 || empty;
    blank.hidden = !empty;
    if (index === 1) {
      grid.replaceChildren(
        ...list.map((i) =>
          key('Show ' + label(i), photo(prints[i], '', ''), () => {
            at = i;
            go(2);
            nav[2].focus({ preventScroll: true });
          }),
        ),
      );
    }
    if (!stage.hidden) {
      art.forEach((img, i) => {
        img.toggleAttribute('data-front', at === i);
        img.setAttribute('aria-hidden', String(at !== i));
      });
      store.hidden = index !== 0;
      press(store, saved.has(at));
      title.textContent = label(at);
      count.textContent = list.indexOf(at) + 1 + ' / ' + list.length;
      buttons.querySelectorAll('button').forEach((button) => (button.disabled = list.length < 2));
    }
    if (send) emit({ selection: modes[index], index, print: stage.hidden ? null : at, saved: [...saved] });
  }
  stage.append(store);
  host.replaceChildren(shell);
  draw(false);
  return { destroy: dispose };
}
