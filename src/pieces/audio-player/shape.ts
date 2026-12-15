/** What a sound looks like: for each short stretch how far it swings up and how far down, each from 0 to 99 of its loudest moment. */
export type Shape = readonly number[];

/** Forty stretches a second draw every note of a short sound. A long one has 1200: that is enough for the widest player, opened. */
export const stretches = (seconds: number): number => Math.max(200, Math.min(1200, Math.round(seconds * 40)));

/** Measures the samples themselves, all channels together: up, down, up, down, from the beginning to the end. */
export function shapeOf(channels: readonly Float32Array[], count: number): number[] {
  const length = channels[0]?.length ?? 0;
  const swings = new Float64Array(count * 2);
  for (const samples of channels) {
    for (let i = 0; i < count; i++) {
      let up = 0;
      let down = 0;
      for (let at = Math.floor((i * length) / count), end = Math.floor(((i + 1) * length) / count); at < end; at++) {
        const swing = samples[at]!;
        if (swing > up) up = swing;
        else if (-swing > down) down = -swing;
      }
      swings[i * 2] = Math.max(swings[i * 2]!, up);
      swings[i * 2 + 1] = Math.max(swings[i * 2 + 1]!, down);
    }
  }
  const loudest = swings.reduce((most, swing) => Math.max(most, swing), 0);
  return Array.from(swings, (swing) => (loudest ? Math.round((swing / loudest) * 99) : 0));
}

/** The list as it stands in the markup. Anything that is no such list is none, so that no wrong shape is ever drawn. */
export function readShape(text: string | null): Shape {
  const list = (text ?? "").trim().split(/[\s,]+/).map(Number);
  return list.length > 1 && list.length % 2 === 0 && list.every((swing) => swing >= 0 && swing <= 99) ? list : [];
}
