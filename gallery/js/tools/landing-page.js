import { studio, select, hint, panel, reveal } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { stat, printFrame, heading } from '../workshop.js';

export const id = 'landing-page',
  name = 'Landing page',
  about = 'Introduce a print drop';
export const use =
  'Open the edition to see the paper, size and run. Return to the cover for the full artwork.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Solar', 'Lunar', 'Polar'];
export const settings = (t) => [select(t, 'mode', 'Edition', 'solar', modes, 'Choose the starting edition.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#landing-page');
mount(demo, pictures, demo.dataset);
demo.addEventListener('landingpagechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'landingpagechange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const cover = printFrame(pictures[index], hint('LIMITED EDITION'), stat(modes[index] + ' / 01'));
  const details = panel(
    heading('Natural cotton', '310 gsm'),
    hint('A signed edition of 25. Each sheet measures 30 × 40 cm.'),
  );
  details.hidden = true;
  const action = primary(onClose, ['See the edition', 'Back to cover'], () => {
    details.hidden = !details.hidden;
    cover.classList.toggle('open', !details.hidden);
    action.say(details.hidden ? 'See the edition' : 'Back to cover');
    action.button.setAttribute('aria-expanded', String(!details.hidden));
    if (!details.hidden) reveal(details);
    emit({ edition: modes[index], open: !details.hidden });
  });
  action.button.setAttribute('aria-expanded', 'false');
  host.replaceChildren(heading('TETRA', 'PRINTS'), cover, details, action);
  return { destroy: dispose };
}
