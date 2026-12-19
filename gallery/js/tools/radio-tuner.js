import { h, clamp } from '../../pieces/core.js';
import { studio, select, row, code, head, rail, stepper } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { div, stat, slide } from '../workshop.js';

export const id = 'radio-tuner',
  name = 'Radio tuner',
  about = 'Find a station';
export const use =
  'Drag the scale or seek with the arrows. Listen to three synthesized loops. The sound fades between stations.';
export const keys = [['Keyboard', 'Use the range to fine tune. Activate the arrows to find a station.']];
const modes = ['Drift', 'Pulse', 'Air'];
export const settings = (t) => [select(t, 'mode', 'Station', 'drift', modes, 'Choose the starting station.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#radio-tuner');
mount(demo, [], demo.dataset);
demo.addEventListener('radiotunerchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, number, dispose, onClose } = studio(host, id, 'radiotunerchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const freq = stat(''),
    station = head(''),
    dial = div(
      'st-cut dial',
      div(
        'strip',
        Array.from({ length: 155 }, (_, i) =>
          h('i', { class: i % 5 ? '' : 'tall' }, i % 10 === 0 ? h('b', {}, 85 + i / 5) : ''),
        ),
      ),
      div('needle'),
    );
  const channels = [932, 991, 1046],
    notes = [
      [196, 247, 294, 370],
      [147, 220, 329, 220],
      [262, 330, 392, 494],
    ];
  let hz = channels[index],
    playing = false,
    context,
    timer,
    tick = 0;
  const range = rail('Frequency', hz, 1080, tune, 880);
  function closest() {
    return channels.reduce((a, n, i) => (Math.abs(n - hz) < Math.abs(channels[a] - hz) ? i : a), 0);
  }
  function tune(v) {
    hz = v;
    const current = closest(),
      locked = Math.abs(channels[current] - hz) < 4;
    range.value = v;
    index = current;
    number(freq, (v / 10).toFixed(1));
    station.textContent = locked ? modes[current] : 'Scanning';
    dial.firstChild.style.transform = 'translateX(' + -(v - 850) * 0.75 + 'cqi)';
    dial.classList.toggle('locked', locked);
    emit({ frequency: v / 10, station: locked ? modes[current] : null });
  }
  function beat() {
    if (!playing) return;
    const oscillator = context.createOscillator(),
      gain = context.createGain(),
      t = context.currentTime;
    oscillator.frequency.value = notes[index][tick++ % 4];
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(Math.abs(hz - channels[index]) < 4 ? 0.046 : 0.0001, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start();
    oscillator.stop(t + 0.61);
    timer = setTimeout(beat, [460, 220, 350][index]);
  }
  const listen = primary(onClose, ['Listen', 'Stop', 'Audio unavailable'], () => {
    if (!window.AudioContext) {
      listen.say('Audio unavailable');
      return;
    }
    playing = !playing;
    listen.say(playing ? 'Stop' : 'Listen');
    if (playing) {
      context ??= new AudioContext();
      context.resume();
      beat();
    } else {
      clearTimeout(timer);
      context.suspend();
    }
  });
  onClose(() => {
    clearTimeout(timer);
    context?.close();
  });
  const nav = stepper(station, 'Previous station', 'Next station', (d) =>
    tune(channels[(index + 3 + d) % 3]),
  );
  let anchor;
  dial.addEventListener('pointerdown', () => (anchor = hz));
  slide(
    dial,
    'x',
    (d) => tune(clamp(Math.round(anchor - d * 133), 880, 1080)),
    (cancel) => {
      if (cancel) tune(anchor);
      else if (Math.abs(hz - channels[index]) < 5) tune(channels[index]);
    },
  );
  host.replaceChildren(row(freq, code('FM · DEMO')), dial, range, nav, listen);
  tune(hz);
  return { destroy: dispose };
}
