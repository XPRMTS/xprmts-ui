import { accepts, red_pen_notes as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { actionKey } from '../studio-action.js';
import { h, still, T } from '../../pieces/core.js';
import { key, mark, press } from '../specimen.js';

export const id = 'red-pen-notes',
  name = 'Red-pen notes',
  about = 'Edit a proof';
export const use =
  'Select a marked word to see the proposed edit. Keep your wording or apply the change. Undo brings back the last mark you reviewed.';
export const keys = [
  ['Tab', 'Move between marks and actions'],
  ['Space or Enter', 'Review a mark or make a decision'],
  ['Control or Command + Z', 'Undo the last decision'],
];
export const settings = (t) => [
  t.E(
    'pen',
    'Ink',
    'red',
    [
      ['red', 'Red'],
      ['blue', 'Blue'],
      ['graphite', 'Graphite'],
    ],
    'Choose a pen for the proof.',
  ),
  t.E(
    'stage',
    'Review',
    'new',
    [
      ['new', 'New'],
      ['last', 'Last note'],
      ['done', 'Clean'],
    ],
    'Start at a point in the edit.',
  ),
];
export const variants = [
  ['Circle the number', { pen: 'blue', active: 1 }],
  ['One cut left', { stage: 'last' }],
  ['Clean copy', { stage: 'done' }],
];
export const connect = `const proof = document.querySelector('#red-pen-notes');
mount(proof, [], proof.dataset);
proof.addEventListener('proofchange', e => {
  saveDraft(e.detail.text, e.detail.remaining);
});`;

const marksData = [
  ['edtion', 'edition', 'Spelling', 'M1 19Q26 14 52 18T99 15M8 21Q43 15 86 18'],
  ['25', '20', 'Print run', 'M72 4C9 -2 -20 20 32 22S121 7 77 3Q60 1 37 4'],
  ['is is', 'is', 'Repeated word', 'M45 13L99 8M48 15L92 13'],
];
const original = ['The first ', ' of After Dark has ', ' prints. Each one ', ' signed by hand.'];
const check = 'M4 12l5 5L20 6',
  back = 'M4 5v6h6M5 11a8 8 0 1 1 2 7';
export function mount(host, _pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Interleave four plain text passages with three edits. Give each original, replacement and reason.',
    );
  const initial = input?.parts ?? original;
  const edits = input ? input.edits.map((edit, i) => [...edit, marksData[i][3]]) : marksData;
  host.classList.add('xpui-proof');
  host.dataset.pen = options.pen ?? 'red';
  const history = [],
    decisions = [null, null, null];
  let current = options.active ?? 0;
  function begin(stage) {
    const n = stage === 'last' ? 2 : stage === 'done' ? 3 : 0;
    history.length = 0;
    decisions.fill(null);
    for (let i = 0; i < n; i++) {
      history.push(i);
      decisions[i] = true;
    }
    current = n === 3 ? -1 : n;
  }
  if (options.stage) begin(options.stage);
  const remaining = h('span'),
    heading = h('div', { class: 'xpui-proof-meta' }, h('span', {}, input ? 'Draft' : 'Proof 04'), remaining);
  const marks = edits.map(([word, fix, reason, d], i) => {
    const line = h('span', {
      class: 'xpui-proof-ink',
      'aria-hidden': true,
      html: '<svg viewBox="0 0 100 24" preserveAspectRatio="none"><path pathLength="1" d="' + d + '"/></svg>',
    });
    const node = h(
      'button',
      {
        type: 'button',
        'aria-label': 'Review ' + word + ', ' + reason,
        onclick: () => {
          current = i;
          render();
        },
      },
      word,
      line,
    );
    return { node, plain: h('span'), line };
  });
  const paragraph = h(
    'p',
    { class: 'xpui-proof-text' },
    initial[0],
    marks.map(({ node, plain }, i) => [node, plain, initial[i + 1]]),
  );
  // Reserve the longest version so actions never jump underneath a second tap.
  const measure = h(
    'p',
    { class: 'xpui-proof-text', 'aria-hidden': true },
    initial[0],
    edits.map(([word, fix], i) => [h('span', {}, word.length > fix.length ? word : fix), initial[i + 1]]),
  );
  const paper = h(
    'div',
    { class: 'xpui-proof-paper' },
    heading,
    h('strong', {}, input ? input.title : 'After Dark'),
    h('div', { class: 'xpui-proof-copy' }, measure, paragraph),
  );
  const reason = h('span'),
    edit = h('strong'),
    status = h('div', { class: 'xpui-proof-edit', role: 'status' }, reason, edit);
  const undo = key('Undo edit', [mark(back), 'Undo'], revert);
  const keep = key('Keep original', 'Keep original', () => decide(false));
  const apply = actionKey('Apply edit', [mark(check), 'Apply edit'], () => decide(true));
  const reset = actionKey('Review again', 'Review again', () => {
    begin();
    render(true);
    apply.focus({ preventScroll: true });
  });
  const actions = h('div', { class: 'xpui-proof-actions' }, keep, apply, reset);
  host.replaceChildren(paper, h('div', { class: 'xpui-tool-row' }, status, undo), actions);
  function render(emit = false) {
    const done = current < 0;
    let text = initial[0];
    remaining.textContent = done ? 'Reviewed' : 3 - history.length + ' left';
    marks.forEach(({ node, line, plain }, i) => {
      const pending = decisions[i] === null,
        active = current === i;
      const word = edits[i][decisions[i] ? 1 : 0];
      text += word + initial[i + 1];
      node.hidden = !pending;
      plain.hidden = pending;
      plain.textContent = word;
      press(node, active);
      if (active && !still.matches) {
        const path = line.querySelector('path');
        path.getAnimations().forEach((a) => a.cancel());
        path.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], {
          duration: T(330),
          easing: 'ease-out',
        });
      }
    });
    undo.disabled = !history.length;
    keep.hidden = apply.hidden = done;
    reset.hidden = !done;
    reason.textContent = done ? 'Proof complete' : edits[current][2];
    edit.textContent = done
      ? decisions.filter(Boolean).length + ' of 3 changes applied'
      : edits[current][0] + ' → ' + edits[current][1];
    if (emit)
      host.dispatchEvent(
        new CustomEvent('proofchange', {
          bubbles: true,
          detail: { text, remaining: 3 - history.length, decisions: [...decisions] },
        }),
      );
  }
  function decide(accept) {
    if (current < 0) return;
    history.push(current);
    decisions[current] = accept;
    current = decisions.indexOf(null);
    render(true);
    if (current < 0) reset.focus({ preventScroll: true });
  }
  function revert() {
    if (!history.length) return;
    current = history.pop();
    decisions[current] = null;
    render(true);
    marks[current].node.focus({ preventScroll: true });
  }
  function shortcut(e) {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && history.length) {
      e.preventDefault();
      revert();
    }
  }
  host.addEventListener('keydown', shortcut);
  render();
  return {
    destroy() {
      apply.destroy();
      reset.destroy();
      host.removeEventListener('keydown', shortcut);
    },
  };
}
