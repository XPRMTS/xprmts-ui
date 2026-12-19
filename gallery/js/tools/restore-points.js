import { studio, select, photo, state, reveal, panel, head, hint, code, row } from '../studio.js';
import { action } from '../studio-action.js';
import { div, tabbed } from '../workshop.js';

export const id = 'restore-points',
  name = 'Restore points',
  about = 'Restore a draft';
export const use =
  'Compare saved versions of an assistant’s draft. Restore returns to that checkpoint. Later versions stay available.';
export const keys = [['Space or Enter', 'Select a version or restore its content.']];
const modes = ['V3', 'V2', 'V1'];
export const settings = (t) => [select(t, 'mode', 'Version', 'v3', modes, 'Choose the starting version.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const checkpoints = document.querySelector('#restore-points');
checkpoints.configure({versions:[
  {id:'v2',label:'V2',title:'Edited',text:'Orders close on Friday.'},
  {id:'v1',label:'V1',title:'Original',text:'Orders close soon.'}
]});
checkpoints.addEventListener('restorepointschange', e=>{
  if (e.detail.restored) restoreDraft(e.detail.version);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'restorepointschange');
  if (options.versions !== undefined && (!Array.isArray(options.versions) || !options.versions.length)) {
    host.replaceChildren(code('No saved versions.'));
    return { destroy: dispose };
  }
  const versions = options.versions?.length
    ? options.versions
    : [
        {
          id: 'v3',
          label: 'V3',
          title: 'Assistant · Final edit',
          text: 'Five prints. One night. Join us Friday at seven.',
        },
        {
          id: 'v2',
          label: 'V2',
          title: 'Assistant · Shortened',
          text: 'Join us this Friday for a first look at five prints.',
        },
        {
          id: 'v1',
          label: 'V1',
          title: 'Original draft',
          text: 'Our studio will open its doors on Friday evening for a show of five new prints.',
        },
      ].map((v, i) => ({ ...v, picture: pictures[i] }));
  let active = Math.max(
    0,
    versions.findIndex((v) => v.id === options.current),
  );
  let selected = options.mode
    ? Math.max(
        0,
        versions.findIndex((v) => v.id === options.mode),
      )
    : active;
  const cover = div('checkpoint'),
    note = state('');
  const restore = action(onClose, ['Restore', 'Current'], () => {
    const previous = versions[active].id;
    active = selected;
    show(active);
    emit({ restored: versions[active].label, previous, version: versions[active] });
  });
  function show(i) {
    selected = i;
    const { title, text, picture } = versions[i];
    cover.replaceChildren(...(picture ? [photo(picture)] : []), panel(head(title), hint(text)));
    note.textContent = 'Current · ' + versions[active].label;
    restore.say(active === i ? 'Current' : 'Restore');
    restore.button.disabled = active === i;
    reveal(cover);
  }
  const tabs = tabbed(
    'Version',
    versions.map((v) => v.label),
    selected,
    (i) => {
      show(i);
      emit({ selection: versions[i].label, index: i, version: versions[i] });
    },
  );
  host.replaceChildren(row(code('Draft history'), note), tabs, cover, restore);
  show(selected);
  return { destroy: dispose };
}
