import { accepts, data_flow_drawing as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { studio, select, row, state, drawing } from '../studio.js';
import { stat, heading, paths, tabbed } from '../workshop.js';

export const id = 'data-flow-drawing',
  name = 'Data flow drawing',
  about = 'Follow data';
export const use =
  'Move through the import. Six duplicates drop out before the catalog is saved. Hover a stage to preview it. Tap to select it.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Read', 'Clean', 'Write'];
export const settings = (t) => [select(t, 'mode', 'Stage', 'read', modes, 'Choose the starting stage.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#data-flow-drawing');
mount(demo, [], demo.dataset);
demo.addEventListener('dataflowdrawingchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Supply the CSV label and decreasing or equal counts for rows read, unique rows and saved rows.',
    );

  const { emit, number, dispose } = studio(host, id, 'dataflowdrawingchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const field = drawing(
      'Import pipeline',
      '<path d="M35 85H265" stroke="currentColor" stroke-dasharray="4 5"/>' +
        [35, 150, 265]
          .map(
            (x) =>
              '<circle class="hub" cx="' +
              x +
              '" cy="85" r="26" fill="var(--wash)" stroke="currentColor"/><circle class="core" cx="' +
              x +
              '" cy="85" r="12" fill="currentColor"/>',
          )
          .join('') +
        '<circle class="packet" cx="35" cy="85" r="5" fill="var(--text)"/>',
      160,
    ),
    msg = state(''),
    qty = stat('');
  function show(i, send) {
    const current = modes[i];
    field.querySelectorAll('.core').forEach((v, j) => (v.style.opacity = i === j ? 1 : 0.12));
    field.querySelector('.packet').style.transform = 'translateX(' + i * 115 + 'px)';
    number(qty, input?.counts[i] ?? [212, 206, 206][i]);
    msg.textContent = ['Rows read', 'Unique rows', 'Records saved'][i];
    if (send) emit({ selection: current, index: i, count: input?.counts[i] ?? [212, 206, 206][i] });
  }
  const tabs = tabbed('Stage', modes, index, (i) => show(i, true));
  paths(field, '.hub', tabs, index, show);
  host.replaceChildren(heading(input?.file ?? 'Catalog', 'CSV'), field, row(qty, msg), tabs);
  show(index, false);
  return { destroy: dispose };
}
