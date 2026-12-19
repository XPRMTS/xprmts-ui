import { studio, select, hint, code, head } from '../studio.js';
import { div, scrollBox } from '../workshop.js';

export const id = 'smooth-scroll',
  name = 'Smooth scroll',
  about = 'Glide between sections';
export const use = 'Scroll through three sections or use the arrows to glide between them.';
export const keys = [['Keyboard', 'Use the section buttons or focus the panel and use Page Down.']];
const modes = ['Dawn', 'Noon', 'Dusk'];
export const settings = (t) => [select(t, 'mode', 'Section', 'dawn', modes, 'Choose the starting section.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#smooth-scroll');
mount(demo, [], demo.dataset);
demo.addEventListener('smoothscrollchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'smoothscrollchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const panes = modes.map((text, i) =>
    div('ws-page', code('0' + (i + 1)), head(text), hint(['Doors open.', 'First proofs.', 'Lights out.'][i])),
  );
  scrollBox(host, modes, index, panes, emit, false);
  return { destroy: dispose };
}
