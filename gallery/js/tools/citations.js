import { h } from '../../pieces/core.js';
import { studio, select, row, code, head, panel } from '../studio.js';
import { inspector, badge, heading } from '../workshop.js';

export const id = 'citations',
  name = 'Citations',
  about = 'Check a claim';
export const use =
  'Check a claim against the highlighted passage. Provide sources with claim, name, location and excerpt to display your own references.';
export const keys = [
  ['Arrow keys', 'Change the selection.'],
  ['Space or Enter', 'Choose the focused item.'],
];
const modes = ['Paper', 'Ink', 'Edition'];
export const settings = (t) => [
  select(t, 'mode', 'Reference', 'paper', modes, 'Choose the starting reference.'),
];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const sources = document.querySelector('#citations');
sources.configure({sources: [
  { claim:'12 tests', name:'Checks', location:'Build log', excerpt:'12 of 12 passed.' }
]});
sources.addEventListener('citationschange', e => {
  console.log(e.detail.source);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'citationschange');
  if (options.sources !== undefined && (!Array.isArray(options.sources) || !options.sources.length)) {
    host.replaceChildren(code('No sources yet.'));
    return { destroy: dispose };
  }
  const index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const records = [
    ['Press guide · 02', 'Cotton rag, 310 gsm.'],
    ['Press guide · 08', 'Pigment inks only.'],
    ['Catalog · 11', 'Run limited to 25.'],
  ];
  const labels = ['Cotton paper', 'Pigment ink', '25 prints'];
  const sources = options.sources?.length
    ? options.sources
    : records.map(([location, excerpt], i) => ({ location, excerpt, name: modes[i], claim: labels[i] }));
  const { group, result } = inspector(
    'Source notes',
    sources.map((source) => source.name),
    Math.min(index, sources.length - 1),
    (i) => [sources[i].claim, h('sup', {}, i + 1)],
    (i) => {
      const { location, excerpt, name } = sources[i];
      return panel(row(code(location), badge(name)), head(excerpt));
    },
    (detail) => emit({ ...detail, source: sources[detail.index] }),
    'claims',
  );
  host.replaceChildren(heading('Source notes', String(sources.length).padStart(2, '0')), group, result);
  return { destroy: dispose };
}
