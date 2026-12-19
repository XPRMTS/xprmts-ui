// Sweep a round tube along a parametric curve. Test only the screen dots
// under each projected cross section, retaining the surface closest to us.
const { sin, cos, PI, sqrt, max, min, ceil, floor } = Math;
export function wire(kind) {
  const samples = [];
  for (let i = 0; i < 480; i++) {
    const t = (i / 480) * 2 * PI;
    if (kind === 'loop') samples.push([0.32 * sin(t), 0.18 * sin(2 * t), 0.16 * cos(t), 0.117]);
    else if (kind === 'coil')
      samples.push([
        0.305 * cos(t),
        0.305 * sin(t),
        0.085 * sin(8 * t),
        0.079 + 0.045 * (1 + cos(8 * t)) * 0.5,
      ]);
    else
      samples.push([
        0.112 * (sin(t) + 2 * sin(2 * t)),
        0.112 * (cos(t) - 2 * cos(2 * t)),
        -0.112 * sin(3 * t),
        0.101,
      ]);
  }
  return samples;
}
export function screenDots(samples, columns, yaw = 0, pitch = 0) {
  const z = new Float32Array(columns * columns).fill(-1);
  const light = new Float32Array(z.length);
  const a = cos(yaw),
    b = sin(yaw),
    c = cos(pitch),
    d = sin(pitch);
  for (const [x, y, depth, r] of samples) {
    const side = depth * a - x * b;
    const u = (x * a + depth * b + 0.5) * columns - 0.5;
    const v = (y * c - side * d + 0.5) * columns - 0.5;
    const w = side * c + y * d;
    const radius = r * columns;
    for (let j = max(0, ceil(v - radius)); j <= min(columns - 1, v + radius); j++) {
      const dy = (j - v) / radius;
      for (let i = max(0, ceil(u - radius)); i <= min(columns - 1, u + radius); i++) {
        const dx = (i - u) / radius;
        const q = 1 - dx * dx - dy * dy;
        if (q <= 0) continue;
        const dz = sqrt(q),
          at = w + r * dz,
          index = j * columns + i;
        if (at <= z[index]) continue;
        z[index] = at;
        const lit = max(0, 0.68 * dz - 0.56 * dy - 0.47 * dx);
        light[index] = 0.09 + 0.5 * lit + 0.28 * lit ** 4 + 0.23 * (w + 0.32);
      }
    }
  }
  const points = [];
  for (let i = 0; i < light.length; i++) {
    if (z[i] === -1) continue;
    const r = min(0.54, max(0.09, light[i] * 0.58));
    points.push([(i % columns) + 0.5, floor(i / columns) + 0.5, +r.toFixed(3)]);
  }
  return points;
}
export function vector(points, size, paper, ink) {
  const body = points.map(([x, y, r]) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '"/>').join('');
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1200" viewBox="0 0 ' +
    size +
    ' ' +
    size +
    '">' +
    '<rect width="100%" height="100%" fill="' +
    paper +
    '"/><g fill="' +
    ink +
    '">' +
    body +
    '</g></svg>'
  );
}
