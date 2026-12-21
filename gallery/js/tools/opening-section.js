import { edition, runLabel } from '../edition.js';
import { studio, select, row, head, reveal } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { div, label, badge, printFrame } from '../workshop.js';

export const id = 'opening-section',
  name = 'Opening section',
  about = 'Meet a series';
export const use = 'Expand the opening artwork to see the print edition.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Flux', 'Limen', 'Passage'];
export const settings = (t) => [select(t, 'mode', 'Series', 'flux', modes, 'Choose the starting series.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#opening-section');
mount(demo, pictures, demo.dataset);
demo.addEventListener('openingsectionchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'openingsectionchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  let open = false;
  const pic = options.artwork ?? pictures[[0, 1, 3][index]];
  const count = badge('01 / 25');
  const details = row(label(pic.name), count);
  const publish = edition(host, onClose, 'art', ({ run }) => {
    count.textContent = run ? runLabel(run) : '01 / 25';
  });
  publish?.({ pic });
  details.hidden = true;
  const stage = div('ws-stage', printFrame(pic, head(pic.title)), details);
  if (options.artwork) {
    stage.classList.add('own-art');
    stage.querySelector('img').style.objectPosition = pic.position;
  }
  const action = primary(onClose, ['Show edition', 'Hide edition'], () => {
    open = !open;
    stage.classList.toggle('changed', open);
    action.say(open ? 'Hide edition' : 'Show edition');
    details.hidden = !open;
    if (open) reveal(details);
    emit({ open, style: modes[index] });
  });
  host.replaceChildren(stage, action);
  return { destroy: dispose };
}
