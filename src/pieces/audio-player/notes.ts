/**
 * Our own sample sound, worked out here note by note: a struck bar of wood over two long low tones, 20 seconds. Nothing in it
 * is taken from anywhere. It never ships to a visitor:
 *
 *   node src/pieces/audio-player/notes.ts notes.wav
 *   ffmpeg -i notes.wav -ar 22050 -ac 1 -b:a 24k notes.mp3
 */
import { writeFileSync } from "node:fs";

const RATE = 44100;
const SECONDS = 20;
const length = RATE * SECONDS;
const sound = new Float64Array(length);
const hertz = (key: number): number => 440 * 2 ** ((key - 69) / 12);
const wave = (hz: number, t: number, turned = 0): number => Math.sin(2 * Math.PI * hz * t + turned);

/** The tone, a quiet octave and a short bright knock, each dying at its own speed. */
function strike(at: number, key: number, loud: number, rings: number): void {
  const [hz, from] = [hertz(key), Math.round(at * RATE)];
  for (let i = 0; from + i < length; i++) {
    const t = i / RATE;
    const tone = wave(hz, t) * Math.exp(-t / rings) + 0.28 * wave(hz * 2, t, 0.4) * Math.exp((-t / rings) * 2) + 0.16 * wave(hz * 3.98, t) * Math.exp(-t / 0.07);
    sound[from + i]! += loud * Math.min(1, t / 0.006) * tone;
  }
}
/** A long low tone that swells and goes. */
function swell(at: number, key: number, loud: number, long: number): void {
  const [hz, from, count] = [hertz(key), Math.round(at * RATE), Math.round(long * RATE)];
  for (let i = 0; i < count && from + i < length; i++) {
    const t = i / RATE;
    const tone = wave(hz, t) + 0.3 * wave(hz * 2, t) + 0.12 * wave(hz * 3, t);
    sound[from + i]! += loud * Math.sin(Math.PI * (i / count) ** 0.7) ** 1.5 * tone;
  }
}
/** Beats of half a second, the key, how loud. */
const phrase = (rings: number, notes: readonly (readonly [beat: number, key: number, loud: number])[]): void =>
  notes.forEach(([beat, key, loud]) => strike(0.25 + beat / 2, key, loud, rings));

phrase(0.55, [[0, 62, 0.5], [1, 69, 0.42], [2, 66, 0.46], [3, 74, 0.6], [5, 71, 0.4], [6, 69, 0.36]]);
swell(4.4, 43, 0.42, 4.6);
phrase(0.6, [[8, 67, 0.5], [9, 71, 0.44], [10, 74, 0.56], [11.5, 76, 0.62], [13, 74, 0.5], [14, 71, 0.4], [15, 69, 0.34]]);
swell(9.1, 38, 0.5, 5.2);
phrase(0.7, [[18, 62, 0.72], [18, 69, 0.5], [19, 74, 0.6], [20, 78, 0.66], [21, 76, 0.5], [22, 74, 0.62], [22, 66, 0.4], [23.5, 71, 0.5], [25, 69, 0.6], [25, 57, 0.4], [26, 74, 0.44]]);
phrase(1, [[29, 66, 0.4], [30.5, 64, 0.34], [32, 62, 0.66], [32, 50, 0.5], [32.05, 69, 0.36]]);

const file = process.argv[2];
if (!file) throw new Error("Where to? node src/pieces/audio-player/notes.ts notes.wav");
const peak = sound.reduce((most, one) => Math.max(most, Math.abs(one)), 0);
const out = Buffer.alloc(44 + length * 2);
out.write("RIFF", 0);
out.writeUInt32LE(36 + length * 2, 4);
out.write("WAVEfmt ", 8);
[16, 1 | (1 << 16), RATE, RATE * 2, 2 | (16 << 16)].forEach((word, i) => out.writeUInt32LE(word, 16 + i * 4));
out.write("data", 36);
out.writeUInt32LE(length * 2, 40);
// half of what a file can hold: it is never loud
sound.forEach((one, i) => out.writeInt16LE(Math.round((one / peak) * 0.5 * Math.min(1, (length - i) / (RATE * 0.8)) * 32767), 44 + i * 2));
writeFileSync(file, out);
