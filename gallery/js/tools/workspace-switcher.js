import { h } from '../../pieces/core.js';
import { key, mark, press } from '../specimen.js';
import { studio, photo, stack, select, icons, pile, head, reveal } from '../studio.js';

export const id = 'workspace-switcher',
  name = 'Workspace switcher',
  about = 'Studios';
export const use =
  'Open a workspace to see its latest project and members. The last workspace stays available in the list.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'mode', 'Workspace', 'studio', ['Studio', 'Press', 'Archive'], 'Choose the starting workspace.'),
];
export const variants = [
  ['Studio', { mode: 'studio' }],
  ['Press', { mode: 'press' }],
  ['Archive', { mode: 'archive' }],
];
export const connect = `const demo = document.querySelector('#workspace-switcher');
mount(demo, pictures, demo.dataset);
demo.addEventListener('workspaceswitcherchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'workspaceswitcherchange');
  const names = ['Studio', 'Press', 'Archive'];
  const art = h('div', { class: 'st-cut work-art' });
  const buttons = names.map((name, i) =>
    key(
      null,
      [photo(pictures[i], '', ''), stack(name, ['Just you', '4 members', '2 members'][i]), mark(icons.check)],
      () => choose(i, true),
      'st-wide',
    ),
  );
  function choose(i, send) {
    const project = ['After dark', 'Winter proofs', 'FLUX originals'][i];
    art.replaceChildren(photo(pictures[i]), h('div', {}, names[i], head(project)));
    buttons.forEach((b, j) => press(b, j === i));
    if (send) {
      reveal(art);
      emit({ workspace: names[i] });
    }
  }
  host.replaceChildren(art, pile(...buttons));
  choose(Math.max(0, ['studio', 'press', 'archive'].indexOf(options.mode)), false);
  return { destroy: dispose };
}
