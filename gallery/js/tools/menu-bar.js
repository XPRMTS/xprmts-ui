import { accepts, menu_bar as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { key } from '../specimen.js';
import { studio, select, pile, code, state, reveal } from '../studio.js';
import { label, tabbed } from '../workshop.js';

export const id = 'menu-bar',
  name = 'Menu bar',
  about = 'Open a command';
export const use = 'Browse desktop menus and try a sample command. The shortcuts are shown for reference.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const defaultModes = ['File', 'Edit', 'View'];
export const settings = (t) => [select(t, 'mode', 'Menu', 'file', defaultModes, 'Choose the starting menu.')];
export const variants = defaultModes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#menu-bar');
mount(demo, [], demo.dataset);
demo.addEventListener('menubarchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Give three menus with three distinct commands each. Listen for the selected command.',
    );
  const modes = input ? input.labels : defaultModes;
  const { emit, dispose } = studio(host, id, 'menubarchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const lists = input?.commands ?? [
      ['New print', 'Duplicate', 'Export'],
      ['Undo', 'Redo', 'Paste'],
      ['Zoom in', 'Zoom out', 'Fit page'],
    ],
    body = pile(),
    note = state('Ready');
  const tabs = tabbed('Menu', modes, index, show);
  function show(i) {
    body.replaceChildren(
      ...lists[i].map((text, j) =>
        key(
          null,
          [label(text), code(input ? '' : '⌘ ' + ['NDE', 'URV', '+−0'][i][j])],
          () => {
            note.textContent = text + ' selected';
            emit({ command: text });
          },
          'st-wide',
        ),
      ),
    );
    reveal(body);
  }
  host.replaceChildren(tabs, body, note);
  show(index);
  return { destroy: dispose };
}
