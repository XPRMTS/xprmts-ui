import { h } from '../../pieces/core.js';
import { key, mark } from '../specimen.js';
import { studio, select, row, hint, code, head, state, reveal } from '../studio.js';
import { action } from '../studio-action.js';
import { tabbed } from '../workshop.js';

export const id = 'permission-notice',
  name = 'Permission notice',
  about = 'Review access';
export const use =
  'Inspect the requested resource and scope. Deny the request or grant one read in this simulation. No device permission changes.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Files', 'Photos', 'Audio'];
export const settings = (t) => [select(t, 'mode', 'Access', 'files', modes, 'Choose the starting access.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#permission-notice');
mount(demo, [], demo.dataset);
demo.addEventListener('permissionnoticechange', e => {
  console.log(e.detail);
});`;

const requests = [
  { file: 'edition.csv', task: 'Count print orders', read: 'Count orders', result: '24 print orders' },
  { file: 'proof-14.jpg', task: 'Describe the print', read: 'Describe', result: 'Blue ink on paper' },
  {
    file: 'interview.wav',
    task: 'Transcribe the interview',
    read: 'Transcribe',
    result: '“Keep the first take.”',
  },
];

function pattern(index, right) {
  let lines = '';
  if (index === 0) {
    for (let i = 0; i < 7; i++) {
      const length = [72, 42, 58, 80, 51, 70, 36][right ? 6 - i : i];
      lines += '<path d="M4 ' + (5 + i * 8) + 'h12m8 0h' + length + '" />';
    }
  } else if (index === 1) {
    for (let i = 0; i < 10; i++) {
      lines +=
        '<path d="M2 ' +
        (25 + i * 3) +
        ' Q24 ' +
        (-18 + i * 6) +
        ' 50 ' +
        (21 + i * 3) +
        ' T110 ' +
        (14 + i * 4) +
        '" />';
    }
  } else {
    const peaks = right
      ? [6, 10, 7, 12, 18, 23, 16, 6, 3, 8, 10, 5, 3, 7, 17, 24, 20, 10, 4, 7, 11, 8, 4, 2]
      : [3, 7, 4, 9, 19, 14, 9, 13, 7, 5, 11, 17, 24, 18, 25, 16, 8, 5, 2, 6, 10, 7, 4, 2];
    lines = peaks.map((y, i) => '<path d="M' + (4 + i * 4.5) + ' ' + (28 - y) + 'v' + 2 * y + '"/>').join('');
  }
  return h('span', {
    class: 'permit-pattern',
    html:
      '<svg viewBox="0 0 112 56" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="' +
      (index === 1 ? 1.5 : 3) +
      '">' +
      lines +
      '</svg>',
  });
}

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'permissionnoticechange');
  let index = Math.max(
    0,
    modes.findIndex((m) => m.toLowerCase() === options.mode),
  );
  let phase = 'request';
  const file = code(''),
    title = head(''),
    note = state('');
  const lock = h(
    'span',
    { class: 'permit-lock' },
    mark('M7 11V8a5 5 0 0 1 10 0v3'),
    mark('M5 11h14v9.5H5ZM12 15v2'),
  );
  const gate = h('div', { class: 'permit-gate', 'aria-hidden': true });
  const copy = h('div', { class: 'permit-copy' }, title, note);
  const tabs = tabbed('Resource', modes, index, (i) => {
    if (i === index) return;
    index = i;
    show('request');
  });
  const secondary = key(
    'Deny',
    'Deny',
    () => show(phase === 'granted' ? 'revoked' : 'denied'),
    'permit-cancel',
  );
  const primary = action(onClose, ['Allow once', ...requests.map((r) => r.read), 'Reset'], () => {
    show(phase === 'request' ? 'granted' : phase === 'granted' ? 'used' : 'request');
  });
  const actions = h('div', { class: 'permit-actions' }, secondary, primary);
  function show(next, initial = false) {
    const { file: target, task, read, result } = requests[index];
    const granted = next === 'granted',
      asking = next === 'request';
    const ended = !asking && !granted;
    const allowed = asking ? null : granted;
    const refocus = ended && secondary.matches(':focus');
    phase = next;
    host.dataset.permission = next;
    if (file.textContent !== target) {
      file.textContent = target;
      gate.replaceChildren(pattern(index, false), lock, pattern(index, true));
    }
    title.textContent = next === 'used' ? result : task;
    note.textContent = {
      request: 'Read only · One task',
      granted: 'Access granted · One read left',
      denied: 'Access denied · File untouched',
      revoked: 'Access revoked · No read',
      used: 'Read complete · Access expired',
    }[next];
    secondary.hidden = ended;
    secondary.textContent = granted ? 'Revoke' : 'Deny';
    secondary.setAttribute('aria-label', secondary.textContent);
    primary.say(asking ? 'Allow once' : granted ? read : 'Reset');
    if (refocus) primary.button.focus({ preventScroll: true });
    if (initial) return;
    if (!host.matches(':has(:focus-visible)')) reveal(copy);
    const detail = { choice: asking || next === 'denied' ? null : modes[index], allowed, target };
    if (next === 'revoked' || next === 'used') detail.status = next;
    emit(detail);
  }
  host.replaceChildren(tabs, row(file, hint('Demo')), gate, copy, actions);
  show('request', true);
  return { destroy: dispose };
}
