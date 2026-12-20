import { accepts, availability_picker as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { h, clamp } from '../../pieces/core.js';
import { key, press, mark } from '../specimen.js';
import { counts } from '../charts/counts.js';
import { days, hours, time, index, paint, ranges } from '../studio-week.js';

export const id = 'availability-picker',
  name = 'Availability picker',
  about = 'Set hours';
export const use =
  'Tap a free hour or drag across the week to mark a block. Start on a selected time to clear it. Select a day to fill or empty it.';
export const keys = [
  ['Arrows', 'Move between hours and days'],
  ['Space or Enter', 'Toggle an hour'],
  ['Escape', 'Cancel a drag'],
  ['Control or Command + Z', 'Undo the last change'],
];
export const settings = (t) => [
  t.E(
    'plan',
    'Week',
    'studio',
    [
      ['studio', 'Studio'],
      ['open', 'All hours'],
      ['empty', 'Blank'],
    ],
    'Start with an example week.',
  ),
  t.B('clock', '24-hour time', false, 'Use 09:00 to 17:00.'),
];
export const variants = [
  ['Blank week', { plan: 'empty' }],
  ['Afternoons', { plan: 'pm', clock: true }],
  ['All hours', { plan: 'open' }],
];
export const connect = `const week = document.querySelector('#availability-picker');
mount(week, [], week.dataset);
week.addEventListener('availabilitychange', e => {
  const {hours, ranges} = e.detail;
  saveStudioHours(hours, ranges);
});`;

export function mount(host, _pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Use up to 40 unique slot numbers. Monday at 9 is 0, Friday at 9 is 4 and Friday at 16 is 39.',
    );

  host.classList.add('xpui-week');
  const format = String(options.clock) === 'true' ? (n) => String(n).padStart(2, '0') + ':00' : time;
  const plans = {
    studio: [0, 1, 5, 6, 8, 10, 13, 18, 19, 22, 23, 24, 26, 27, 29, 31, 32, 36],
    empty: [],
    open: Array.from({ length: 40 }, (_, i) => i),
    pm: Array.from({ length: 20 }, (_, i) => i + 20),
  };
  let week = new Set(input?.slots ?? plans[options.plan ?? 'studio'] ?? plans.studio);
  let focus = 0,
    gesture;
  const undoStack = [];
  const numbers = counts();
  const total = h('strong', { 'aria-hidden': true });
  const status = h('span', { class: 'ec-sr', role: 'status' });
  const clear = key('Clear all hours', 'Clear', () => commit(new Set()));
  const undo = key('Undo change', mark('M4 10h10a6 6 0 0 1 0 12h-3M9 5l-5 5 5 5'), back);
  const heading = h(
    'div',
    { class: 'xpui-tool-row' },
    h('strong', {}, input?.title ?? 'Studio hours'),
    h('div', { class: 'xpui-week-total' }, total, ' free'),
    status,
  );
  const details = h('span', { class: 'xpui-week-detail' });
  const daysRow = days.map((day, x) =>
    key(day, day, () => {
      const next = new Set(week);
      const full = hours.every((_, y) => next.has(index(x, y)));
      hours.forEach((_, y) => (full ? next.delete(index(x, y)) : next.add(index(x, y))));
      commit(next);
    }),
  );
  const columns = h('div', { class: 'xpui-week-days' }, daysRow);
  const grid = h('div', { class: 'xpui-week-grid', role: 'group', 'aria-label': 'Select available hours' });
  const times = h(
    'div',
    { class: 'xpui-week-times', 'aria-hidden': true },
    hours.map((n) => h('span', {}, format(n))),
  );
  const actions = h('div', { class: 'xpui-tool-row xpui-week-foot' }, details, undo, clear);
  const cells = [];
  function slotName(i) {
    const hour = hours[Math.floor(i / days.length)];
    return days[i % days.length] + ' ' + format(hour) + ' to ' + format(hour + 1);
  }
  hours.forEach((_, y) =>
    days.forEach((_, x) => {
      const i = index(x, y);
      const button = h(
        'button',
        { type: 'button', 'data-slot': i, tabindex: i === 0 ? 0 : -1, 'aria-label': slotName(i) },
        h('span'),
      );
      button.onfocus = () => {
        cells[focus].tabIndex = -1;
        focus = i;
        button.tabIndex = 0;
        if (!gesture) highlight(i);
      };
      button.onblur = () => {
        if (!gesture) highlight();
      };
      button.onpointerenter = (e) => {
        if (e.pointerType === 'mouse' && !gesture) highlight(i);
      };
      button.onclick = (e) => {
        if (e.detail === 0 && !gesture) commit(paint(week, i, i));
      };
      button.onkeydown = (e) => {
        const pos = {
          ArrowLeft: [x - 1, y],
          ArrowRight: [x + 1, y],
          ArrowUp: [x, y - 1],
          ArrowDown: [x, y + 1],
          Home: [0, y],
          End: [4, y],
        }[e.key];
        if (!pos || gesture) return;
        e.preventDefault();
        cells[index(clamp(pos[0], 0, 4), clamp(pos[1], 0, 7))].focus();
      };
      grid.append(button);
      cells.push(button);
    }),
  );
  const body = h('div', { class: 'xpui-week-body' }, times, grid);
  host.replaceChildren(heading, columns, body, actions);

  function highlight(i) {
    const x = i % 5,
      y = Math.floor(i / 5);
    daysRow.forEach((el, col) => el.toggleAttribute('data-lit', col === x));
    [...times.children].forEach((el, row) => el.toggleAttribute('data-lit', row === y));
    details.textContent = i === undefined ? 'Drag to select' : days[x] + ' ' + format(hours[y]);
  }
  function display(selected) {
    cells.forEach((cell, i) => {
      const on = selected.has(i);
      if (cell.getAttribute('aria-pressed') !== String(on)) press(cell, on);
      cell.toggleAttribute('data-above', on && selected.has(i - 5));
      cell.toggleAttribute('data-below', on && selected.has(i + 5));
      const badge = cell.firstChild;
      let duration = 0;
      if (on && !selected.has(i - 5)) {
        for (let j = i; selected.has(j); j += 5) duration++;
      }
      const label = duration ? duration + 'h' : '';
      if (badge.textContent !== label) {
        badge.textContent = label;
        cell.setAttribute('aria-label', slotName(i) + (label ? ', ' + label + ' block' : ''));
      }
    });
    daysRow.forEach((button, x) => {
      const n = hours.filter((_, y) => selected.has(index(x, y))).length;
      button.setAttribute('aria-pressed', n === 8 ? 'true' : n ? 'mixed' : 'false');
      button.setAttribute('aria-label', days[x] + ', ' + n + ' hours free');
    });
    numbers.set(total, selected.size + 'h');
    undo.disabled = !undoStack.length;
    clear.disabled = !selected.size;
  }
  function commit(next, record = true) {
    if (gesture) return;
    if (record) {
      undoStack.push(week);
      if (undoStack.length > 40) undoStack.shift();
    }
    week = next;
    display(week);
    status.textContent = week.size + (week.size === 1 ? ' hour free' : ' hours free');
    host.dispatchEvent(
      new CustomEvent('availabilitychange', {
        bubbles: true,
        detail: { hours: week.size, ranges: ranges(week) },
      }),
    );
  }
  function back() {
    if (gesture || !undoStack.length) return;
    const focused = host.getRootNode().activeElement === undo;
    commit(undoStack.pop(), false);
    if (focused && undo.disabled) cells[focus].focus({ preventScroll: true });
  }
  function preview(to) {
    if (gesture.to === to) return;
    gesture.to = to;
    gesture.result = paint(week, gesture.from, to);
    display(gesture.result);
    highlight(to);
  }
  grid.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0 || gesture) return;
    const slot = e.target.closest('[data-slot]');
    if (!slot) return;
    const from = Number(slot.dataset.slot);
    slot.focus({ preventScroll: true });
    gesture = { id: e.pointerId, from, b: grid.getBoundingClientRect() };
    grid.setPointerCapture(e.pointerId);
    preview(from);
  };
  grid.onpointermove = (e) => {
    if (gesture?.id !== e.pointerId) return;
    const { b } = gesture;
    preview(
      index(
        clamp(Math.floor((5 * (e.clientX - b.left)) / b.width), 0, 4),
        clamp(Math.floor((8 * (e.clientY - b.top)) / b.height), 0, 7),
      ),
    );
  };
  grid.onpointerleave = () => {
    if (!gesture) highlight();
  };
  function release(cancel) {
    const { id, result, to } = gesture;
    gesture = null;
    if (grid.hasPointerCapture(id)) grid.releasePointerCapture(id);
    if (cancel) display(week);
    else {
      commit(result);
      cells[to].focus({ preventScroll: true });
    }
    highlight();
  }
  grid.onpointerup = (e) => {
    if (gesture?.id === e.pointerId) release(false);
  };
  grid.onlostpointercapture = (e) => {
    if (gesture?.id === e.pointerId) release(true);
  };
  function shortcuts(e) {
    if (e.key === 'Escape' && gesture) {
      e.stopPropagation();
      release(true);
    } else if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
      e.preventDefault();
      back();
    }
  }
  host.addEventListener('keydown', shortcuts);
  highlight();
  display(week);
  return {
    destroy() {
      numbers.destroy();
      host.removeEventListener('keydown', shortcuts);
    },
  };
}
