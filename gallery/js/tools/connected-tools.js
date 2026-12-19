import { studio, select, row, state } from '../studio.js';
import { label, stat, toggles } from '../workshop.js';

export const id = 'connected-tools',
  name = 'Connected tools',
  about = 'Manage tools';
export const use = 'Link or disconnect sample services. This example uses no external accounts.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['One', 'Two', 'Three'];
export const settings = (t) => [select(t, 'mode', 'Linked', 'one', modes, 'Choose the starting linked.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#connected-tools');
mount(demo, [], demo.dataset);
demo.addEventListener('connectedtoolschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, number, dispose } = studio(host, id, 'connectedtoolschange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const items = ['Calendar', 'File store', 'Mail'],
    notes = ['Read events', 'Import proofs', 'Draft replies'],
    status = state(''),
    total = stat(''),
    active = items.map((_, i) => i < index + 1);
  const top = row(label('Connected'), total),
    footer = status;
  const rows = toggles(items, notes, active, (i, enabled, flags) => {
    draw(flags);
    status.textContent = items[i] + (enabled ? ' linked' : ' disconnected');
    emit({ enabled: items.filter((_, j) => flags[j]) });
  });
  function draw(flags) {
    number(total, flags.filter(Boolean).length);
  }
  draw(active);
  status.textContent = items[0] + ' linked';
  host.replaceChildren(top, rows, footer);
  return { destroy: dispose };
}
