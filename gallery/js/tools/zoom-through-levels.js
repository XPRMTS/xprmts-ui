import { studio, select, photo, state } from '../studio.js';
import { div, tabbed } from '../workshop.js';

export const id = 'zoom-through-levels',
  name = 'Zoom through levels',
  about = 'Inspect scale';
export const use = 'Zoom from the full artwork into the pigment details.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Room', 'Print', 'Detail'];
export const settings = (t) => [select(t, 'mode', 'Scale', 'room', modes, 'Choose the starting scale.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#zoom-through-levels');
mount(demo, pictures, demo.dataset);
demo.addEventListener('zoomthroughlevelschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'zoomthroughlevelschange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const img = photo(pictures[2]),
    note = state('');
  function show(i, send) {
    const current = modes[i];
    img.style.scale = [1, 1.6, 3.4][i];
    note.textContent = ['Whole work', 'Closer crop', 'Pigment detail'][i];
    if (send) emit({ selection: current, index: i });
  }
  const tabs = tabbed('Scale', modes, index, (i) => show(i, true));
  host.replaceChildren(div('st-cut detail', img), tabs, note);
  show(index, false);
  return { destroy: dispose };
}
