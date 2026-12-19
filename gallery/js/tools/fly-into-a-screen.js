import { studio, select, row, panel, state } from '../studio.js';
import { div, label, badge, printFrame, heading, tabbed } from '../workshop.js';

export const id = 'fly-into-a-screen',
  name = 'Fly into a screen',
  about = 'Tour a screen';
export const use =
  'Choose a detail to fly into the sample product page. Return to Page for the whole screen.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Page', 'Price', 'Cart'];
export const settings = (t) => [select(t, 'mode', 'Focus', 'page', modes, 'Choose the starting focus.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#fly-into-a-screen');
mount(demo, pictures, demo.dataset);
demo.addEventListener('flyintoascreenchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'flyintoascreenchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const screen = panel(heading('Studio', '01'), printFrame(pictures[2]), row(label('$42'), badge('Cart'))),
    note = state('');
  function show(i, send) {
    const current = modes[i];
    screen.style.transformOrigin = ['50% 50%', '4% 96%', '96% 96%'][i];
    screen.style.scale = i ? 1.95 : 1;
    note.textContent = ['Full storefront', 'Print price', 'Cart control'][i];
    if (send) emit({ selection: current, index: i });
  }
  const tabs = tabbed('Focus', modes, index, (i) => show(i, true));
  host.replaceChildren(div('st-cut view', screen), note, tabs);
  show(index, false);
  return { destroy: dispose };
}
