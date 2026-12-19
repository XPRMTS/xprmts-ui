import { captionField } from '../preview-field.js';
import { h } from '../../pieces/core.js';
import { key, mark, press } from '../specimen.js';
import { studio, photo, stack, select, icons } from '../studio.js';

export const id = 'people-picker',
  name = 'People picker',
  about = 'Pick reviewers';
export const use =
  'Search by name or role and select reviewers. Press a selected person again to remove them. No invitations are sent.';
export const keys = [
  ['Down', 'Focus the first match'],
  ['Space or Enter', 'Toggle a reviewer'],
  ['Escape', 'Clear the search'],
];
export const settings = (t) => [
  select(t, 'team', 'Reviewers', 'pair', ['None', 'Pair', 'All'], 'Choose a starting team.'),
];
export const variants = [
  ['One match', { query: 'press' }],
  ['All reviewers', { team: 'all' }],
  ['No results', { query: 'sales' }],
];
export const connect = `const demo = document.querySelector('#people-picker');
mount(demo, pictures, demo.dataset);
demo.addEventListener('reviewerschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'reviewerschange');
  const people = [
    ['Ari Chen', 'Art director'],
    ['Sol Vega', 'Press operator'],
    ['Jo Reid', 'Photographer'],
    ['Ana Díaz', 'Editor'],
  ];
  const { root, input, api } = captionField('Find a reviewer');
  input.value = options.query ?? '';
  onClose(() => api.destroy());
  const selected = new Set({ none: [], all: [0, 1, 2, 3] }[options.team] ?? [0, 2]);
  const count = h('span', { class: 'st-sub', role: 'status' }),
    empty = h('span', { class: 'st-sub' }, 'No reviewers found');
  const tokens = people.map((_, i) => photo(pictures[i]));
  const rows = people.map(([name, role], i) =>
    key(
      null,
      [photo(pictures[i], '', ''), stack(name, role), mark(icons.plus)],
      () => {
        if (!selected.delete(i)) selected.add(i);
        show(true);
      },
      'st-row',
    ),
  );
  host.replaceChildren(
    h('div', { class: 'xpui-tool-row' }, h('span', { class: 'pick-team' }, tokens), count),
    root,
    h('div', {}, rows, empty),
  );
  function show(change) {
    const q = input.value.trim().toLowerCase();
    rows.forEach((row, i) => {
      row.hidden = !people[i].join(' ').toLowerCase().includes(q);
      press(row, selected.has(i));
      tokens[i].hidden = !selected.has(i);
      row.querySelector('path').setAttribute('d', selected.has(i) ? icons.check : icons.plus);
    });
    empty.hidden = rows.some((row) => !row.hidden);
    count.textContent = selected.size + ' selected';
    if (change) emit({ names: [...selected].map((i) => people[i][0]) });
  }
  input.addEventListener('input', () => show(false));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      rows.find((row) => !row.hidden)?.focus();
    }
    if (e.key === 'Escape' && input.value) {
      e.stopPropagation();
      input.value = '';
      input.dispatchEvent(new Event('input'));
    }
  });
  show(false);
  return { destroy: dispose };
}
