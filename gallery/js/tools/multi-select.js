import { h } from '../../pieces/core.js';
import { key, mark, press } from '../specimen.js';
import { counts } from '../charts/counts.js';

export const id = 'multi-select',
  name = 'Multi select',
  about = 'Build a print set';
export const use =
  'Pick the prints in the order you want them. Tap a print or its title to add or remove it. The numbers show the order in your set.';
export const keys = [
  ['Tab', 'Move between prints'],
  ['Space or Enter', 'Select or remove a print'],
  ['Up or Down', 'Move through the list'],
  ['Home or End', 'Go to the first or last print'],
];
export const settings = (t) => [
  t.E(
    'limit',
    'Set size',
    '3',
    [
      ['2', 'Pair'],
      ['3', 'Three'],
      ['4', 'Four'],
    ],
    'Choose how many prints fit.',
  ),
  t.E(
    'start',
    'Selection',
    'pair',
    [
      ['none', 'Empty'],
      ['pair', 'Two'],
      ['full', 'Full'],
    ],
    'Start with a selection.',
  ),
];
export const variants = [
  ['Start a set', { start: 'none' }],
  ['A pair', { limit: 2, picks: [2, 1] }],
  ['All four', { limit: 4, start: 'full' }],
];
export const connect = `const set = document.querySelector('#multi-select');
mount(set, pictures, set.dataset);
set.addEventListener('printselection', e => {
  arrangePrints(e.detail.prints);
});`;

export function mount(host, pictures, options = {}) {
  host.classList.add('xpui-set');
  const limit = Math.min(pictures.length, [2, 3, 4].includes(+options.limit) ? +options.limit : 3);
  const initial =
    options.picks ??
    (options.start === 'none' ? [] : options.start === 'full' ? pictures.map((_, i) => i) : [0, 3]);
  const selected = new Set(initial.filter((i) => pictures[i]).slice(0, limit));
  const status = h('span', { role: 'status', class: 'ec-sr' });
  const counter = counts(),
    amount = h('span', { class: 'xpui-set-total' });
  const clear = key('Clear set', 'Clear', () => {
    selected.clear();
    sync(true);
    items[0].button.focus({ preventScroll: true });
  });
  const top = h(
    'div',
    { class: 'xpui-tool-row' },
    h('div', { class: 'xpui-set-label' }, 'Print set', amount),
    clear,
  );
  const items = pictures.map(({ name, src, title }, i) => {
    const number = h('span', { class: 'xpui-set-number' });
    const panel = h(
      'button',
      { type: 'button', tabindex: -1, onclick: () => toggle(i) },
      h('img', { src, alt: '', draggable: 'false' }),
      number,
    );
    const button = key(
      name,
      [h('span', { class: 'xpui-set-title' }, name), mark('M5 12l5 5 9-10')],
      () => toggle(i),
      'xpui-set-row',
    );
    button.title = title + ' · ' + name;
    button.addEventListener('keydown', (e) => {
      const dest = { ArrowUp: i - 1, ArrowDown: i + 1, Home: 0, End: pictures.length - 1 }[e.key];
      if (dest === undefined) return;
      e.preventDefault();
      items[(dest + items.length) % items.length].button.focus({ preventScroll: true });
    });
    for (const element of [button, panel]) {
      element.addEventListener('pointerenter', (e) => {
        if (e.pointerType === 'mouse') panel.toggleAttribute('data-peek', true);
      });
      element.addEventListener('pointerleave', () => panel.removeAttribute('data-peek'));
    }
    return { panel, button, number };
  });
  const preview = h(
    'div',
    { class: 'xpui-set-preview' },
    items.map((item) => item.panel),
  );
  const list = h(
    'div',
    { class: 'xpui-set-list', role: 'group', 'aria-label': 'Choose prints' },
    items.map((item) => item.button),
  );
  const hint = h('span', { class: 'xpui-set-hint' });
  host.replaceChildren(top, preview, list, hint, status);
  function toggle(i) {
    if (!selected.delete(i)) {
      if (selected.size === limit) {
        status.textContent = 'Remove a print before adding ' + pictures[i].name;
        return;
      }
      selected.add(i);
    }
    sync(true);
  }
  function sync(emit) {
    const order = [...selected],
      full = order.length === limit;
    counter.set(amount, order.length + ' / ' + limit);
    clear.disabled = !order.length;
    for (const [i, { panel, button, number }] of items.entries()) {
      const chosen = selected.has(i);
      number.textContent = chosen ? String(order.indexOf(i) + 1) : '';
      panel.setAttribute(
        'aria-label',
        'Toggle ' + pictures[i].name + (chosen ? ', position ' + number.textContent : ''),
      );
      for (const el of [button, panel]) {
        press(el, chosen);
        el.setAttribute('aria-disabled', String(full && !chosen));
      }
    }
    hint.textContent = full ? 'Remove a print to make room' : 'Pick up to ' + limit + ' prints in order';
    if (!emit) return;
    const prints = order.map((i) => pictures[i].name);
    status.textContent = prints.length ? prints.length + ' selected. ' + prints.join(', ') : 'Set cleared';
    host.dispatchEvent(
      new CustomEvent('printselection', { bubbles: true, detail: { prints, indices: order } }),
    );
  }
  sync(false);
  return {
    destroy() {
      counter.destroy();
    },
  };
}
