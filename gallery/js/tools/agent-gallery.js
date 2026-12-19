import { action } from '../studio-action.js';
import { studio, select, photo, head, stack } from '../studio.js';
import { inspector, label, tile, printFrame } from '../workshop.js';

export const id = 'agent-gallery',
  name = 'Agent gallery',
  about = 'Meet the agents';
export const use =
  'Select a profile to review its role. Use the selected assistant to start a task in the host app.';
export const keys = [
  ['Arrow keys', 'Change the selection.'],
  ['Space or Enter', 'Choose the focused item.'],
];
const modes = ['Scout', 'Proof', 'Atlas'];
export const settings = (t) => [select(t, 'mode', 'Agent', 'scout', modes, 'Choose the starting agent.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#agent-gallery');
mount(demo, pictures, demo.dataset);
demo.addEventListener('agentgallerychange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'agentgallerychange');
  const index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const records = [
    ['Catalog search', 'Finds print sizes.'],
    ['Quality check', 'Flags missing titles.'],
    ['Studio routing', 'Assigns incoming briefs.'],
  ];
  let current = index;
  const choose = action(onClose, ['Use Scout', 'Use Proof', 'Use Atlas', 'Selected'], () => {
    choose.say('Selected');
    choose.button.disabled = true;
    emit({ agent: modes[current], task: records[current][0], confirmed: true });
  });
  choose.say('Use ' + modes[current]);
  const { group, result } = inspector(
    'Studio assistants',
    modes,
    index,
    (i) => [tile(photo(pictures[i], '', '')), stack(modes[i], records[i][0])],
    (i) => {
      const [, detail] = records[i];
      return printFrame(pictures[i], head(modes[i]), label(detail));
    },
    (detail) => {
      current = detail.index;
      choose.button.disabled = false;
      choose.say('Use ' + modes[current]);
      emit({ ...detail, confirmed: false });
    },
    'people',
  );
  host.replaceChildren(result, group, choose);
  return { destroy: dispose };
}
