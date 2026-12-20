import { accepts, map as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { studio, select, row, state, reveal, drawing } from '../studio.js';
import { label, heading, mapPins } from '../workshop.js';

export const id = 'map',
  name = 'Map',
  about = 'Find a studio';
export const use = 'Select a marker on the sample street map to see its address.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const defaultModes = ['Press', 'Gallery', 'Dock'];
export const settings = (t) => [
  select(t, 'mode', 'Place', 'press', defaultModes, 'Choose the starting place.'),
];
export const variants = defaultModes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#map');
mount(demo, [], demo.dataset);
demo.addEventListener('mapchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Give three places, addresses and separated pin positions in percentages from 15 to 85 on the illustration.',
    );
  const modes = input ? input.labels : defaultModes;
  const { emit, dispose } = studio(host, id, 'mapchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const map = drawing(
    input?.title ?? 'River district',
    '<g fill="none" stroke="var(--text)" opacity=".15" stroke-width="7"><path d="M0 50L300 20M45 0L84 180M0 90L300 60M0 130L300 100M124 0L153 180M250 0L268 180M204 0L221 180M88 0L118 180"/></g><path fill="none" stroke="currentColor" opacity=".42" stroke-width="28" d="M-18 0C55 132 111 18 168 108S264 120 320 140"/>',
  );
  const note = state(''),
    name = label('');
  const pins = mapPins(
    map,
    input
      ? modes.map((name, i) => [name, ...input.positions[i]])
      : [
          ['Press', 26, 65],
          ['Gallery', 55, 30],
          ['Dock', 82, 62],
        ],
    index,
    (i) => show(i, true),
    (i) => show(i, false),
  );
  function show(i, send) {
    name.textContent = modes[i];
    note.textContent = input?.addresses[i] ?? ['17 Reed St', '62 Canal St', 'Pier 4'][i];
    if (send) {
      reveal(name);
      emit({ place: modes[i] });
    }
  }
  host.replaceChildren(heading(input?.title ?? 'River district', '03'), pins, row(name, note));
  show(index, false);
  return { destroy: dispose };
}
