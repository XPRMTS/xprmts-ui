import { mark } from '../specimen.js';
import { studio, select, code, head } from '../studio.js';
import { div, scrollBox } from '../workshop.js';

export const id = 'scroll-manifesto',
  name = 'Scroll manifesto',
  about = 'Read a statement';
export const use = 'Scroll the statement one line at a time.';
export const keys = [['Keyboard', 'Use the section buttons or focus the panel and use Page Down.']];
const modes = ['One', 'Two', 'Three'];
export const settings = (t) => [select(t, 'mode', 'Line', 'one', modes, 'Choose the starting line.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#scroll-manifesto');
mount(demo, [], demo.dataset);
demo.addEventListener('scrollmanifestochange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'scrollmanifestochange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const panes = modes.map((text, i) =>
    div('ws-page', code(text), head(['Start with a mark.', 'Give it room.', 'Keep the accident.'][i])),
  );
  scrollBox(host, modes, index, panes, emit, false);
  return { destroy: dispose };
}
