import { h } from '../../pieces/core.js';
import { key, mark, press } from '../specimen.js';
import { studio, photo, select, pile, state, reveal } from '../studio.js';

export const id = 'tree-view',
  name = 'Tree view',
  about = 'Browse files';
export const use =
  'Open a folder to browse the print files inside. Select a file to preview the image and its path.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'mode', 'Folder', 'proofs', ['Proofs', 'Prints', 'Archive'], 'Choose the starting folder.'),
];
export const variants = [
  ['Proofs', { mode: 'proofs' }],
  ['Prints', { mode: 'prints' }],
  ['Archive', { mode: 'archive' }],
];
export const connect = `const demo = document.querySelector('#tree-view');
mount(demo, pictures, demo.dataset);
demo.addEventListener('treeviewchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'treeviewchange');
  const folders = ['Proofs', 'Prints', 'Archive'],
    files = [
      ['Light.tif', 'Frame.tif'],
      ['FLUX.jpg', 'Limen.jpg'],
      ['Poster.pdf', 'Notes.pdf'],
    ];
  let selected = Math.max(0, ['proofs', 'prints', 'archive'].indexOf(options.mode)) * 2;
  const img = photo(pictures[selected % 4]),
    path = state('');
  const items = [];
  const branches = folders.map((s, i) => {
    const folder = key(
      s,
      [mark('M3 6h7l2 3h9v11H3Z'), s, mark('M5 9l7 7 7-7')],
      () => toggle(list.hidden),
      'st-wide',
    );
    const list = pile(
      ...files[i].map((f, j) => {
        const k = i * 2 + j,
          b = key(
            f,
            [photo(pictures[k % 4]), f],
            () => {
              selected = k;
              show(true);
            },
            'st-wide',
          );
        items.push(b);
        return b;
      }),
    );
    function toggle(open) {
      list.hidden = !open;
      folder.setAttribute('aria-expanded', open);
      if (open) reveal(list);
    }
    toggle(i === Math.max(0, ['proofs', 'prints', 'archive'].indexOf(options.mode)));
    return h('div', { class: 'branch' }, folder, list);
  });
  function show(send) {
    const folder = folders[selected >> 1],
      file = files[selected >> 1][selected % 2];
    items.forEach((b, j) => press(b, j === selected));
    img.src = pictures[selected % 4].src;
    img.alt = pictures[selected % 4].alt;
    path.textContent = folder + ' / ' + file;
    if (send) {
      reveal(img);
      emit({ folder, file });
    }
  }
  host.replaceChildren(h('div', { class: 'st-cut thumb-area' }, img), path, pile(branches));
  show(false);
  return { destroy: dispose };
}
