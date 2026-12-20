import { accepts, search_results_page as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { mark, key } from '../specimen.js';
import { studio, select, stack, icons, row, pile, code, state, reveal } from '../studio.js';
import { captionField } from '../preview-field.js';
import { label } from '../workshop.js';

export const id = 'search-results-page',
  name = 'Search results page',
  about = 'Search the catalog';
export const use = 'Filter by material or artwork. Open a match for dimensions or stock details.';
export const keys = [['Keyboard', 'Type to filter. Tab to a match and press Enter.']];
const modes = ['All', 'Paper', 'Print'];
export const settings = (t) => [select(t, 'mode', 'Query', 'all', modes, 'Choose the starting query.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#search-results-page');
mount(demo, [], demo.dataset);
demo.addEventListener('searchresultspagechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(host, 'Check the input. Give 1–40 rows with a unique name, category and detail.');

  const { emit, dispose, onClose } = studio(host, id, 'searchresultspagechange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const field = captionField('Search'),
    entryField = field.input;
  onClose(() => field.api.destroy());
  const data = options.input?.rows ?? [
      ['Flux', 'Print', 'A3 · 25 copies'],
      ['Cotton', 'Paper', '310 gsm · Matte'],
      ['Passage', 'Print', 'A4 · 14 copies'],
    ],
    results = pile(),
    info = state(''),
    count = code('');
  function search() {
    const term = entryField.value.trim().toLowerCase(),
      filtered = data.filter((r) => r.join(' ').toLowerCase().includes(term));
    count.textContent = filtered.length + ' found';
    info.textContent = filtered.length ? 'Choose a result' : 'No matches';
    results.replaceChildren(
      ...filtered.map(([name, detail, description]) =>
        key(
          null,
          [stack(name, detail), mark(icons.arrow)],
          () => {
            info.textContent = description;
            reveal(info);
            emit({ name });
          },
          'st-wide ws-option',
        ),
      ),
    );
    results.hidden = !filtered.length;
  }
  entryField.oninput = search;
  entryField.value = options.input ? '' : ['', 'paper', 'print'][index];
  host.replaceChildren(row(label('Catalog'), count), field.root, results, info);
  entryField.dispatchEvent(new Event('input'));
  return { destroy: dispose };
}
