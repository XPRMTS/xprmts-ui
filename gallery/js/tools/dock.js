import { h } from '../../pieces/core.js';
import { key, mark, press } from '../specimen.js';
import { studio, photo, stack, select, reveal } from '../studio.js';

export const id = 'dock',
  name = 'Dock',
  about = 'Switch apps';
export const use =
  'Point to an app to magnify its icon. Switch apps to resume a task. A dot marks each open app.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(
    t,
    'mode',
    'Open app',
    'photos',
    ['Photos', 'Music', 'Notes', 'Mail'],
    'Choose the starting open app.',
  ),
];
export const variants = [
  ['Photos', { mode: 'photos' }],
  ['Music', { mode: 'music' }],
  ['Notes', { mode: 'notes' }],
  ['Mail', { mode: 'mail' }],
];
export const connect = `const demo = document.querySelector('#dock');
mount(demo, pictures, demo.dataset);
demo.addEventListener('dockchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'dockchange');
  const apps = ['Photos', 'Music', 'Notes', 'Mail'];
  const paths = [
    'M3 5h18v14H3zM3 16l5-5 5 5 3-3 5 5M15 9h1',
    'M9 17V6l11-3v12M9 17a3 3 0 1 1-3-3h3M20 15a3 3 0 1 1-3-3h3',
    'M5 3h14v18H5zM8 8h8M8 12h8M8 16h5',
    'M3 5h18v14H3ZM3 6l9 7 9-7',
  ];
  const area = h('div', { class: 'desk st-cut' }, photo(pictures[3]));
  const windowBox = h('div', { class: 'window' });
  area.append(windowBox);
  const buttons = apps.map((a, i) => key(a, mark(paths[i]), () => open(i, true), 'st-icon'));
  const tasks = [
    ['12 new exposures', 'Reviewed 12 photos', 'Mark reviewed', 'Mark new'],
    ['Limen · Track 2', 'Limen · Track 3', 'Next track', 'Previous track'],
    ['Finish the proof', 'Proof finished', 'Mark complete', 'Reopen task'],
    ['3 unread', 'Inbox clear', 'Mark all read', 'Mark unread'],
  ];
  const finished = apps.map(() => false);
  function open(i, send) {
    buttons.forEach((b, j) => press(b, i === j));
    buttons[i].toggleAttribute('data-running', true);
    const task = tasks[i],
      action = task[finished[i] ? 3 : 2];
    const control = key(action, action, () => {
      finished[i] = !finished[i];
      open(i, false);
      windowBox.querySelector('button').focus({ preventScroll: true });
      emit({ app: apps[i], action });
    });
    windowBox.replaceChildren(mark(paths[i]), stack(apps[i], task[Number(finished[i])]), control);
    if (send) {
      reveal(windowBox);
      emit({ app: apps[i] });
    }
  }
  host.replaceChildren(area, h('div', { class: 'dock' }, buttons));
  open(Math.max(0, ['photos', 'music', 'notes', 'mail'].indexOf(options.mode)), false);
  return { destroy: dispose };
}
