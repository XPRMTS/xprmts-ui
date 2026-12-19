// A short original plucked phrase. The preview and the saved file use the same PCM.
export function phrase() {
  const rate = 24000,
    track = new Float32Array(rate * 8);
  const melody = [50, 57, 65, 69, 64, 60, 57, 53, 48, 55, 62, 67, 65, 60, 57, 52];
  for (let i = 0; i < melody.length; i++) {
    const omega = 2 * Math.PI * 440 * 2 ** ((melody[i] - 69) / 12);
    const start = (i * rate) / 2;
    for (let j = 0; j < Math.min(rate * 1.5, track.length - start); j++) {
      const t = j / rate,
        a = omega * t;
      const env = (1 - Math.exp(-t * 260)) * Math.exp(-t * [4, 9, 5, 13][i % 4]);
      const note = env * (Math.sin(a) + 0.32 * Math.sin(2.006 * a) + 0.15 * Math.sin(3 * a));
      track[start + j] += note * [0.46, 0.13, 0.32, 0.07, 0.27, 0.21, 0.51, 0.1][i % 8];
    }
  }
  return { rate, channels: [track] };
}

export function peaks(channels, count) {
  const data = new Float32Array(count);
  for (const samples of channels) {
    for (let i = 0; i < count; i++) {
      const end = Math.ceil(((i + 1) * samples.length) / count);
      let value = data[i];
      for (let j = Math.floor((i * samples.length) / count); j < end; j++)
        value = Math.max(value, Math.abs(samples[j]));
      data[i] = value;
    }
  }
  const peak = Math.max(0.001, ...data);
  return Array.from(data, (v) => Math.sqrt(v / peak));
}

// Store boundaries as fractions of the track. Move the whole range without resizing it.
export function selection([a, b], edge, value, gap) {
  const limit = (x, min, max) => Math.max(min, Math.min(x, max));
  if (edge === 'start') return [limit(value, 0, b - gap), b];
  if (edge === 'end') return [a, limit(value, a + gap, 1)];
  const left = limit(value, 0, 1 - (b - a));
  return [left, left + (b - a)];
}

export function cut({ rate, channels }, [a, b]) {
  const size = channels[0].length;
  const first = Math.round(a * size),
    last = Math.round(b * size);
  return { rate, channels: channels.map((samples) => samples.subarray(first, last)) };
}

export function wave({ rate, channels }) {
  const frames = channels[0].length,
    stride = channels.length * 2;
  const data = new DataView(new ArrayBuffer(44 + frames * stride));
  function ascii(i, s) {
    for (const c of s) data.setUint8(i++, c.charCodeAt(0));
  }
  const word = (i, n) => data.setUint16(i, n, true);
  const size = (i, n) => data.setUint32(i, n, true);
  ascii(0, 'RIFF');
  size(4, 36 + frames * stride);
  ascii(8, 'WAVEfmt ');
  size(16, 16);
  word(20, 1);
  word(22, channels.length);
  size(24, rate);
  size(28, rate * stride);
  word(32, stride);
  word(34, 16);
  ascii(36, 'data');
  size(40, frames * stride);
  let at = 44;
  for (let i = 0; i < frames; i++)
    for (const track of channels) {
      const v = Math.min(1, Math.max(-1, track[i]));
      data.setInt16(at, Math.round(v * (v < 0 ? 32768 : 32767)), true);
      at += 2;
    }
  return data.buffer;
}
