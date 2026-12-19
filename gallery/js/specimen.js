import { choiceInput } from '../pieces/studies.js';
import { h } from '../pieces/core.js';
export const key = (label, body, act, cls = '') =>
  h('button', { type: 'button', class: 'sample-key ' + cls, 'aria-label': label, onclick: act }, body);
// Keep the action in the name when a rolling value supplies the visible text.
export const counterKey = (action, body, act, cls) =>
  key(null, [h('span', { class: 'ec-sr' }, action + ' '), ...body], act, cls);
// A drag and a key press can alternate without another focus event.
export function focusFrame(control, frame) {
  const show = (visible) => frame.toggleAttribute('data-key-focus', visible);
  control.addEventListener('focus', () => show(control.matches(':focus-visible')));
  control.addEventListener('blur', () => show(false));
  control.addEventListener('pointerdown', () => show(false));
  control.addEventListener('keydown', (e) => {
    if (/^(Arrow|Home$|End$|Page)/.test(e.key)) show(true);
  });
}
export const press = (node, on) => node.setAttribute('aria-pressed', String(on));
export const mark = (d) =>
  h('span', {
    class: 'sample-mark',
    'aria-hidden': true,
    html:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.8"><path d="' +
      d +
      '"/></svg>',
  });
export const arrow = (label, delta, fn) =>
  key(
    label,
    mark(delta === 1 ? 'M4 12h16m-7-7 7 7-7 7' : 'M20 12H4m7-7-7 7 7 7'),
    () => fn(delta),
    'sample-arrow',
  );
export const caption = (text) => h('span', { class: 'sample-label' }, text);
export function choices(label, items, select, { body = (text) => text, suffix = '' } = {}) {
  const keys = items.map((text, i) => key(text + suffix, body(text), () => select(i)));
  const row = h('div', { class: 'sample-choice xpui-choices', role: 'group', 'aria-label': label }, keys);
  row.style.setProperty('--choices', keys.length);
  function highlight(i) {
    row.toggleAttribute('data-empty', i < 0);
    if (i >= 0) row.style.setProperty('--choice', i);
  }
  choiceInput(row, keys, highlight);
  function show(i) {
    highlight(i);
    keys.forEach((el, j) => press(el, i === j));
  }
  return { row, show };
}
