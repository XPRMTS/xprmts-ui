import { press } from '../specimen.js';
import { studio, select, hint, head, state, reveal } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { printFrame } from '../workshop.js';

export const id = 'sponsor-slot',
  name = 'Sponsor slot',
  about = 'Meet a sponsor';
export const use = 'Expand a clearly labeled sample sponsorship. No tracking or outbound requests.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Edition', 'Studio', 'Visit'];
export const settings = (t) => [select(t, 'mode', 'Format', 'edition', modes, 'Choose the starting format.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#sponsor-slot');
mount(demo, pictures, demo.dataset);
demo.addEventListener('sponsorslotchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'sponsorslotchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const cards = ['Cotton paper', 'Open press', 'Proof sessions'],
    offer = [
      'A sample pack of four stocks.',
      'An evening at the print studio.',
      'Bring a file for a paper proof.',
    ];
  let open = false;
  const ad = printFrame(pictures[index], hint('Sponsored · Sample'), head(cards[index])),
    note = state(offer[index]);
  const action = primary(onClose, ['See offer', 'Close offer'], () => {
    open = !open;
    note.hidden = !open;
    action.say(open ? 'Close offer' : 'See offer');
    if (open) reveal(note);
    emit({ offer: cards[index], open });
  });
  note.hidden = true;
  host.replaceChildren(ad, action, note);
  return { destroy: dispose };
}
