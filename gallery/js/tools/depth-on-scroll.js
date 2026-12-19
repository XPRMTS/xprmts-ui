import { studio, select, head } from '../studio.js';
import { printFrame, scrollBox } from '../workshop.js';

export const id = 'depth-on-scroll',
  name = 'Depth on scroll',
  about = 'Scroll through prints';
export const use = 'Scroll the prints. Each image moves at a different speed from its title.';
export const keys = [['Keyboard', 'Use the section buttons or focus the panel and use Page Down.']];
const modes = ['Ocean', 'Door', 'Wing'];
export const settings = (t) => [select(t, 'mode', 'View', 'ocean', modes, 'Choose the starting view.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#depth-on-scroll');
mount(demo, pictures, demo.dataset);
demo.addEventListener('depthonscrollchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'depthonscrollchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const panes = modes.map((text, i) => printFrame(pictures[[0, 1, 3][i]], head(text)));
  scrollBox(host, modes, index, panes, emit, true, (i) => '0' + (i + 1) + ' / 0' + modes.length);
  return { destroy: dispose };
}
