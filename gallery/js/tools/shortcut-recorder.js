import { shortcut as validateRecords, showIssue } from '../record-inputs.js';
import { action as primary } from '../studio-action.js';
import { h } from '../../pieces/core.js';
import { key, mark, press } from '../specimen.js';
import { studio, select, icons } from '../studio.js';

export const id = 'shortcut-recorder',
  name = 'Shortcut recorder',
  about = 'Set keys';
export const use =
  'Record a key combination for opening the palette. On a phone, use the keys below. This demo records only while focused.';
export const keys = [
  ['Letter or number', 'Save with the active modifiers'],
  ['Escape', 'Cancel recording'],
];
export const settings = (t) => [
  select(t, 'preset', 'Shortcut', 'command', ['Command', 'Control', 'Empty'], 'Choose a starting shortcut.'),
];
export const variants = [
  ['Windows', { preset: 'control' }],
  ['Unassigned', { preset: 'empty' }],
  ['Custom', { keys: ['Alt', 'Shift', 'P'] }],
];
export const connect = `const demo = document.querySelector('#shortcut-recorder');
mount(demo, [], demo.dataset);
demo.addEventListener('shortcutchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  if (Object.hasOwn(options, 'keys')) {
    const issue = validateRecords(options);
    if (issue) return showIssue(host, issue);
  }
  const { emit, pop, dispose, onClose } = studio(host, id, 'shortcutchange');
  let saved = options.keys ?? { empty: [], control: ['Ctrl', 'K'] }[options.preset] ?? ['⌘', 'K'],
    draft = [],
    active = false;
  const display = h('div', { class: 'shortcut-display st-surface', role: 'status' });
  const record = primary(onClose, ['Record shortcut', 'Cancel'], () => {
    active = !active;
    draft = [];
    draw();
    record.button.focus({ preventScroll: true });
  });
  const clear = key('Clear shortcut', mark(icons.close), () => save([]), 'st-icon');
  const buttons = ['Ctrl', 'Alt', 'Shift', '⌘', 'K', 'P', 'B', 'S'].map((name, i) =>
    key(
      name,
      name,
      () => {
        if (i >= 4) {
          save([...draft, name]);
          record.button.focus({ preventScroll: true });
          return;
        }
        draft = draft.includes(name) ? draft.filter((x) => x !== name) : [...draft, name];
        draw();
      },
      'st-on',
    ),
  );
  const pad = h('div', { class: 'shortcut-pad' }, buttons);
  const label = h('span', { class: 'st-sub' });
  host.replaceChildren(
    h('div', { class: 'xpui-tool-row' }, 'Open palette', clear),
    display,
    label,
    pad,
    record,
  );
  function draw() {
    const keys = active ? draft : saved;
    display.replaceChildren(
      ...(keys.length
        ? keys.map((k) => h('kbd', {}, k))
        : [h('span', {}, active ? 'Press keys' : 'Not set')]),
    );
    clear.disabled = active || !saved.length;
    pad.hidden = !active;
    label.textContent = active ? 'Type a shortcut or tap keys' : 'Shortcut for this demo';
    record.say(active ? 'Cancel' : 'Record shortcut');
    buttons.slice(0, 4).forEach((b) => press(b, draft.includes(b.textContent)));
  }
  function save(keys) {
    saved = keys;
    active = false;
    draft = [];
    draw();
    pop(display);
    emit({ keys: [...keys] });
  }
  function handle(e) {
    if (!active || e.repeat || e.isComposing || ['Tab', ' ', 'Enter'].includes(e.key)) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      active = false;
      draw();
      record.button.focus();
      return;
    }
    const mods = ['ctrlKey', 'altKey', 'shiftKey', 'metaKey'].flatMap((m, i) =>
      e[m] ? [buttons[i].textContent] : [],
    );
    if (['Control', 'Alt', 'Shift', 'Meta'].includes(e.key)) {
      draft = mods;
      draw();
      return;
    }
    if (e.key.length !== 1) return;
    e.preventDefault();
    e.stopPropagation();
    save([...new Set([...draft, ...mods]), e.key.toUpperCase()]);
    record.button.focus();
  }
  host.addEventListener('keydown', handle);
  onClose(() => host.removeEventListener('keydown', handle));
  draw();
  return { destroy: dispose };
}
