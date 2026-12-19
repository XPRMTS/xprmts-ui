import { h } from '../../pieces/core.js';
import { key, press } from '../specimen.js';
import { studio, select, state, row, code, reveal } from '../studio.js';
import { captionField } from '../preview-field.js';
import { action } from '../studio-action.js';
import { label, tabbed } from '../workshop.js';

export const id = 'code-review',
  name = 'Code review',
  about = 'Review a specific line';
export const use =
  'Pick a source line and leave a note or blocker. Each line retains a finding and a draft. Resolve or reopen the finding without losing its original location. Supply a file, revision, firstLine and lines for an excerpt. Changing the excerpt starts a fresh review.';
export const keys = [
  ['Space', 'Choose a line or change severity'],
  ['Enter', 'Save a finding'],
];
const modes = ['L1', 'L2', 'L3'];
export const settings = (t) => [select(t, 'mode', 'Line', 'l1', modes, 'Choose the active line.')];
export const variants = [
  ['Note', { mode: 'l1', text: 'Is this in dollars?' }],
  ['Blocker', { mode: 'l3', text: 'Handle empty carts.', blocker: true }],
  ['Resolved', { mode: 'l2', text: 'Use cart quantity.', resolved: true }],
];
export const connect = `document.querySelector('#code-review').addEventListener('codereviewchange', e => {
  console.log(e.detail.file, e.detail.line, e.detail.resolved);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'codereviewchange');
  let selected = Math.max(0, modes.indexOf(options.mode?.toUpperCase() || 'L1'));
  const lines = options.lines ?? ['const price = 40', 'const qty = 3', 'return price * qty'];
  const file = options.file ?? 'price.js';
  const first = options.firstLine ?? 1;
  if (
    !Array.isArray(lines) ||
    !lines.length ||
    lines.length > 30 ||
    lines.some((l) => typeof l !== 'string') ||
    !Number.isInteger(first) ||
    first < 1 ||
    first > 1000000 ||
    typeof file !== 'string'
  ) {
    host.replaceChildren(state('Supply a file, a starting line and up to 30 lines.'));
    return { destroy: dispose };
  }
  selected = Math.min(selected, lines.length - 1);
  const anchor = (i) => 'L' + (first + i);
  const revision = options.revision ?? 'sample';
  const findings = lines.map(() => null),
    drafts = lines.map(() => ({ text: '', severity: 0 }));
  const levels = ['Note', 'Blocker'];
  if (options.text)
    findings[selected] = {
      text: options.text,
      severity: options.blocker ? 1 : 0,
      resolved: !!options.resolved,
    };
  const field = captionField('Review note'),
    input = field.input;
  onClose(() => field.api.destroy());
  const count = code(''),
    reply = state(''),
    severity = h('div');
  const linesUI = lines.map((line, i) => {
    const button = key(null, [code(anchor(i)), h('span', {}, line), h('b')], () => choose(i), 'review-line');
    return button;
  });
  const toggle = key(
    null,
    'Resolve',
    () => {
      const finding = findings[selected];
      if (!finding) return;
      finding.resolved = !finding.resolved;
      draw();
      report();
    },
    'review-toggle',
  );
  const save = action(onClose, ['Add note', 'Replace note'], submit);
  function report() {
    const f = findings[selected];
    emit({
      file,
      revision,
      mode: anchor(selected),
      line: first + selected,
      source: lines[selected],
      text: f.text,
      severity: levels[f.severity],
      resolved: f.resolved,
    });
  }
  function submit() {
    const text = input.value.trim();
    if (!text) {
      reply.textContent = 'Enter review note';
      input.focus();
      return;
    }
    findings[selected] = { text, severity: drafts[selected].severity, resolved: false };
    input.value = '';
    input.dispatchEvent(new Event('input'));
    draw();
    reveal(reply);
    report();
  }
  function choose(i) {
    selected = i;
    const draft = drafts[i];
    input.value = draft.text;
    input.dispatchEvent(new Event('input'));
    severity.replaceChildren(tabbed('Severity', levels, draft.severity, (j) => (draft.severity = j)));
    draw();
  }
  function draw() {
    count.textContent = findings.filter((f) => f && !f.resolved).length + ' open';
    linesUI.forEach((button, i) => {
      const f = findings[i];
      press(button, i === selected);
      button.setAttribute(
        'aria-description',
        f ? (f.resolved ? 'Resolved' : levels[f.severity]) : 'No finding',
      );
      button.lastChild.textContent = f ? (f.resolved ? '✓' : f.severity ? '!' : '●') : '';
    });
    const f = findings[selected];
    reply.textContent = f
      ? (f.resolved ? 'Resolved' : levels[f.severity]) + ' · ' + anchor(selected) + ' · ' + f.text
      : '';
    toggle.hidden = !f;
    toggle.textContent = f?.resolved ? 'Reopen' : 'Resolve';
    save.say(f ? 'Replace note' : 'Add note');
  }
  input.oninput = () => {
    drafts[selected].text = input.value;
  };
  input.onkeydown = (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      submit();
    }
  };
  host.replaceChildren(
    row(label(file + (options.revision ? ' · ' + revision : '')), count),
    h('div', { class: 'review-lines' }, linesUI),
    row(reply, toggle),
    severity,
    field.root,
    save,
  );
  choose(selected);
  return { destroy: dispose };
}
