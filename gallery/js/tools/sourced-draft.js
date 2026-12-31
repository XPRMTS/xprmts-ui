import { accepts, sourced_draft as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { h } from '../../pieces/core.js';
import { key, press } from '../specimen.js';
import { navigate } from '../agent-ui.js';
import { studio, select, row, hint, code, reveal } from '../studio.js';
import { label } from '../workshop.js';

export const id = 'sourced-draft',
  name = 'Sourced draft',
  about = 'Verify a draft';
export const use =
  'Review each underlined claim against its source. Confirm verified claims or reopen them for review.';
export const keys = [
  ['Arrow keys', 'Change the selection.'],
  ['Space or Enter', 'Choose the focused item.'],
];
const modes = ['Stock', 'Count', 'Year'];
export const settings = (t) => [select(t, 'mode', 'Claim', 'stock', modes, 'Choose the starting claim.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#sourced-draft');
mount(demo, [], demo.dataset);
demo.addEventListener('sourceddraftchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(host, 'Check the input. Give three groups of claim, supporting text and citation.');

  const { emit, dispose, number } = studio(host, id, 'sourceddraftchange');
  const records = input?.claims ?? [
    ['Cotton paper', 'Cotton rag, 310 gsm', 'Paper order 81'],
    ['25 copies', 'Run of 25', 'Edition sheet'],
    ['Released in 2026', 'December 2026', 'Catalog'],
  ];
  let index = Math.max(
    0,
    modes.findIndex((m) => m.toLowerCase() === options.mode),
  );
  const checked = new Set(),
    counter = code(''),
    source = hint(''),
    detail = label('');
  const links = records.map(([claim], i) => {
    const link = key(null, [claim, ' ', h('sup', {}, i + 1)], () => show(i, 'open'), 'draft-link');
    link.setAttribute('aria-description', input ? records[i][0] : modes[i]);
    return link;
  });
  const draft = h(
    'div',
    { class: 'draft-text' },
    links[0],
    input ? '. ' : ' gives this edition of ',
    links[1],
    input ? '. ' : ' a soft finish. ',
    links[2],
    '.',
  );
  const verify = key(
    'Verify claim',
    'Verify',
    () => {
      if (!checked.delete(index)) checked.add(index);
      show(index, 'verify');
    },
    'ai-command',
  );
  function show(i, action) {
    index = i;
    links.forEach((b, j) => {
      press(b, i === j);
      b.toggleAttribute('data-checked', checked.has(j));
    });
    number(counter, checked.size + ' / 3 verified');
    source.textContent = i + 1 + ' · ' + records[i][2];
    detail.textContent = records[i][1];
    const verified = checked.has(i);
    press(verify, verified);
    verify.textContent = verified ? 'Undo' : 'Verify';
    verify.setAttribute('aria-label', verified ? 'Undo verification' : 'Verify claim');
    if (action) {
      reveal(detail);
      emit({ index: i, selection: input ? records[i][0] : modes[i], verified, action });
    }
  }
  navigate(links);
  host.replaceChildren(
    row(label(input ? 'Sources' : 'Edition notes'), counter),
    draft,
    row(h('div', { class: 'st-gridline' }, source, detail), verify),
  );
  show(index);
  return { destroy: dispose };
}
