// Each stroke starts and ends at zero. Time in ms, pitch in Hz.
// Noise uses a seeded low-pass filter so exports and previews share a waveform.
export const scores = {
  click: [
    [0, 28, 1800, 680, 0.85, 0.4, 1],
    [5, 38, 570, 260, 0.48, 0.3, 1],
  ],
  notification: [
    [0, 460, 1175, 1175, 1, 0.02, 3],
    [0, 175, 2953, 2953, 0.35, 0, 2],
    [2, 290, 1756, 1756, 0.3, 0, 2],
  ],
  success: [
    [0, 138, 784, 784, 0.8, 0, 4],
    [78, 228, 1175, 1175, 1, 0, 5],
  ],
  reward: [
    [0, 128, 988, 988, 0.6, 0, 3],
    [60, 158, 1319, 1319, 0.7, 0, 3],
    [120, 177, 1568, 1568, 0.8, 0, 3],
    [180, 302, 1976, 1976, 1, 0.04, 3],
  ],
  lift: [[0, 112, 330, 940, 0.9, 0.08, 18]],
  drop: [
    [0, 88, 490, 130, 0.8, 0.12, 3],
    [14, 86, 184, 108, 0.5, 0.4, 1],
  ],
  error: [
    [0, 143, 415, 311, 1, 0.09, 4],
    [96, 174, 277, 196, 0.9, 0.1, 4],
  ],
  on: [
    [0, 37, 643, 920, 1, 0.4, 1],
    [20, 52, 1480, 1568, 0.7, 0.08, 1],
  ],
  off: [
    [0, 47, 954, 701, 0.7, 0.34, 1],
    [24, 67, 590, 462, 0.8, 0.14, 1],
  ],
  page: [
    [0, 200, 240, 1400, 1, 1, 91],
    [66, 152, 1290, 250, 0.66, 1, 60],
  ],
  send: [
    [0, 186, 390, 1900, 0.75, 0.14, 52],
    [101, 95, 1340, 1650, 0.22, 0.1, 9],
  ],
  small: [[0, 84, 784, 784, 1, 0.07, 2]],
  medium: [[0, 84, 988, 988, 1, 0.07, 2]],
  large: [[0, 84, 1175, 1175, 1, 0.07, 2]],
  typing: [
    [0, 24, 1350, 935, 0.4, 0.76, 1],
    [1, 37, 360, 285, 0.9, 0.13, 2],
    [14, 24, 870, 576, 0.34, 0.7, 1],
  ],
  warning: [
    [0, 154, 587, 587, 1, 0.04, 4],
    [152, 160, 587, 587, 0.95, 0.04, 4],
  ],
  delete: [
    [0, 176, 980, 150, 0.6, 0.62, 16],
    [58, 132, 480, 97, 1, 0.04, 8],
  ],
  paper: [
    [0, 114, 1950, 590, 0.7, 1, 21],
    [39, 143, 730, 2700, 0.63, 1, 73],
    [143, 94, 1870, 430, 0.75, 1, 32],
    [201, 69, 319, 90, 0.26, 0.23, 2],
  ],
  hold: [
    [0, 720, 225, 830, 0.68, 0.03, 669],
    [720, 185, 988, 988, 0.88, 0, 2],
    [720, 245, 1480, 1480, 0.4, 0, 3],
  ],
  camera: [
    [0, 44, 1140, 320, 0.65, 0.8, 1],
    [9, 32, 390, 140, 0.8, 0.25, 1],
    [75, 56, 1750, 610, 0.85, 0.9, 1],
    [82, 68, 450, 280, 0.42, 0.5, 2],
  ],
};

export function duration(name) {
  if (!Object.hasOwn(scores, name)) throw new RangeError('Unknown cue');
  return Math.max(...scores[name].map(([start, ms]) => start + ms));
}

export function samples(name, rate) {
  if (!Number.isInteger(rate) || rate < 8000 || rate > 384000) throw new RangeError('Invalid sample rate');
  const output = new Float32Array(Math.round((rate * duration(name)) / 1000));
  let seed = 3127;
  for (const [start, ms, from, to, volume, noise, attack] of scores[name]) {
    const offset = Math.round((rate * start) / 1000);
    const count = Math.round((rate * (start + ms)) / 1000) - offset;
    let phase = 0,
      air = 0;
    for (let i = 0; i < count; i++) {
      const pos = i / (count - 1);
      const hz = from + (to - from) * pos;
      phase += (Math.PI * 2 * hz) / rate;
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      air += (seed / 2147483648 - 1 - air) * (1 - Math.exp((-2 * Math.PI * hz) / rate));
      const level =
        Math.min(1, (pos * ms) / attack) *
        Math.exp(-5 * Math.max(0, pos - attack / ms)) *
        Math.min(1, ((1 - pos) * ms) / 5);
      output[offset + i] += volume * level * ((1 - noise) * Math.sin(phase) + noise * air * 2);
    }
  }
  let peak = 0;
  for (const value of output) peak = Math.max(peak, Math.abs(value));
  const gain = 10 ** (-36 / 20) / peak;
  for (let i = 0; i < output.length; i++) output[i] *= gain;
  return output;
}

export function createPlayer(enabled, render = samples) {
  let ctx;
  const ringing = new Set();
  const cache = new Map();
  function fade(voice) {
    if (voice.stopping) return;
    voice.stopping = true;
    const now = ctx.currentTime;
    voice.gain.gain.setValueAtTime(1, now);
    voice.gain.gain.linearRampToValueAtTime(0, now + 0.004);
    voice.source.stop(now + 0.004);
  }
  function stop() {
    for (const voice of ringing) fade(voice);
  }
  function play(name, event) {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio || !enabled() || document.hidden) return false;
    // Touch activation can arrive on release. Allow the original press or keyboard
    // edit during dispatch, including a long press after the tab has been idle.
    const direct =
      event?.isTrusted && event.currentTarget && (event.type === 'pointerdown' || event.type === 'input');
    if (!direct && navigator.userActivation?.isActive === false) return false;
    try {
      ctx ??= new Audio({ latencyHint: 'interactive' });
      if (!cache.has(name)) {
        const data = render(name, ctx.sampleRate);
        const buffer = ctx.createBuffer(1, data.length, ctx.sampleRate);
        buffer.getChannelData(0).set(data);
        cache.set(name, buffer);
      }
      const source = ctx.createBufferSource(),
        gain = ctx.createGain();
      source.buffer = cache.get(name);
      source.connect(gain);
      gain.connect(ctx.destination);
      let start = ctx.currentTime;
      for (const previous of ringing) {
        // A tap can lift and release in the same audio frame. Leave room for both.
        if (name === 'drop' && previous.name === 'lift' && !previous.stopping)
          start = Math.max(start, previous.start + 0.08);
        else fade(previous);
      }
      const voice = { source, gain, name, start };
      source.onended = () => {
        source.disconnect();
        gain.disconnect();
        ringing.delete(voice);
        if (!ringing.size) ctx.suspend().catch(() => {});
      };
      ctx.resume().catch(() => {
        if (ringing.has(voice)) fade(voice);
      });
      source.start(start);
      ringing.add(voice);
      return true;
    } catch {
      return false;
    }
  }
  return { play, stop };
}
