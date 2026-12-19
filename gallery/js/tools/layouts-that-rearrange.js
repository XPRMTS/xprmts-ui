import { h } from '../../pieces/core.js';
import { key, choices } from '../specimen.js';
import { studio, photo, select, row, code, state } from '../studio.js';

export const id = 'layouts-that-rearrange',
  name = 'Layouts that rearrange',
  about = 'Reflow';
export const use =
  'Switch arrangements or select any print to make it the lead image. Each print keeps its place in the reading order.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'mode', 'Layout', 'mosaic', ['Mosaic', 'Grid', 'Strips'], 'Choose the starting layout.'),
];
export const variants = [
  ['Mosaic', { mode: 'mosaic' }],
  ['Grid', { mode: 'grid' }],
  ['Strips', { mode: 'strips' }],
];
export const connect = `const demo = document.querySelector('#layouts-that-rearrange');
mount(demo, pictures, demo.dataset);
demo.addEventListener('layoutsthatrearrangechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'layoutsthatrearrangechange');
  let lead = 1;
  const columns = [
    [
      [0, 0, 58, 100],
      [58, 0, 42, 34],
      [58, 34, 42, 32],
      [58, 66, 42, 34],
    ],
    [
      [0, 0, 50, 50],
      [50, 0, 50, 50],
      [0, 50, 50, 50],
      [50, 50, 50, 50],
    ],
    [
      [0, 0, 25, 100],
      [25, 0, 25, 100],
      [50, 0, 25, 100],
      [75, 0, 25, 100],
    ],
  ];
  const labels = ['Mosaic', 'Grid', 'Strips'],
    title = state('');
  const items = pictures.slice(0, 4).map((p, i) =>
    key(
      'Lead ' + (i + 1),
      photo(p),
      () => {
        lead = i;
        show(0, true);
      },
      'st-cut',
    ),
  );
  const group = choices('Layout', labels, (i) => show(i, true));
  function show(i, send) {
    group.show(i);
    title.textContent = pictures[lead].name;
    items.forEach((el, j) => {
      const [x, y, w, h] = columns[i][(j - lead + 4) % 4];
      Object.assign(el.style, {
        left: 'calc(' + x + '% + ' + x * 0.06 + 'px)',
        top: 'calc(' + y + '% + ' + y * 0.06 + 'px)',
        width: 'calc(' + w + '% - ' + (100 - w) * 0.06 + 'px)',
        height: 'calc(' + h + '% - ' + (100 - h) * 0.06 + 'px)',
      });
    });
    if (send) emit({ layout: labels[i], lead });
  }
  host.replaceChildren(h('div', { class: 'tiles' }, items), row(code('Lead'), title), group.row);
  show(Math.max(0, ['mosaic', 'grid', 'strips'].indexOf(options.mode)), false);
  return { destroy: dispose };
}
