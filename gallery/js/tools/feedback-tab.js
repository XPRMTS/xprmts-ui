import { h } from '../../pieces/core.js';
import { mark, key, press } from '../specimen.js';
import { studio, select, row, state } from '../studio.js';
import { captionField } from '../preview-field.js';
import { action as primary } from '../studio-action.js';

export const id = 'feedback-tab',
  name = 'Feedback tab',
  about = 'Pin a note';
export const use =
  'Point to a spot on the cover. Add a note there and reopen it from the pin. Notes stay in this demo.';
export const keys = [
  ['Arrows', 'Move the pin'],
  ['Enter', 'Open the note or send your message'],
  ['Escape', 'Close the feedback tab'],
];
const modes = ['Idea', 'Issue', 'Praise'];
export const settings = (t) => [select(t, 'mode', 'Topic', 'idea', modes, 'Choose the starting topic.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#feedback-tab');
mount(demo, [], demo.dataset);
demo.addEventListener('feedbacktabchange', e => {
  console.log(e.detail);
});`;

const symbols = [
  'M8 16c0-3-3-3-3-8a7 7 0 0 1 14 0c0 5-3 5-3 8zM10 20h4M12 16V9',
  'M12 8v5m0 3v.1M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
  'M12 21 3 12C-3 4 8-1 12 6c4-7 15-2 9 6Z',
];

function sleeve() {
  const waves = Array.from({ length: 47 }, (_, i) => {
    const y = 19 + i * 3.6;
    return (
      'M-10 ' + (149 + i * 2.1) + 'C192 ' + (161 + i * 0.65) + ' 166 ' + (y - 96 + i * 4) + ' 388 ' + (y - 12)
    );
  });
  return h(
    'span',
    { class: 'sleeve', 'aria-hidden': true },
    h('span', {
      html:
        '<svg viewBox="0 0 360 196" preserveAspectRatio="none"><circle cx="262" cy="95" r="74"/><path fill="none" d="' +
        waves.join('') +
        '"/></svg>',
    }),
    h('b', {}, 'Drift'),
    h('span', {}, 'SIDE A'),
  );
}

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'feedbacktabchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  let x = [66, 48, 82][index],
    y = [40, 26, 67][index],
    saved;
  const field = captionField('Your message', false),
    input = field.input;
  onClose(() => field.api.destroy());
  const reply = state(''),
    hint = h('span', { class: 'pin-hint' }),
    title = h('span');
  const pin = h('span', { class: 'proof-pin', 'aria-hidden': true }, mark('M5 12h14m-7-7v14'));
  const cover = key(
    null,
    [sleeve(), pin],
    (e) => {
      const onPin = e.target.closest('.proof-pin') || !e.detail;
      if (onPin && saved && saved.x === x && saved.y === y) return reopen();
      if (e.detail && !onPin) {
        const r = cover.getBoundingClientRect();
        move((100 * (e.clientX - r.left)) / r.width, (100 * (e.clientY - r.top)) / r.height);
      }
      toggle(true);
    },
    'proof',
  );
  cover.onkeydown = (e) => {
    const step = e.shiftKey ? 10 : 2;
    const next = {
      ArrowLeft: [x - step, y],
      ArrowRight: [x + step, y],
      ArrowUp: [x, y - step],
      ArrowDown: [x, y + step],
    }[e.key];
    if (!next) return;
    e.preventDefault();
    move(...next);
  };
  const tab = key(null, [mark('M3 4H21V17H10L5 21V17H3Z'), title], () => toggle(box.inert), 'tab');
  const topics = modes.map((topic, i) =>
    key(topic, [mark(symbols[i]), topic], () => {
      index = i;
      reply.textContent = '';
      update();
    }),
  );
  const action = primary(onClose, ['Send note'], submit);
  const record = key(null, '', reopen, 'record');
  function reopen() {
    ({ x, y } = saved);
    index = modes.indexOf(saved.mode);
    if (!input.value.trim()) {
      input.value = saved.text;
      input.dispatchEvent(new Event('input'));
    }
    toggle(true);
    input.focus();
  }
  record.hidden = true;
  const form = h(
    'div',
    { class: 'note-fields' },
    h('div', { class: 'topics', role: 'group', 'aria-label': 'Topic' }, topics),
    field.root,
    action,
    reply,
  );
  const box = h('div', { class: 'note-box' }, h('div', {}, form));
  const editor = h('div', { class: 'proof-editor' }, cover, row(hint, tab), box, record);
  editor.onkeydown = (e) => {
    if (e.key === 'Escape' && !box.inert) {
      e.preventDefault();
      e.stopPropagation();
      toggle(false);
      tab.focus();
    }
  };
  input.onkeydown = (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      submit();
    }
  };
  input.oninput = () => {
    reply.textContent = '';
  };
  function move(a, b) {
    x = Math.max(0, Math.min(100, Math.round(a)));
    y = Math.max(0, Math.min(100, Math.round(b)));
    reply.textContent = '';
    update();
  }
  function toggle(open) {
    box.inert = !open;
    tab.setAttribute('aria-expanded', String(open));
    update();
  }
  function update() {
    const placed = saved && x === saved.x && y === saved.y;
    title.textContent = 'Feedback · ' + modes[index];
    hint.textContent = box.inert ? 'Tap to pin' : x + '%, ' + y + '%';
    cover.setAttribute(
      'aria-label',
      'Drift cover. Pin at ' + x + '% across, ' + y + '% down. Use arrows to move.',
    );
    cover.setAttribute('aria-expanded', String(!box.inert));
    pin.style.left = x + '%';
    pin.style.top = y + '%';
    if (Boolean(placed) !== pin.hasAttribute('data-saved')) {
      pin.toggleAttribute('data-saved', Boolean(placed));
      pin.replaceChildren(mark(placed ? 'M5 12l4 4 10-10' : 'M5 12h14m-7-7v14'));
    }
    topics.forEach((node, i) => press(node, i === index));
  }
  function submit() {
    const text = input.value.trim();
    if (!text) {
      reply.textContent = 'Enter your message';
      input.focus();
      return;
    }
    saved = { text, mode: modes[index], x, y };
    record.replaceChildren(
      mark(symbols[index]),
      h('span', {}, h('b', {}, saved.mode + ' · ' + x + '%, ' + y + '%'), h('span', {}, text)),
    );
    record.hidden = false;
    input.value = '';
    input.dispatchEvent(new Event('input'));
    reply.textContent = saved.mode + ' submitted in demo';
    update();
    emit({ ...saved });
  }
  toggle(false);
  host.replaceChildren(editor);
  return { destroy: dispose };
}
