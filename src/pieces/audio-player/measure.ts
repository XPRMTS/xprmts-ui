/**
 * Measures a sound file into the list that goes into the markup, and never ships to a visitor:
 *
 *   node src/pieces/audio-player/measure.ts song.mp3
 *
 * It prints data-xpui-seconds and data-xpui-shape, ready to paste. It needs ffmpeg, which reads every kind of sound file.
 */
import { spawnSync } from "node:child_process";
import { shapeOf, stretches } from "./shape.ts";

const RATE = 22050;

/** The whole sound as one browser would play it: what an encoder adds at both ends is already gone. */
export function measure(file: string, count?: number): { readonly seconds: number; readonly shape: number[] } {
  const { stdout, stderr, status, error } = spawnSync("ffmpeg", ["-v", "error", "-i", file, "-map", "0:a:0", "-ac", "2", "-ar", `${RATE}`, "-f", "f32le", "-"],
    { maxBuffer: 2 ** 31 });
  if (error) throw new Error(`ffmpeg did not start: ${error.message}`);
  if (status !== 0 || stdout.length < 8) throw new Error(`ffmpeg can't read ${file}: ${stderr.toString().trim()}`);
  const length = Math.floor(stdout.length / 8);
  const both = new Float32Array(stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + length * 8));
  const channels = [new Float32Array(length), new Float32Array(length)];
  for (let i = 0; i < both.length; i++) channels[i % 2]![i >> 1] = both[i]!;
  const seconds = length / RATE;
  return { seconds: Math.round(seconds * 1000) / 1000, shape: shapeOf(channels, count ?? stretches(seconds)) };
}

if (import.meta.main) {
  const file = process.argv[2];
  if (!file) throw new Error("Which file? node src/pieces/audio-player/measure.ts song.mp3");
  const { seconds, shape } = measure(file);
  console.log(`data-xpui-seconds="${seconds}" data-xpui-shape="${shape.join(" ")}"`);
}
