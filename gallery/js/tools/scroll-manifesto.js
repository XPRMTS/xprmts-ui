import { accepts, scroll_manifesto as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { mark } from '../specimen.js';
import { studio, select, code, head } from '../studio.js';
import { div, scrollBox } from '../workshop.js';

export const id = 'scroll-manifesto',
  name = 'Scroll manifesto',
  about = 'Read a statement';
export const use = 'Scroll the statement one line at a time.';
export const keys = [['Keyboard', 'Use the section buttons or focus the panel and use Page Down.']];
const defaultModes = ['One', 'Two', 'Three'];
export const settings = (t) => [select(t, 'mode', 'Line', 'one', defaultModes, 'Choose the starting line.')];
export const variants = defaultModes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#scroll-manifesto');
mount(demo, [], demo.dataset);
demo.addEventListener('scrollmanifestochange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(host, 'Check the input. Give three section titles and the matching passages.');
  const modes = input ? input.labels : defaultModes;
  const { emit, dispose } = studio(host, id, 'scrollmanifestochange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const panes = modes.map((text, i) =>
    div(
      'ws-page',
      code(text),
      head(input?.lines[i] ?? ['Start with a mark.', 'Give it room.', 'Keep the accident.'][i]),
    ),
  );
  scrollBox(host, modes, index, panes, emit, false);
  return { destroy: dispose };
}
