import { h } from '../../pieces/core.js';
import { key, mark, press, choices } from '../specimen.js';
import { studio, select, icons, row, hint, code, rail } from '../studio.js';

export const id = 'context-meter',
  name = 'Context meter',
  about = 'Fit a prompt';
export const use =
  'Select the sample files to include. The large count shows input. Reserve output space with the slider. Stripes indicate the reserved part. Remove a file or choose a larger window when the prompt is too long.';
export const keys = [
  ['Space or Enter', 'Activate the focused button'],
  ['Arrows', 'Adjust the reserve'],
];
export const settings = (t) => [
  select(t, 'window', 'Window', '8k', ['4K', '8K', '16K'], 'Choose a sample context size.'),
];
export const variants = [
  ['Too long', { window: '4k' }],
  ['Just the message', { selected: [] }],
  ['Reply needs room', { reserveTokens: 4000 }],
  ['Long window', { window: '16k', selected: [0, 1, 2], reserveTokens: 3000 }],
];
export const connect = `const meter = document.querySelector('#context-meter');
meter.configure({
  messageTokens: 1850, limit: 8192, files: [{name:'src/app.ts', tokens:2140}]
});
meter.addEventListener('contextchange', e => {
  updateContext(e.detail.files, e.detail.tokens, e.detail.limit);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, number, dispose } = studio(host, id, 'contextchange');
  const sources = options.files ?? [
    { name: 'Brief.md', tokens: 900 },
    { name: 'Review.txt', tokens: 3600 },
    { name: 'Catalog.csv', tokens: 4500 },
  ];
  const files = sources.map((file) => file.name),
    cost = sources.map((file) => file.tokens);
  const chosen = new Set(
    options.selected ?? files.map((_, i) => i).slice(0, options.files ? files.length : 2),
  );
  const base = options.messageTokens ?? 500;
  const reserved = code('');
  let reserve = options.reserveTokens ?? 0;
  const budget = rail('Reserve reply tokens', reserve, options.limit || 16000, (n) => {
    reserve = n;
    show(true);
  });
  budget.step = options.limit ? 1 : 250;
  let index = { '4k': 0, '16k': 2 }[options.window] ?? 1;
  const choice = choices('Window', ['4K', '8K', '16K'], (i) => {
    index = i;
    show(true);
  });
  const value = h('strong'),
    status = h('span', { role: 'status', class: 'st-sub' });
  const units = Array.from({ length: 32 }, () => h('i'));
  const rows = files.map((f, i) =>
    key(
      null,
      [mark(icons.plus), h('span', {}, f), h('small', {}, cost[i] + ' tokens')],
      () => {
        if (!chosen.delete(i)) chosen.add(i);
        show(true);
      },
      'st-on',
    ),
  );
  const strip = h(
    'div',
    { class: 'token-strip', role: 'meter', 'aria-label': 'Context used', 'aria-valuemin': 0 },
    units,
  );
  host.replaceChildren(
    options.limit ? h('strong', {}, 'Context') : choice.row,
    h('div', { class: 'xpui-tool-row' }, value, status),
    strip,
    h('div', { class: 'reply-reserve' }, row(hint('Reserve for reply'), reserved), budget),
    h('div', { class: 'token-files' }, rows),
    h(
      'span',
      { class: 'st-sub' },
      base.toLocaleString('en-US') +
        ' message tokens · ' +
        (options.limit ? options.limit.toLocaleString('en-US') + ' limit' : 'estimated'),
    ),
  );
  function show(change) {
    choice.show(index);
    const limit = options.limit || [4000, 8000, 16000][index],
      tokens = base + [...chosen].reduce((s, i) => s + cost[i], 0);
    const total = tokens + reserve;
    budget.max = Math.max(limit, reserve);
    reserved.textContent = reserve.toLocaleString('en-US') + ' tokens';
    budget.setAttribute('aria-valuetext', reserved.textContent);
    strip.setAttribute('aria-valuemax', limit);
    strip.setAttribute('aria-valuenow', Math.min(total, limit));
    strip.setAttribute(
      'aria-valuetext',
      tokens + ' input and ' + reserve + ' reserved of ' + limit + ' tokens',
    );
    rows.forEach((b, i) => {
      press(b, chosen.has(i));
      b.querySelector('path').setAttribute('d', chosen.has(i) ? icons.check : icons.plus);
    });
    number(value, tokens.toLocaleString('en-US'));
    units.forEach((n, i) => {
      n.toggleAttribute('data-lit', i * limit < tokens * units.length);
      n.toggleAttribute('data-reserve', (units.length - i - 1) * limit < reserve * units.length);
    });
    host.toggleAttribute('data-over', total > limit);
    status.textContent =
      Math.abs(limit - total).toLocaleString('en-US') + (total > limit ? ' over' : ' left');
    if (change)
      emit({
        tokens,
        limit,
        reserveTokens: reserve,
        remaining: limit - total,
        files: [...chosen].map((i) => files[i]),
      });
  }
  show(false);
  return { destroy: dispose };
}
