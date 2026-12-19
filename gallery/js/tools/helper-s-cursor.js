import { mark } from '../specimen.js';
import { studio, select, photo, head, state } from '../studio.js';
import { div, label, tabbed } from '../workshop.js';

export const id = 'helper-s-cursor',
  name = "Helper's cursor",
  about = 'Track a helper';
export const use = 'Move a collaborator’s cursor between three editable parts of the print listing.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Title', 'Photo', 'Price'];
export const settings = (t) => [select(t, 'mode', 'Target', 'title', modes, 'Choose the starting target.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#helper-s-cursor');
mount(demo, pictures, demo.dataset);
demo.addEventListener('helperscursorchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'helperscursorchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const pointer = div('pointer', mark('M4 3L21 13L13 14L10 21Z'), 'Aya'),
    page = div('canvas', head('Late light'), photo(pictures[1]), label('$48'), pointer),
    note = state('');
  const tabs = tabbed('Target', modes, index, (i) => show(i, true));
  function show(i, send) {
    pointer.style.top = [9, 44, 77][i] + '%';
    pointer.style.left = [60, 30, 50][i] + '%';
    note.textContent = 'Aya is editing ' + modes[i].toLowerCase();
    if (send) emit({ target: modes[i] });
  }
  host.replaceChildren(page, note, tabs);
  show(index, false);
  return { destroy: dispose };
}
