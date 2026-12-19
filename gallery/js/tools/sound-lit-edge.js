import { still, clamp } from '../../pieces/core.js';
import { studio, select, motion, code } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { div, label, bars } from '../workshop.js';

export const id = 'sound-lit-edge',
  name = 'Sound-lit edge',
  about = 'Follow a voice';
export const use =
  'Use the edge to show listening and speaking levels. Play tests the meter with a synthesized pulse. No microphone is required.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Slow', 'Double', 'Triplet'];
export const settings = (t) => [select(t, 'mode', 'Tempo', 'slow', modes, 'Choose the starting tempo.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#sound-lit-edge');
// Send normalized levels from the voice stream.
demo.dispatchEvent(new CustomEvent('agentvoice', {
  detail: { state:'Speaking', level:0.8 }
}));
demo.addEventListener('soundlitedgechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'soundlitedgechange');
  const index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const idle = 'Idle · ' + modes[index];
  const pad = div('pad', label('Voice level'), code(idle)),
    graph = bars(Array(21).fill(0));
  let active = false,
    ctx,
    t = 0;
  const action = primary(onClose, ['Play', 'Stop'], () => {
    active = !active;
    pad.lastChild.textContent = active ? 'Sample · ' + modes[index] : idle;
    action.say(active ? 'Stop' : 'Play');
    if (active && window.AudioContext) {
      ctx ??= new AudioContext();
      ctx.resume();
    }
    if (active) beat();
    play(active);
    if (!active) {
      pad.style.removeProperty('--glow');
      graph.set(Array(21).fill(0));
    }
    emit({ playing: active });
  });
  function beat() {
    if (!ctx) return;
    const osc = ctx.createOscillator(),
      gain = ctx.createGain(),
      start = ctx.currentTime;
    osc.frequency.value = 220;
    gain.gain.setValueAtTime(0.035, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.28);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(start + 0.3);
  }
  host.replaceChildren(pad, graph, action);
  const play = motion(pad, onClose, (dt) => {
    if (!active) return;
    t += dt * (index + 1);
    if (t >= 1) {
      t %= 1;
      beat();
    }
    pad.style.setProperty('--glow', Math.round(80 * (1 - t)) + '%');
    graph.set(Array.from({ length: 21 }, (_, j) => Math.max(1, 18 - Math.abs(j - t * 21) * 4)));
  });
  play(false);
  const history = Array(21).fill(0);
  function level({ detail }) {
    if (!action.hidden) {
      active = false;
      play(false);
      action.hidden = true;
    }
    const value = clamp(Number(detail.level) || 0, 0, 1);
    const state = detail.state || 'Listening';
    if (pad.lastChild.textContent !== state) pad.lastChild.textContent = state;
    const shown = still.matches ? (state === 'Idle' ? 0 : 0.5) : value;
    pad.style.setProperty('--glow', Math.round(80 * shown) + '%');
    history.shift();
    history.push(shown);
    graph.set(still.matches ? history.map(() => shown) : history);
  }
  host.addEventListener('agentvoice', level);
  onClose(() => {
    host.removeEventListener('agentvoice', level);
    ctx?.close();
  });
  return { destroy: dispose };
}
