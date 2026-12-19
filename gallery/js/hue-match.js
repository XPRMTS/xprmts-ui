// One small sample per image. Ignore transparent pixels and near-neutral tones.
export function hues(rgba) {
  const counts = new Uint32Array(360);
  const values = new Int16Array(rgba.length / 4).fill(-1);
  for (let i = 0; i < rgba.length; i += 4) {
    const r = rgba[i],
      g = rgba[i + 1],
      b = rgba[i + 2];
    const hi = Math.max(r, g, b),
      chroma = hi - Math.min(r, g, b);
    if (chroma < 25 || rgba[i + 3] < 128) continue;
    const h = hi === r ? (g - b) / chroma : hi === g ? 2 + (b - r) / chroma : 4 + (r - g) / chroma;
    const hue = (Math.round(h * 60) + 360) % 360;
    counts[hue]++;
    values[i / 4] = hue;
  }
  return { counts, values };
}

export function band(counts, radius) {
  const bins = new Uint32Array(360);
  let sum = 0;
  for (let i = -radius; i <= radius; i++) sum += counts[(i + 360) % 360];
  for (let i = 0; i < 360; i++) {
    bins[i] = sum;
    sum += counts[(i + radius + 1) % 360] - counts[(i - radius + 360) % 360];
  }
  return bins;
}

export function isolate({ values }, original, output, hue, radius) {
  for (let i = 0; i < values.length; i++) {
    const d = Math.abs(values[i] - hue),
      p = i * 4;
    const grey = (original[p] * 0.21 + original[p + 1] * 0.72 + original[p + 2] * 0.07) * 0.48;
    const strength =
      values[i] === -1 ? 0 : Math.min(1, Math.max(0, 0.5 + (radius - Math.min(d, 360 - d)) / 8));
    for (let j = p; j < p + 3; j++) output[j] = grey + (original[j] - grey) * strength;
    output[p + 3] = original[p + 3];
  }
}
