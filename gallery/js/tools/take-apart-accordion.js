import { h } from '../../pieces/core.js';
import { key, mark } from '../specimen.js';
import { studio, photo, select, icons, pile, hint, code } from '../studio.js';

export const id = 'take-apart-accordion',
  name = 'Take-apart accordion',
  about = 'Layers';
export const use = 'Open one layer of a framed print at a time. The stack separates to show its position.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'mode', 'Layer', 'glass', ['Glass', 'Print', 'Backing'], 'Choose the starting layer.'),
];
export const variants = [
  ['Glass', { mode: 'glass' }],
  ['Print', { mode: 'print' }],
  ['Backing', { mode: 'backing' }],
];
export const connect = `const demo = document.querySelector('#take-apart-accordion');
mount(demo, pictures, demo.dataset);
demo.addEventListener('takeapartaccordionchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'takeapartaccordionchange');
  const labels = ['Glass', 'Print', 'Backing'],
    notes = [
      'Reduces glare and keeps dust off the surface.',
      'Cotton paper carries the pigment.',
      'A stiff board keeps the sheet flat.',
    ];
  let index = Math.max(0, ['glass', 'print', 'backing'].indexOf(options.mode));
  const layers = labels.map((s, i) => h('i', {}, i === 1 ? photo(pictures[1]) : null));
  const sections = labels.map((s, i) => {
    const b = key(
      null,
      [code('0' + (i + 1)), s, mark(icons.plus)],
      () => {
        index = index === i ? -1 : i;
        show();
        emit({ layer: labels[index] ?? null });
      },
      'st-wide',
    );
    return h('div', { class: 'part' }, b, h('div', { class: 'note' }, hint(notes[i])));
  });
  function show() {
    sections.forEach((el, i) => {
      el.firstChild.setAttribute('aria-expanded', index === i);
      el.lastChild.setAttribute('aria-hidden', index !== i);
      layers[i].style.setProperty('--lift', (i - 1) * 6 + (index < 0 ? 0 : Math.sign(i - index) * 7) + 'cqi');
      layers[i].classList.toggle('lit', i === index);
    });
  }
  host.replaceChildren(h('div', { class: 'cutaway', 'aria-hidden': true }, layers), pile(sections));
  show();
  return { destroy: dispose };
}
