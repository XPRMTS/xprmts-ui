import { studio, select, head } from '../studio.js';
import { label, printFrame, scrollBox } from '../workshop.js';

export const id = 'scroll-story',
  name = 'Scroll story',
  about = 'Follow the story';
export const use = 'Scroll through three prints and their captions.';
export const keys = [['Keyboard', 'Use the section buttons or focus the panel and use Page Down.']];
const modes = ['Shore', 'Doorway', 'Wings'];
export const settings = (t) => [select(t, 'mode', 'Scene', 'shore', modes, 'Choose the starting scene.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#scroll-story');
mount(demo, pictures, demo.dataset);
demo.addEventListener('scrollstorychange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'scrollstorychange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const panes = modes.map((text, i) =>
    printFrame(
      pictures[[0, 1, 3][i]],
      label(text),
      head(['A light on the water.', 'A figure steps in.', 'The room takes flight.'][i]),
    ),
  );
  scrollBox(host, modes, index, panes, emit, true);
  return { destroy: dispose };
}
