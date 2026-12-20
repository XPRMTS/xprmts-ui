import { accepts, help_center as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { mark, key } from '../specimen.js';
import { studio, select, stack, icons, row, hint, pile, code, state, reveal } from '../studio.js';
import { captionField } from '../preview-field.js';
import { label } from '../workshop.js';

export const id = 'help-center',
  name = 'Help center',
  about = 'Find an answer';
export const use = 'Search by topic or keyword. Choose a question to read the answer.';
export const keys = [['Keyboard', 'Type to filter. Tab to a match and press Enter.']];
const modes = ['All', 'Shipping', 'Paper'];
export const settings = (t) => [select(t, 'mode', 'Topic', 'all', modes, 'Choose the starting topic.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#help-center');
mount(demo, [], demo.dataset);
demo.addEventListener('helpcenterchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Give a title and up to 30 unique questions with categories and answers.',
    );

  const { emit, dispose, onClose } = studio(host, id, 'helpcenterchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const field = captionField('Search'),
    entryField = field.input;
  onClose(() => field.api.destroy());
  const data = options.input?.items ?? [
      ['Track a print', 'Shipping', 'Open your shipping email and follow the tracking link.'],
      ['Frame sizes', 'Paper', 'Allow 2 cm on each side for a mat.'],
      ['Change address', 'Shipping', 'Reply to the receipt before your order ships.'],
      ['Surface finish', 'Paper', 'Smooth cotton has a matte finish.'],
    ],
    results = pile(),
    info = state(''),
    count = code('');
  function search() {
    const term = entryField.value.trim().toLowerCase(),
      filtered = data.filter((r) => r.join(' ').toLowerCase().includes(term));
    count.textContent = filtered.length + ' found';
    info.textContent = filtered.length ? 'Select a question' : 'No matches';
    results.replaceChildren(
      ...filtered.map(([name, detail, description]) => {
        const answer = hint(description);
        answer.hidden = true;
        const button = key(
          null,
          [stack(name, detail), mark(icons.plus)],
          () => {
            answer.hidden = !answer.hidden;
            button.setAttribute('aria-expanded', String(!answer.hidden));
            button.lastChild.replaceWith(mark(answer.hidden ? icons.plus : icons.minus));
            if (!answer.hidden) reveal(answer);
            emit({ name, open: !answer.hidden });
          },
          'st-wide ws-option',
        );
        button.setAttribute('aria-expanded', 'false');
        return pile(button, answer);
      }),
    );
    results.hidden = !filtered.length;
  }
  entryField.oninput = search;
  entryField.value = options.input ? '' : ['', 'shipping', 'paper'][index];
  host.replaceChildren(row(label(options.input?.title ?? 'Print help'), count), field.root, results, info);
  entryField.dispatchEvent(new Event('input'));
  return { destroy: dispose };
}
