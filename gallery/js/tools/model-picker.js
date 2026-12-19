import { h } from '../../pieces/core.js';
import { key, press } from '../specimen.js';
import { studio, select, row, hint, code, head } from '../studio.js';
import { inspector, recordKey } from '../workshop.js';

export const id = 'model-picker',
  name = 'Model picker',
  about = 'Choose a model';
export const use =
  'Filter the sample models by required capabilities. The last choice returns when it becomes eligible again. Pass models with id, name, description and context. Include vision and tools flags for capability filtering.';
export const keys = [
  ['Arrow keys', 'Change the selection.'],
  ['Space or Enter', 'Choose the focused item.'],
];
const modes = ['Swift', 'Craft', 'Lens'];
export const settings = (t) => [select(t, 'mode', 'Model', 'swift', modes, 'Choose the starting model.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const picker = document.querySelector('#model-picker');
picker.configure({models: [
  { id:'small', name:'Small', description:'Fast', context:'8K' },
  { id:'large', name:'Large', description:'Detailed', context:'64K' }
]});
picker.addEventListener('modelpickerchange', e => {
  selectModel(e.detail.model);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'modelpickerchange');
  if (options.models !== undefined && (!Array.isArray(options.models) || !options.models.length)) {
    host.replaceChildren(code('No models available.'));
    return { destroy: dispose };
  }

  const records = [
    ['Fast text', 'Swift selected', 'Short replies'],
    ['Long context', 'Craft selected', 'Detailed drafts'],
    ['Images', 'Lens selected', 'Visual checks'],
  ];
  const symbols = [
    'M14 2 4 14h7l-1 8 10-13h-7Z',
    'M4 16 17 3l4 4L8 20l-5 1ZM14 6l4 4',
    'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  ];
  const models = options.models?.length
    ? options.models
    : modes.map((name, i) => ({
        id: name.toLowerCase(),
        name,
        description: records[i][0],
        context: records[i][2],
        vision: i === 2,
        tools: i !== 2,
      }));
  const flags = ['vision', 'tools'].filter((k) => models.every((m) => typeof m[k] === 'boolean'));
  const required = new Set();
  const list = h('div', { class: 'model-results' }),
    summary = code('');
  let preferred = models.find((m) => m.id === options.mode) ?? models[0];
  const filters = flags.map((k) =>
    key(
      null,
      k === 'vision' ? 'Images' : 'Tool calls',
      () => {
        if (!required.delete(k)) required.add(k);
        draw(true);
      },
      'st-on',
    ),
  );
  function draw(send) {
    const eligible = models.filter((m) => [...required].every((k) => m[k]));
    filters.forEach((b, i) => press(b, required.has(flags[i])));
    summary.textContent = eligible.length + ' / ' + models.length;
    const current = eligible.includes(preferred) ? preferred : eligible[0];
    function announce(m) {
      emit({
        model: m?.id ?? null,
        index: m ? models.indexOf(m) : -1,
        selection: m?.name ?? null,
        required: [...required],
      });
    }
    if (!current)
      list.replaceChildren(h('p', { role: 'status' }, 'No model meets these requirements. Remove a filter.'));
    else {
      const { group, result } = inspector(
        'Model picker',
        eligible.map((m) => m.name),
        eligible.indexOf(current),
        (i) =>
          recordKey(
            symbols[models.indexOf(eligible[i]) % symbols.length],
            eligible[i].name,
            eligible[i].description,
          ),
        (i) => row(code(eligible[i].name + ' selected'), hint(eligible[i].context)),
        (detail) => {
          preferred = eligible[detail.index];
          announce(preferred);
        },
        'rows',
      );
      list.replaceChildren(group, result);
    }
    if (send) announce(current);
  }
  host.replaceChildren(
    row(head('Model picker'), summary),
    flags.length > 0 && h('div', { class: 'model-filters' }, filters),
    list,
  );
  draw(false);
  return { destroy: dispose };
}
