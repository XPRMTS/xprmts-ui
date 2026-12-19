import { key, press } from '../specimen.js';
import { h } from '../../pieces/core.js';
import { studio, select, row, state } from '../studio.js';
import { label, stat } from '../workshop.js';

export const id = 'agent-memory',
  name = 'Agent memory',
  about = 'Review memory';
export const use =
  'Choose the preferences the assistant can recall. Preview the context for the next response or undo your last change.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['One', 'Two', 'Three'];
export const settings = (t) => [
  select(t, 'mode', 'Saved items', 'one', modes, 'Choose the starting saved items.'),
];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const memory = document.querySelector('#agent-memory');
memory.configure({memories:[
  {id:'tone',label:'Tone',value:'Keep answers short',enabled:true},
  {id:'units',label:'Units',value:'Metric',enabled:false}
]});
memory.addEventListener('agentmemorychange', e => {
  setMemoryEnabled(e.detail.id, e.detail.remember);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, number, dispose } = studio(host, id, 'agentmemorychange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const memories = options.memories ?? [
    { id: 'paper', label: 'Paper', value: 'Use cotton rag for proofs' },
    { id: 'frame', label: 'Frame', value: 'Suggest black oak' },
    { id: 'delivery', label: 'Delivery', value: 'Default to studio pickup' },
  ];
  const active = memories.map((m, i) => m.enabled ?? i <= index);
  const preview = h('ul', { class: 'recall' });
  const status = state(''),
    total = stat('');
  let previous = null;
  const undo = key(
    'Undo memory change',
    'Undo',
    () => {
      const i = previous;
      previous = null;
      change(i);
    },
    'ai-command',
  );
  const chips = memories.map(({ label }, i) =>
    key(
      label,
      label,
      () => {
        previous = i;
        change(i);
      },
      'ai-command',
    ),
  );
  function draw() {
    const saved = memories.filter((_, i) => active[i]);
    chips.forEach((b, i) => press(b, active[i]));
    undo.disabled = previous === null;
    number(total, saved.length);
    preview.replaceChildren(
      ...(saved.length ? saved.map((m) => h('li', {}, m.value)) : [h('li', {}, 'No preferences saved.')]),
    );
    return saved.map((m) => m.label);
  }
  function change(i) {
    active[i] = !active[i];
    const enabled = draw();
    status.textContent = memories[i].label + (active[i] ? ' remembered' : ' removed');
    emit({ id: memories[i].id, remember: active[i], enabled });
  }
  host.replaceChildren(
    row(label('Next reply'), total),
    h('div', { class: 'memories' }, chips),
    preview,
    row(status, undo),
  );
  status.textContent = 'Select what to remember';
  draw();
  return { destroy: dispose };
}
