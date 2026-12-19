// Five palette keys for an original four-second loop, sampled in the same
// order as the pictures on the timeline.
const keys = [
  ['#090d2e', '#413c8a', '#e87d99', '#fff3cd', '#170e38'],
  ['#702557', '#fa6151', '#ffc67c', '#fff9bf', '#310c34'],
  ['#7dbaed', '#abebea', '#fff8cd', '#fffff0', '#103655'],
  ['#381379', '#df5cdb', '#ffa454', '#ffecab', '#170d35'],
  ['#090d2e', '#413c8a', '#e87d99', '#fff3cd', '#170e38'],
];
export function colors(time) {
  const x = Math.min(4, Math.max(0, time * 4)),
    i = Math.min(3, Math.floor(x));
  const p = (1 - Math.cos((x - i) * Math.PI)) / 2;
  const channel = (hex, n) => parseInt(hex.slice(n, n + 2), 16);
  return keys[i].map(
    (color, k) =>
      'rgb(' +
      [1, 3, 5]
        .map((n) => Math.round(channel(color, n) * (1 - p) + channel(keys[i + 1][k], n) * p))
        .join(',') +
      ')',
  );
}
export function render(canvas, time) {
  const c = canvas.getContext('2d');
  const [sky, warm, horizon, sun, ink] = colors(time);
  const a = Math.PI * 2 * time;
  const w = 640,
    h = 480;
  c.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
  const fill = c.createLinearGradient(0, 0, 0, h);
  fill.addColorStop(0, sky);
  fill.addColorStop(0.42, warm);
  fill.addColorStop(0.76, horizon);
  fill.addColorStop(1, warm);
  c.fillStyle = fill;
  c.fillRect(0, 0, w, h);
  const x = 320 - 122 * Math.sin(a),
    y = 204 + 65 * Math.cos(a);
  c.beginPath();
  c.arc(x, y, 93, 0, Math.PI * 2);
  c.fillStyle = sun;
  c.fill();
  // Each successive contour has its own scale, depth and phase.
  c.strokeStyle = ink;
  for (let i = 0; i < 34; i++) {
    const p = i / 33,
      drift = a + p * 0.84;
    c.lineWidth = 2.4 + 3.8 * p;
    const top = 156 + 305 * p,
      valley = 294 + 258 * p + 42 * Math.cos(drift);
    c.beginPath();
    c.moveTo(-12, top + 42 * Math.cos(drift));
    c.bezierCurveTo(128, top - 122 + 28 * Math.sin(drift), 149, valley, 282, valley);
    c.bezierCurveTo(410, valley, 438, top - 32 + 48 * Math.cos(drift), 525, top - 12 + 48 * Math.cos(drift));
    c.bezierCurveTo(
      580,
      top + 1 + 48 * Math.cos(drift),
      595,
      top + 86 + 19 * Math.sin(drift),
      652,
      top + 44 * Math.sin(drift),
    );
    c.stroke();
  }
  c.fillStyle = ink;
  c.lineTo(652, 570);
  c.lineTo(-12, 570);
  c.fill();
}

export function timecode(seconds) {
  const frames = Math.floor(Math.max(0, seconds) * 24 + 1e-6);
  const pair = (n) => String(n).padStart(2, '0');
  return [Math.floor(frames / 1440), Math.floor(frames / 24) % 60, frames % 24].map(pair).join(':');
}
