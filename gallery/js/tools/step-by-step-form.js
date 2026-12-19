import { captionField, previewField } from '../preview-field.js';
import { action as primary } from '../studio-action.js';
import { h } from '../../pieces/core.js';
import { key, choices } from '../specimen.js';
import { studio, photo, stack, select, row, pile, code, head, reveal } from '../studio.js';

export const id = 'step-by-step-form',
  name = 'Step-by-step form',
  about = 'Plan a print';
export const use =
  'Choose a size, add a dedication and review your print. Back preserves the previous answers. No order is placed.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'mode', 'Size', 'a4', ['A4', 'A3', 'A2'], 'Choose the starting size.'),
];
export const variants = [
  ['A4', { mode: 'a4' }],
  ['A3', { mode: 'a3' }],
  ['A2', { mode: 'a2' }],
];
export const connect = `const demo = document.querySelector('#step-by-step-form');
mount(demo, pictures, demo.dataset);
demo.addEventListener('stepbystepformchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'stepbystepformchange');
  let stage = 0,
    index = Math.max(0, ['a4', 'a3', 'a2'].indexOf(options.mode));
  const sizes = ['A4', 'A3', 'A2'];
  const field = captionField('Dedication');
  onClose(() => field.api.destroy());
  const group = choices('Size', sizes, (i) => {
    index = i;
    group.show(i);
  });
  const title = head(''),
    page = code(''),
    content = pile(),
    image = photo(pictures[2]);
  const next = primary(onClose, ['Continue', 'Review', 'Confirm', 'Start over'], () => {
    if (stage === 2) emit({ size: sizes[index], dedication: field.input.value });
    if (stage === 3) {
      field.input.value = '';
      index = Math.max(0, ['a4', 'a3', 'a2'].indexOf(options.mode));
    }
    stage = (stage + 1) % 4;
    draw();
  });
  const back = key('Back', 'Back', () => {
    stage--;
    draw();
  });
  function draw() {
    title.textContent = ['Print size', 'Add a note', 'Review print', 'Proof saved'][stage];
    page.textContent = stage === 3 ? 'Done' : stage + 1 + ' / 3';
    back.disabled = !stage || stage === 3;
    next.say(['Continue', 'Review', 'Confirm', 'Start over'][stage]);
    group.show(index);
    content.replaceChildren(
      stage === 0
        ? group.row
        : stage === 1
          ? field.root
          : stack(sizes[index] + ' proof', field.input.value || 'No dedication'),
    );
    image.style.width = [23, 29, 34][index] + '%';
    reveal(content);
  }
  group.row.addEventListener('click', () => (image.style.width = [23, 29, 34][index] + '%'));
  host.replaceChildren(row(title, page), h('div', { class: 'print-bench' }, image), content, row(back, next));
  draw();
  return { destroy: dispose };
}
