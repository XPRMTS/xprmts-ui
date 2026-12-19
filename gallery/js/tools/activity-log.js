import { h } from '../../pieces/core.js';
import { key, mark, press } from '../specimen.js';
import { navigate } from '../agent-ui.js';
import { studio, select, row, hint, code, icons, reveal } from '../studio.js';
import { label } from '../workshop.js';

export const id = 'activity-log',
  name = 'Activity log',
  about = 'Review actions';
export const use =
  'Expand a timestamp to inspect a result. Filter the run to show only the steps that need attention.';
export const keys = [
  ['Arrow keys', 'Change the selection.'],
  ['Space or Enter', 'Choose the focused item.'],
];
const modes = ['Imported', 'Checked', 'Exported'];
export const settings = (t) => [select(t, 'mode', 'Event', 'imported', modes, 'Choose the starting event.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const log = document.querySelector('#activity-log');
log.configure({run:'Run 42',entries:[
  {name:'Search',time:'10:15',detail:'Read 3 files',status:'ok'},
  {name:'Write',time:'10:16',detail:'Awaiting permission',status:'paused'}
]});
log.addEventListener('activitylogchange', e => {
  showEntry(e.detail.entry);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'activitylogchange');
  const entries = options.entries ?? [
    { name: 'Imported', time: '09:10', detail: '42 rows read', status: 'ok' },
    { name: 'Checked', time: '09:11', detail: '2 titles missing', status: 'review' },
    { name: 'Exported', time: '09:13', detail: '40 proofs saved', status: 'ok' },
  ];
  if (!entries.length) {
    host.replaceChildren(hint('No actions yet'));
    return { destroy: dispose };
  }
  let index = Math.max(
    0,
    entries.findIndex((e) => e.name.toLowerCase() === options.mode),
  );
  const flagged = (e) => !['ok', 'success', 'done'].includes(e.status);
  const issues = entries.filter(flagged).length;
  let only = false;
  const filter = key(
    null,
    issues + ' to review',
    () => {
      only = !only;
      press(filter, only);
      filter.textContent = only ? 'Show all' : issues + ' to review';
      rows.forEach((b, i) => (b.hidden = only && !flagged(entries[i])));
      if (only && (index < 0 || rows[index].hidden)) open(entries.findIndex(flagged));
    },
    'ai-command',
  );
  filter.hidden = !issues;
  press(filter, false);
  const rows = entries.map((e, i) => {
    const b = key(
      null,
      [
        code(e.time),
        mark(flagged(e) ? 'M12 5v9m0 4v1' : icons.check),
        h('strong', {}, e.name),
        hint(flagged(e) ? e.status : 'Done'),
        h('span', { class: 'log-detail' }, e.detail),
      ],
      () => open(i === index ? -1 : i),
      'log-event',
    );
    b.toggleAttribute('data-issue', flagged(e));
    return b;
  });
  function open(i, send = true) {
    index = i;
    rows.forEach((b, j) => {
      b.setAttribute('aria-expanded', String(j === i));
      b.lastChild.hidden = j !== i;
    });
    if (send && i >= 0) {
      reveal(rows[i].lastChild);
      emit({ selection: entries[i].name, index: i, entry: entries[i] });
    }
  }
  navigate(rows);
  host.replaceChildren(row(label(options.run || 'Run 168'), filter), h('div', { class: 'log-events' }, rows));
  open(index, false);
  return { destroy: dispose };
}
