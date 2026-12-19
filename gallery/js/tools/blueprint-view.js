import { studio, select, hint, code, head } from '../studio.js';
import { div, tabbed } from '../workshop.js';

export const id = 'blueprint-view',
  name = 'Blueprint view',
  about = 'Inspect type';
export const use =
  'Measure the title size, left inset and corner radius. Pass target to inspect a mounted element.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Type', 'Inset', 'Radius'];
export const settings = (t) => [select(t, 'mode', 'Layer', 'type', modes, 'Choose the starting layer.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#blueprint-view');
mount(demo, [], demo.dataset);
demo.addEventListener('blueprintviewchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'blueprintviewchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const stage = div('blue', head('Open studio'), hint('Prints and paper')),
    read = code('');
  function show(i, send) {
    const current = modes[i];
    stage.dataset.layer = i;
    index = i;
    const measured = options.target instanceof Element ? options.target : stage;
    const node = i === 0 && measured === stage ? stage.firstElementChild : measured;
    const property = ['fontSize', 'paddingLeft', 'borderTopLeftRadius'][i];
    const value = getComputedStyle(node)[property];
    read.textContent = ['Title', 'Inset', 'Corners'][i] + ' · ' + value.replace(/px$/, ' px');
    if (send) emit({ selection: current, index: i, property, value });
  }
  const tabs = tabbed('Layer', modes, index, (i) => show(i, true));
  host.replaceChildren(stage, tabs, read);
  const watch = new ResizeObserver(() => show(index, false));
  watch.observe(options.target instanceof Element ? options.target : stage);
  onClose(() => watch.disconnect());
  show(index, false);
  return { destroy: dispose };
}
