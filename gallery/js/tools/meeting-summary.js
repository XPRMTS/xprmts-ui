import { h } from '../../pieces/core.js';
import { key, mark, press } from '../specimen.js';
import { navigate } from '../agent-ui.js';
import { studio, select, row, hint, head, code, icons, reveal } from '../studio.js';
import { label } from '../workshop.js';

export const id = 'meeting-summary',
  name = 'Meeting summary',
  about = 'Read decisions';
export const use =
  'Jump to a decision in the meeting notes. Read the original quote, then check off the follow-up for its owner.';
export const keys = [
  ['Arrow keys', 'Change the selection.'],
  ['Space or Enter', 'Choose the focused item.'],
];
const modes = ['Paper', 'Run', 'Delivery'];
export const settings = (t) => [select(t, 'mode', 'Topic', 'paper', modes, 'Choose the starting topic.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#meeting-summary');
mount(demo, [], demo.dataset);
demo.addEventListener('meetingsummarychange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, number } = studio(host, id, 'meetingsummarychange');
  const notes = options.notes ?? [
    {
      topic: 'Paper',
      at: '09:08',
      owner: 'Mina',
      decision: 'Cotton approved',
      quote: 'The blacks held on cotton. I’ll order the 310 gsm sheets.',
      task: 'Order paper',
    },
    {
      topic: 'Run',
      at: '09:14',
      owner: 'Lou',
      decision: '25 copies agreed',
      quote: 'Let’s cap this run at 25. I can prepare the plates today.',
      task: 'Prepare plates',
    },
    {
      topic: 'Delivery',
      at: '09:19',
      owner: 'Kai',
      decision: 'Friday pickup',
      quote: 'Friday works. I’ll book the courier for noon.',
      task: 'Book the courier',
    },
  ];
  if (!notes.length) {
    host.replaceChildren(hint('No decisions yet'));
    return { destroy: dispose };
  }
  const done = new Set(),
    count = code('');
  let index = Math.max(
    0,
    notes.findIndex((n) => n.topic.toLowerCase() === options.mode),
  );
  const body = h('div', { class: 'meeting-note', 'aria-live': 'polite' });
  const chapters = notes.map((n, i) =>
    key(null, [code(n.at), n.topic], () => show(i, 'jump'), 'meeting-chapter'),
  );
  const task = key(
    null,
    [],
    () => {
      if (!done.delete(index)) done.add(index);
      show(index, 'task');
    },
    'meeting-task',
  );
  function show(i, action) {
    index = i;
    const n = notes[i];
    chapters.forEach((b, j) => press(b, i === j));
    if (action !== 'task') {
      body.replaceChildren(head(n.decision), h('blockquote', {}, '“' + n.quote + '”'), hint('— ' + n.owner));
      if (action) reveal(body);
    }
    task.replaceChildren(mark(icons.check), n.task, code(n.owner));
    press(task, done.has(i));
    number(count, done.size + ' / ' + notes.length + ' done');
    if (action) emit({ index: i, selection: n.topic, action, note: n, done: done.has(i) });
  }
  navigate(chapters);
  host.replaceChildren(
    row(label(options.title || 'Press meeting'), count),
    h('div', { class: 'meeting-track' }, chapters),
    body,
    task,
  );
  show(index);
  return { destroy: dispose };
}
