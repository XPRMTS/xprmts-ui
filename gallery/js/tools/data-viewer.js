import { samples, dataScript } from '../tool-samples.js';
import { h } from '../../pieces/core.js';
import { key, mark } from '../specimen.js';
import { studio, select, row, code, head, panel, reveal } from '../studio.js';

export const id = 'data-viewer',
  name = 'Data viewer',
  about = 'Inspect a record';
export const use =
  'Pass an object or array as record. Select a key to inspect its type and value. Use Back to return to its parent.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'mode', 'Record', 'edition', ['Edition', 'Paper', 'Frame'], 'Choose the starting record.'),
];
export const variants = [
  ['Edition', { mode: 'edition' }],
  ['Paper', { mode: 'paper' }],
  ['Frame', { mode: 'frame' }],
];
export const connect = `const demo = document.querySelector('#data-viewer');
mount(demo, [], demo.dataset);
demo.addEventListener('dataviewerchange', e => {
  console.log(e.detail);
});`;

export const dataExample = {
  label: 'Record JSON',
  rows: 10,
  nextLabel: 'Next record',
  noun: 'record',
  hint: 'Paste an object or array. Open a field to inspect its value and type.',
  prompt: 'Select a key to see its path and value.',
  samples: [
    samples[id][1].record,
    [
      { title: 'Black oak', depth: 22 },
      { title: 'Ash', depth: 18 },
    ],
  ],
  validate: (record) => (!record || typeof record !== 'object' ? 'Use an object or array.' : ''),
  options: (record) => ({ record }),
  script: (record) => dataScript(id, 'dataviewerchange', { record }),
};

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'dataviewerchange');
  const object = options.record ?? {
    title: 'After dark',
    paper: { stock: 'Cotton rag', weight: 310, signed: true },
    frame: { finish: 'Black oak', depth: 22 },
    copies: 25,
  };
  const path = options.record
    ? []
    : [[], ['paper'], ['frame']][Math.max(0, ['edition', 'paper', 'frame'].indexOf(options.mode))];
  const pages = [];
  const pageSize = 50;
  const back = key(
    'Back',
    mark('M20 12H4m7-7-7 7 7 7'),
    () => {
      path.pop();
      pages.length = path.length + 1;
      show(true);
    },
    'st-icon',
  );
  const crumb = code(''),
    body = panel();
  function show(send) {
    const value = path.reduce((o, k) => o[k], object);
    crumb.textContent = [options.record ? 'record' : 'print', ...path].join(' / ');
    back.disabled = !path.length;
    if (value !== null && typeof value === 'object') {
      const keys = Object.keys(value);
      const start = pages[path.length] || 0;
      body.replaceChildren(
        ...keys.slice(start, start + pageSize).map((k) => {
          const item = value[k];
          const summary = Array.isArray(item)
            ? '[ ' + item.length + ' ]'
            : item !== null && typeof item === 'object'
              ? '{ ' + Object.keys(item).length + ' }'
              : JSON.stringify(item);
          return key(
            null,
            [h('span', {}, k || '""'), code(summary), mark('M9 5l7 7-7 7')],
            () => {
              pages[path.length] = start;
              path.push(k);
              show(true);
            },
            'st-wide',
          );
        }),
      );
      if (keys.length > pageSize) {
        function turn(by) {
          pages[path.length] = start + by * pageSize;
          show(false);
          body.querySelector('button')?.focus();
        }
        const prev = key('Previous fields', 'Previous', () => turn(-1), 'ai-command');
        const next = key('Next fields', 'Next', () => turn(1), 'ai-command');
        prev.disabled = !start;
        next.disabled = start + pageSize >= keys.length;
        body.append(
          row(
            prev,
            code(start + 1 + '–' + Math.min(keys.length, start + pageSize) + ' / ' + keys.length),
            next,
          ),
        );
      }
      if (!keys.length) body.append(head(Array.isArray(value) ? 'Empty array' : 'Empty object'));
    } else body.replaceChildren(code(value === null ? 'null' : typeof value), head(String(value)));
    if (send) {
      (back.disabled ? body.querySelector('button') : back)?.focus({ preventScroll: true });
      emit({ path: path.join('.'), value });
      reveal(body);
    }
  }
  host.replaceChildren(row(back, crumb), body);
  show(false);
  return { destroy: dispose };
}
