import { h } from '../../pieces/core.js';
import { key, press } from '../specimen.js';
import { studio, select, row, pile, hint, code } from '../studio.js';
import { div, label, stat } from '../workshop.js';

export const id = 'trace-timeline',
  name = 'Trace timeline',
  about = 'Inspect latency';
export const use =
  'Inspect an agent run. Each bar starts when its call began. Its width shows elapsed time. Overlapping bars show parallel calls.';
export const keys = [
  ['Arrow keys', 'Select another call.'],
  ['Space or Enter', 'Keep a call selected.'],
];
const sample = [
  { name: 'Find', start: 0, duration: 130, detail: 'Search the catalog for the requested edition.' },
  { name: 'Read', start: 130, duration: 290, detail: 'Read stock and price from the matching record.' },
  { name: 'Reply', start: 420, duration: 580, detail: 'Stream the answer back to the visitor.' },
];
export const settings = (t) => [
  select(
    t,
    'mode',
    'Call',
    'find',
    sample.map((s) => s.name),
    'Choose the starting call.',
  ),
];
export const variants = sample.map((s) => [s.name, { mode: s.name.toLowerCase() }]);
export const connect = `const trace = document.querySelector('#trace-timeline');
trace.configure({spans: [
  {name:'Search', start:0, duration:120, detail:'6 matches'},
  {name:'Read', start:50, duration:200, detail:'2 references'}
]});
trace.addEventListener('tracetimelinechange', e => {
  inspectCall(e.detail.span);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, number, dispose } = studio(host, id, 'tracetimelinechange');
  const spans = options.spans ?? sample;
  if (!spans.length) {
    host.replaceChildren(hint('Waiting for the first call'));
    return { destroy: dispose };
  }
  const elapsed = Math.max(1, ...spans.map((s) => s.start + s.duration));
  let selected = Math.max(
    0,
    spans.findIndex((s) => s.name.toLowerCase() === options.mode),
  );
  const amount = stat(''),
    note = hint(''),
    range = code(''),
    track = pile();
  track.classList.add('trace-waterfall');
  const axis = row(...[0, 0.5, 1].map((f) => code(+(elapsed * f).toFixed(2) + (f === 1 ? ' ms' : ''))));
  const part = code('');
  const buttons = spans.map(({ name, start, duration }, i) => {
    const bar = h('i');
    bar.style.width = (100 * duration) / elapsed + '%';
    bar.style.marginLeft = (100 * start) / elapsed + '%';
    const button = key(
      null,
      [row(label(name), code(duration + ' ms')), div('ws-slot', bar)],
      () => choose(i),
      'trace-span',
    );
    button.onpointerenter = (e) => {
      if (e.pointerType === 'mouse') paint(i);
    };
    button.onkeydown = (e) => {
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const next = (i + step + spans.length) % spans.length;
      buttons[next].focus();
      choose(next);
    };
    return button;
  });
  function choose(i) {
    selected = i;
    paint(i);
    emit({ selection: spans[i].name, index: i, span: spans[i] });
  }
  function paint(i) {
    const s = spans[i];
    number(amount, s.duration + ' ms');
    part.textContent = Math.round((100 * s.duration) / elapsed) + '% of run';
    track.style.setProperty('--start', (s.start / elapsed) * 100 + '%');
    track.style.setProperty('--span', (s.duration / elapsed) * 100 + '%');
    note.textContent = s.detail ?? s.name;
    range.textContent = s.start + '–' + (s.start + s.duration) + ' ms';
    buttons.forEach((b, j) => {
      press(b, j === selected);
      b.toggleAttribute('data-preview', j === i);
    });
  }
  track.onpointerleave = track.onpointercancel = () => paint(selected);
  track.append(...buttons);
  host.replaceChildren(
    row(label('Agent trace'), code(spans.length + ' calls')),
    pile(axis, track),
    row(amount, pile(part, range)),
    note,
  );
  paint(selected);
  return { destroy: dispose };
}
