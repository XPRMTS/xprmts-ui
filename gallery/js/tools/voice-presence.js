import { key } from '../specimen.js';
import { studio, select, motion, row, state } from '../studio.js';
import { tabbed, dot, bars } from '../workshop.js';

export const id = 'voice-presence',
  name = 'Voice presence',
  about = 'See a voice';
export const use =
  'Start a simulated spoken reply. Interrupt it to return to listening, or mute it. No microphone or audio is used.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Listen', 'Speak', 'Mute'];
export const settings = (t) => [select(t, 'mode', 'State', 'listen', modes, 'Choose the starting state.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#voice-presence');
mount(demo, [], demo.dataset);
demo.addEventListener('voicepresencechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'voicepresencechange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const graph = bars(Array.from({ length: 29 }, () => 1)),
    note = state('');
  let phase = 0,
    mode = index;
  function update(dt) {
    if (mode === 2 && dt) return;
    phase += dt * 4;
    graph.set(
      Array.from({ length: 29 }, (_, j) =>
        mode === 2 ? 1 : 1 + Math.abs(Math.sin(phase + j) * Math.sin(j * 0.32 + phase * 0.5)) * 24,
      ),
      -1,
    );
  }
  let turn = 0;
  const interrupt = key(
    null,
    'Interrupt',
    () => {
      const listen = tabs.querySelector('button');
      listen.click();
      listen.focus({ preventScroll: true });
    },
    'st-on',
  );
  const transcript = state('');
  function show(i, send) {
    const interrupted = mode === 1 && i !== 1;
    if (i === 1 && (!send || mode !== 1)) turn++;
    interrupt.hidden = i !== 1;
    transcript.textContent = interrupted
      ? 'Reply ' + turn + ' interrupted · Playback stopped'
      : ['Waiting for speech', 'Playing reply ' + turn, 'Audio paused'][i];
    const current = modes[i];
    mode = i;
    note.textContent = ['Listening', 'Speaking', 'Muted'][i];
    graph.dataset.state = i;
    update(0);
    if (send) emit({ selection: current, index: i, turn, interrupted });
  }
  const tabs = tabbed('State', modes, index, (i) => show(i, true));
  host.replaceChildren(row(dot(), note), graph, tabs, row(transcript, interrupt));
  show(index, false);
  motion(host, onClose, update);
  return { destroy: dispose };
}
