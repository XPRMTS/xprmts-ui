import { accepts, flows_between_groups as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { h } from '../../pieces/core.js';
import { key, press } from '../specimen.js';
import { studio, select, row, state, code } from '../studio.js';
import { label } from '../workshop.js';

export const id = 'flows-between-groups',
  name = 'Flows between groups',
  about = 'Compare transfers';
export const use =
  'Read the return matrix by first visit and return group. Compare visit counts or the share within each row.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['A to B', 'B to A', 'B to B'];
export const settings = (t) => [
  select(t, 'mode', 'Transfer', 'a to b', modes, 'Choose the starting transfer.'),
];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#flows-between-groups');
mount(demo, [], demo.dataset);
demo.addEventListener('flowsbetweengroupschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Give counts for A to B, B to A and B to B. A to A is fixed at zero.',
    );

  const { emit, number, dispose } = studio(host, id, 'flowsbetweengroupschange');
  let index = Math.max(
      0,
      modes.findIndex((m) => m.toLowerCase() === options.mode),
    ),
    share = false;
  const values = input?.transfers ?? [119, 75, 38],
    totals = [values[0], values[1] + values[2], values[1] + values[2]];
  const note = state('');
  const units = key(
    null,
    'Counts',
    () => {
      share = !share;
      paint(index);
      emit({ selection: modes[index], index, share });
    },
    'ai-command',
  );
  units.setAttribute('aria-description', 'Switch between visit counts and row percentages');
  const cells = modes.map((name, i) => {
    const b = key(
      null,
      [label(''), code(name.replace(' to ', ' → '))],
      () => {
        index = i;
        paint(i);
        emit({ selection: name, index: i, share, count: values[i] });
      },
      'transfer-cell',
    );
    b.onpointerenter = (e) => {
      if (e.pointerType === 'mouse') paint(i);
    };
    b.onfocus = () => paint(i);
    b.onblur = () => paint(index);
    return b;
  });
  const grid = h(
    'div',
    { class: 'transfer-matrix' },
    code('From'),
    code('To A'),
    code('To B'),
    code('A'),
    h('span', {}, '0'),
    cells[0],
    code('B'),
    cells[1],
    cells[2],
  );
  grid.onpointerleave = grid.onpointercancel = () => paint(index);
  function paint(i) {
    units.textContent = share ? 'Row %' : 'Counts';
    press(units, share);
    note.textContent = modes[i] + ' · Return visits · ' + values[i] + ' of ' + totals[i];
    cells.forEach((b, j) => {
      number(
        b.firstChild,
        share && !totals[j] ? 'N/A' : share ? Math.round((values[j] / totals[j]) * 100) + '%' : values[j],
      );
      press(b, j === index);
      b.style.setProperty('--strength', (values[j] / (totals[j] || 1)) * 60 + 10 + '%');
      b.toggleAttribute('data-preview', i === j);
    });
  }
  host.replaceChildren(row(label('Return visits'), units), grid, note);
  paint(index);
  return { destroy: dispose };
}
