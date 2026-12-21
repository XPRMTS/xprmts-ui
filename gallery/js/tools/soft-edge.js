import { h, still } from '../../pieces/core.js';
import { studio, select, code, stepper } from '../studio.js';
import { div, label } from '../workshop.js';

export const id = 'soft-edge',
  name = 'Soft edge',
  about = 'Fade the edges';
export const use = 'Scroll the sample list. An edge fades only while more items remain in that direction.';
export const keys = [['Tab', 'Move to Samples.'], ['Arrow keys', 'Scroll the list to see which edge fades.'], ['Space or Enter', 'Choose Earlier or Later to move through the list.']];
const modes = ['Top', 'Middle', 'End'];
export const settings = (t) => [
  select(t, 'mode', 'Start', 'top', modes, 'Start at the top, middle or end of the list.'),
];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#soft-edge');
mount(demo, [], demo.dataset);
demo.addEventListener('softedgechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'softedgechange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const rows = [
    'A1 · Cotton',
    'A2 · Luster',
    'A3 · Silk',
    'A4 · Rag',
    'A5 · Pearl',
    'A6 · Oak',
    'A7 · Maple',
    'A8 · Walnut',
    'A9 · Pine',
  ];
  const box = h(
      'div',
      { class: 'samples', tabindex: 0, 'aria-label': 'Samples' },
      rows.map((text) => div('stock', label(text))),
    ),
    read = code('');
  function sync() {
    const v = box.scrollTop / Math.max(1, box.scrollHeight - box.clientHeight);
    box.style.setProperty('--start', v < 0.01 ? '0px' : '45px');
    box.style.setProperty('--end', v > 0.99 ? '0px' : '45px');
    read.textContent = Math.round(v * 100) + '%';
  }
  box.onscroll = sync;
  const buttons = stepper(read, 'Earlier', 'Later', (d) => {
    box.scrollBy({ top: d * 156, behavior: still.matches ? 'instant' : 'smooth' });
    emit({ direction: d });
  });
  host.replaceChildren(box, buttons);
  requestAnimationFrame(() => {
    box.scrollTop = [0, 156, 312][index];
    sync();
  });
  return { destroy: dispose };
}
