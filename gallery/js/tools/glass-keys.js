import { key } from '../specimen.js';
import { studio, select, row, code, state } from '../studio.js';
import { div } from '../workshop.js';

export const id = 'glass-keys',
  name = 'Glass keys',
  about = 'Play glass tones';
export const use = 'Play a five-note glass instrument. Choose the octave in settings.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Middle', 'Low', 'High'];
export const settings = (t) => [select(t, 'mode', 'Octave', 'middle', modes, 'Choose the starting octave.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#glass-keys');
mount(demo, [], demo.dataset);
demo.addEventListener('glasskeyschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, pop, dispose, onClose } = studio(host, id, 'glasskeyschange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  let ctx;
  const keys = ['C', 'D', 'E', 'G', 'A'],
    note = state('Pick a note');
  const board = div(
    'ws-keys',
    keys.map((name, i) =>
      key(
        name,
        name,
        (e) => {
          const hz = [261.63, 293.66, 329.63, 392, 440][i] * [1, 0.5, 2][index];
          note.textContent = name + ' · ' + Math.round(hz) + ' Hz';
          pop(e.currentTarget, 0.92);
          emit({ hz });
          if (!window.AudioContext) return;
          ctx ??= new AudioContext();
          ctx.resume();
          for (const ratio of [1, 2.01]) {
            const osc = ctx.createOscillator(),
              gain = ctx.createGain(),
              now = ctx.currentTime;
            osc.frequency.value = hz * ratio;
            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.exponentialRampToValueAtTime(0.065 / ratio, now + 0.012);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.93);
            osc.connect(gain).connect(ctx.destination);
            osc.start();
            osc.stop(now + 1);
          }
        },
        'glass',
      ),
    ),
  );
  host.replaceChildren(row(code(modes[index]), note), board);
  onClose(() => ctx?.close());
  return { destroy: dispose };
}
