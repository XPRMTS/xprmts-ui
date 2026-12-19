import { key } from '../specimen.js';
import { studio, select, hint, head, reveal } from '../studio.js';
import { printFrame } from '../workshop.js';

export const id = 'short-or-full-text',
  name = 'Short or full text',
  about = 'Expand the text';
export const use = 'Expand a caption to read the full studio note.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Paper', 'Frame', 'Ink'];
export const settings = (t) => [select(t, 'mode', 'Note', 'paper', modes, 'Choose the starting note.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#short-or-full-text');
mount(demo, pictures, demo.dataset);
demo.addEventListener('shortorfulltextchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'shortorfulltextchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const text = [
    ['Cotton rag', 'The soft surface holds rich shadows.'],
    ['Oak frame', 'Each joint is finished by hand.'],
    ['Blue ink', 'I mixed two shades for the sky.'],
  ][index];
  const more = hint(text[1]);
  more.hidden = true;
  const button = key('Read more', 'Read more', () => {
    more.hidden = !more.hidden;
    button.textContent = more.hidden ? 'Read more' : 'Show less';
    button.setAttribute('aria-expanded', !more.hidden);
    button.setAttribute('aria-label', button.textContent);
    if (!more.hidden) reveal(more);
    emit({ expanded: !more.hidden });
  });
  host.replaceChildren(printFrame(pictures[index], head(text[0])), more, button);
  return { destroy: dispose };
}
