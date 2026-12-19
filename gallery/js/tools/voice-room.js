import { key } from '../specimen.js';
import { studio, select, hint, code, stack, panel, row } from '../studio.js';
import { inspector, heading, bars, tile } from '../workshop.js';

export const id = 'voice-room',
  name = 'Voice room',
  about = 'Follow speakers';
export const use =
  'Choose who speaks in a simulated room. The waveform and sample caption follow the speaker.';
export const keys = [
  ['Arrow keys', 'Change the selection.'],
  ['Space or Enter', 'Choose the focused item.'],
];
const modes = ['Nico', 'Aya', 'Ren'];
export const settings = (t) => [select(t, 'mode', 'Speaker', 'nico', modes, 'Choose the starting speaker.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#voice-room');
mount(demo, [], demo.dataset);
demo.addEventListener('voiceroomchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'voiceroomchange');
  const index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const records = [
    ['Host', 'Nico is speaking', 'Welcome to the studio.'],
    ['Artist', 'Aya is speaking', 'The blue test is ready.'],
    ['Printer', 'Ren is speaking', 'Let’s see it on cotton.'],
  ];
  let current = index,
    waiting = false;
  const ask = key(null, 'Request turn', () => {
    waiting = !waiting;
    refresh(true);
  });
  const pass = key(null, 'Pass mic', () => handOff((current + 1) % modes.length));
  function refresh(send) {
    ask.textContent = waiting ? 'Cancel request' : 'Request turn';
    pass.textContent = waiting ? 'Pass to ' + modes[(current + 1) % 3] : 'Pass mic';
    if (send)
      emit({
        index: current,
        selection: modes[current],
        requested: waiting ? modes[(current + 1) % 3] : null,
      });
  }
  const {
    group,
    result,
    select: handOff,
  } = inspector(
    'Listening room',
    modes,
    index,
    (i) => [tile(modes[i][0], true), stack(modes[i], records[i][0])],
    (i) => {
      const [, detail, extra] = records[i];
      return panel(
        code(detail),
        bars(
          Array.from(
            { length: 22 },
            (_, j) => Math.abs(Math.sin(j * 0.73 + i) * Math.cos(j * 0.23 + i)) * 38 + 2,
          ),
        ),
        hint(extra),
      );
    },
    ({ index }) => {
      current = index;
      waiting = false;
      refresh(true);
    },
    'people',
  );
  host.replaceChildren(heading('Listening room', '03'), result, group, row(ask, pass));
  return { destroy: dispose };
}
