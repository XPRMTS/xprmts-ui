import { h } from '../../pieces/core.js';
import { key, press, arrow } from '../specimen.js';
import { studio, photo, select } from '../studio.js';

export const id = 'lit-word',
  name = 'Lit word',
  about = 'Light up a word';
export const use =
  'Drag the lit strip from word to word. Tap a line or use the arrows. Pass words with three short lines to use your own text.';
export const keys = [
  ['Up or Down', 'Move the highlight'],
  ['Space or Enter', 'Light a line'],
];
export const settings = (t) => [
  select(t, 'line', 'Word', 'the', ['Find', 'The', 'Light'], 'Choose the highlighted line.'),
];
export const variants = [
  ['First line', { line: 'find' }],
  ['Middle', { line: 'the', art: 2 }],
  ['Last line', { line: 'light', art: 0 }],
];
export const connect = `const demo = document.querySelector('#lit-word');
mount(demo, pictures, demo.dataset);
demo.addEventListener('litwordchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'litwordchange');
  const words = options.words ?? ['Find', 'The', 'Light'];
  if (
    !Array.isArray(words) ||
    words.length !== 3 ||
    !Array.from(words).every((w) => typeof w === 'string' && w.trim() && w.length <= 32)
  ) {
    host.replaceChildren(h('p', { role: 'status' }, 'Use three short lines of up to 32 characters each.'));
    return { destroy: dispose };
  }
  let index = Math.max(
    0,
    words.findIndex((w) => w.toLowerCase() === String(options.line ?? words[1]).toLowerCase()),
  );
  const lit = h(
    'span',
    { class: 'word-lamp' },
    photo(pictures[options.art ?? 1] ?? pictures[0]),
    words.map((word) => h('span', { 'aria-hidden': true }, word)),
  );
  let drag,
    dragged = false;
  const rows = words.map((word, i) =>
    key(word, word, (e) => {
      if (!dragged || !e.detail) choose(i);
    }),
  );
  const card = h('div', { class: 'lit-plate' }, lit, rows);
  const status = h('span', { class: 'st-sub', role: 'status' });

  function light(line) {
    card.style.setProperty('--lit-line', line);
  }
  function choose(next, announce = true) {
    index = next;
    light(index);
    status.textContent = '0' + (index + 1) + ' / 03';
    rows.forEach((button, i) => press(button, i === index));
    if (announce) emit({ word: words[index], line: index + 1 });
  }
  function move(delta) {
    choose((index + delta + words.length) % words.length);
  }
  card.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && drag) {
      cancel();
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (!['ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    cancel();
    move(e.key === 'ArrowDown' ? 1 : -1);
    rows[index].focus({ preventScroll: true });
  });

  // Only the lit word takes a drag. The other lines keep normal page scrolling.
  card.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    dragged = false;
    if (e.target !== rows[index]) return;
    e.target.setPointerCapture(e.pointerId);
    drag = {
      id: e.pointerId,
      start: e.clientY,
      height: e.target.getBoundingClientRect().height,
      line: index,
    };
  });
  card.addEventListener('pointermove', (e) => {
    if (drag?.id !== e.pointerId) return;
    const delta = e.clientY - drag.start;
    if (!dragged && Math.abs(delta) < 4) return;
    if (!dragged) {
      dragged = true;
      card.setAttribute('data-dragging', '');
    }
    drag.line = Math.max(0, Math.min(words.length - 1, index + delta / drag.height));
    light(drag.line);
  });
  card.addEventListener('pointerup', (e) => {
    if (drag?.id !== e.pointerId) return;
    const next = Math.round(drag.line);
    drag = null;
    card.removeAttribute('data-dragging');
    if (dragged) choose(next, next !== index);
  });
  function cancel(e) {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    drag = null;
    card.removeAttribute('data-dragging');
    light(index);
  }
  card.addEventListener('lostpointercapture', cancel);
  card.addEventListener('pointercancel', cancel);
  host.replaceChildren(
    card,
    h(
      'div',
      { class: 'xpui-tool-row' },
      arrow('Previous word', -1, move),
      status,
      arrow('Next word', 1, move),
    ),
  );
  if (options.words) {
    const measure = document.createElement('canvas').getContext('2d');
    const fit = () => {
      const family = getComputedStyle(rows[0]).fontFamily;
      measure.font = '590 100px ' + family;
      words.forEach((word, i) => {
        const width = Math.max(1, measure.measureText(word).width);
        const size = Math.min(21, 7800 / width);
        for (const el of [rows[i], lit.children[i + 1]]) el.style.fontSize = size + 'cqi';
      });
    };
    fit();
    document.fonts.ready.then(() => {
      if (card.isConnected) fit();
    });
  }
  choose(index, false);
  return { destroy: dispose };
}
