import { key } from '../specimen.js';
import { studio, select, row, state, code, pile, reveal } from '../studio.js';
import { label, stat, toggles } from '../workshop.js';

export const id = 'ai-tool-servers',
  name = 'AI tool servers',
  about = 'Manage servers';
export const use =
  'Choose servers and run a sample call against each enabled tool. The checks use local data.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['One', 'Two', 'Three'];
export const settings = (t) => [select(t, 'mode', 'Servers', 'one', modes, 'Choose the starting servers.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#ai-tool-servers');
mount(demo, [], demo.dataset);
demo.addEventListener('aitoolserverschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, number, dispose } = studio(host, id, 'aitoolserverschange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const items = ['Catalog', 'Calendar', 'Files'],
    notes = ['catalog.search', 'calendar.free', 'files.read'],
    status = state(''),
    total = stat(''),
    active = items.map((_, i) => i < index + 1);
  const top = row(label('Active servers'), total);
  const probes = options.checks?.map((check) => [check.call, check.result]) ?? [
    ['catalog.search("Ink")', '2 prints found'],
    ['calendar.free("Tue")', '14:00 · 16:30'],
    ['files.read("proof.pdf")', '4 pages · 2 MB'],
  ];
  const output = pile();
  const test = key(
    'Run local checks on enabled servers',
    'Run local checks',
    () => {
      const results = probes.filter((_, i) => active[i]);
      output.replaceChildren(...results.map(([call, result]) => row(code(call), state(result))));
      output.hidden = false;
      reveal(output);
      const failures = items.filter((_, i) => active[i] && options.checks?.[i].failed);
      status.textContent =
        results.length -
        failures.length +
        ' passed' +
        (failures.length ? ' · ' + failures.join(', ') + ' failed' : '');
      emit({ enabled: items.filter((_, i) => active[i]), results, failures });
    },
    'ai-command',
  );
  const rows = toggles(items, notes, active, (i, enabled, flags) => {
    active[i] = enabled;
    draw(flags);
    status.textContent = items[i] + (enabled ? ' enabled' : ' disabled');
    emit({ enabled: items.filter((_, j) => flags[j]) });
  });
  function draw(flags) {
    test.disabled = !flags.some(Boolean);
    output.hidden = true;
    number(total, flags.filter(Boolean).length);
  }
  draw(active);
  status.textContent = items[0] + ' enabled';
  host.replaceChildren(top, rows, row(status, test), output);
  return { destroy: dispose };
}
