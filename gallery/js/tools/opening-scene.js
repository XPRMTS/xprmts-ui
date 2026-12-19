import { key } from '../specimen.js';
import { studio, reveal, select, row, code } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { div, label, stat, printFrame } from '../workshop.js';

export const id = 'opening-scene',
  name = 'Opening scene',
  about = 'Open the film';
export const use = 'Open the letterbox to reveal the scene. Close it to restore the title.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Ember', 'Tide', 'Frost'];
export const settings = (t) => [select(t, 'mode', 'Scene', 'ember', modes, 'Choose the starting scene.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#opening-scene');
mount(demo, pictures, demo.dataset);
demo.addEventListener('openingscenechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'openingscenechange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const title = stat(modes[index]),
    screen = printFrame(pictures[index], title),
    time = code('00 / 01'),
    bars = div('st-cut bars', screen);
  let open = false,
    frame = 0;
  const advance = key('Next frame', 'Next frame', () => {
    frame = (frame + 1) % pictures.length;
    show();
    emit({ scene: modes[index], open, frame, complete: frame === pictures.length - 1 });
  });
  function show() {
    const picture = pictures[(index + frame) % pictures.length];
    const img = screen.querySelector('img');
    img.src = picture.src;
    img.alt = picture.alt;
    title.textContent = frame ? picture.name : modes[index];
    time.textContent = frame ? frame + 1 + ' / ' + pictures.length : open ? '01 / 01' : '00 / 01';
    advance.textContent =
      frame === pictures.length - 1 ? 'Restart sequence' : frame ? 'Next frame' : 'Start sequence';
    advance.setAttribute('aria-label', advance.textContent);
    advance.hidden = !open;
    if (open) reveal(img);
  }
  const action = primary(onClose, ['Open scene', 'Close scene'], () => {
    open = !open;
    bars.classList.toggle('open', open);
    action.say(open ? 'Close scene' : 'Open scene');
    frame = 0;
    show();
    emit({ scene: modes[index], open });
  });
  host.replaceChildren(row(label('Short film'), time), bars, advance, action);
  show();
  return { destroy: dispose };
}
