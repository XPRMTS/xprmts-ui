// Face normals in die space. Opposite sides sum to seven.
const X = [1, 0, 0],
  Y = [0, 1, 0],
  Z = [0, 0, 1],
  neg = (v) => v.map((n) => -n);
const faces = [
  [Z, X, Y],
  [neg(Y), X, Z],
  [X, neg(Z), Y],
  [neg(X), Z, Y],
  [Y, X, neg(Z)],
  [neg(Z), neg(X), Y],
];
const quarter = Math.PI / 2;
export const angles = (n) =>
  [
    [0, 0],
    [-1, 0],
    [0, -1],
    [0, 1],
    [1, 0],
    [0, 2],
  ][n - 1].map((k) => k * quarter);

export function rolled() {
  const byte = new Uint8Array(1);
  do {
    crypto.getRandomValues(byte);
  } while (byte[0] >= 252);
  return (byte[0] % 6) + 1;
}

export function pipLocations(value) {
  const result = [];
  if (value % 2) result.push([0, 0]);
  if (value >= 2) result.push([-0.49, 0.49], [0.49, -0.49]);
  if (value >= 4) result.push([-0.49, -0.49], [0.49, 0.49]);
  if (value === 6) result.push([-0.49, 0], [0.49, 0]);
  return result;
}

export function project(pitch, yaw, roll) {
  const cos = Math.cos,
    sin = Math.sin;
  const turn = ([x, y, z]) => {
    const a = x * cos(yaw) + z * sin(yaw),
      b = z * cos(yaw) - x * sin(yaw);
    const c = y * cos(pitch) - b * sin(pitch),
      depth = y * sin(pitch) + b * cos(pitch);
    return [a * cos(roll) - c * sin(roll), c * cos(roll) + a * sin(roll), depth];
  };
  return faces
    .map(([n, u, v], i) => ({ n: turn(n), u: turn(u), v: turn(v), value: i + 1 }))
    .filter((face) => face.n[2] > 0.00001)
    .sort((a, b) => a.n[2] - b.n[2]);
}

const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
const shade = (n, ink) =>
  ink
    ? Math.round(43 + 24 * n[2] - 24 * n[1] - 15 * n[0])
    : Math.round(170 + 70 * n[2] - 54 * n[1] - 28 * n[0]);
const dye = (v, ink) =>
  ink ? 'rgb(' + v + ' ' + v * 0.9 + ' ' + v * 1.4 + ')' : 'rgb(' + v + ' ' + v + ' ' + (v + 4) + ')';

export function drawDie(canvas, rotation, ink) {
  const ctx = canvas.getContext('2d');
  const visible = project(...rotation);
  const side = canvas.width;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, side, side);
  ctx.setTransform(side / 3.36, 0, 0, side / 3.36, side / 2, side / 2);
  const r = 0.24,
    core = 1 - r;
  // The rounded solid is the projection of a cube with a ball swept around it.
  const corners = [];
  for (const a of [-1, 1])
    for (const b of [-1, 1])
      for (const c of [-1, 1]) {
        const { n, u, v } = visible.at(-1);
        const point = add(
          add(
            u.map((x) => a * x),
            v,
            b,
          ),
          n,
          c,
        );
        corners.push(point.map((x) => x * core));
      }
  function hull(points) {
    const path = [];
    const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    for (const point of points) {
      while (path.length >= 2 && cross(path.at(-2), path.at(-1), point) <= 0) path.pop();
      path.push(point);
    }
    return path.slice(0, -1);
  }
  corners.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const outline = new Path2D();
  for (const [x, y] of [...hull(corners), ...hull(corners.reverse())]) outline.lineTo(x, y);
  outline.closePath();
  const sheen = ctx.createLinearGradient(-1, -1, 0.85, 1.4);
  sheen.addColorStop(0, ink ? '#c2beff' : '#fff');
  sheen.addColorStop(0.32, ink ? '#625fa4' : '#ebebf8');
  sheen.addColorStop(1, ink ? '#18132f' : '#84849c');
  ctx.fillStyle = ctx.strokeStyle = sheen;
  ctx.lineJoin = 'round';
  ctx.lineWidth = r * 2;
  ctx.fill(outline);
  ctx.stroke(outline);
  // The rolls between two visible faces are quarter cylinders. Light each strip
  // by its own normal, with a small overlap to avoid antialiasing seams.
  for (let i = 0; i < visible.length; i++)
    for (const b of visible.slice(i + 1)) {
      const a = visible[i],
        n = a.n,
        m = b.n;
      const axis = Math.abs(a.u[0] * m[0] + a.u[1] * m[1] + a.u[2] * m[2]) > 0.5 ? a.v : a.u;
      const origin = add(n, m).map((x) => x * core);
      const at = (k) =>
        add(
          n.map((x) => x * Math.cos(k * quarter)),
          m,
          Math.sin(k * quarter),
        );
      for (let j = 0; j < 12; j++) {
        const v = at(j / 12),
          w = at((j + 1) / 12);
        const p = add(origin, v, r),
          q = add(origin, w, r);
        const strip = new Path2D();
        for (const [point, k] of [
          [p, -core],
          [p, core],
          [q, core],
          [q, -core],
        ]) {
          const xy = add(point, axis, k);
          strip.lineTo(xy[0], xy[1]);
        }
        strip.closePath();
        const light = shade(v, ink) + Math.pow(Math.max(0, 0.9 * v[2] - 0.36 * v[1] - 0.22 * v[0]), 28) * 48;
        ctx.lineWidth = 0.009;
        ctx.strokeStyle = ctx.fillStyle = dye(light, ink);
        ctx.fill(strip);
        ctx.stroke(strip);
      }
    }
  for (const { n, u, v, value } of visible) {
    ctx.save();
    ctx.transform(u[0], u[1], v[0], v[1], n[0], n[1]);
    const light = shade(n, ink),
      plane = ctx.createLinearGradient(-0.7, -0.8, 0.7, 0.8);
    plane.addColorStop(0, dye(light + 10, ink));
    plane.addColorStop(1, dye(light - 6, ink));
    ctx.fillStyle = plane;
    ctx.fillRect(-core, -core, core * 2, core * 2);
    for (const [x, y] of pipLocations(value)) {
      const groove = ctx.createLinearGradient(x, y - 0.145, x, y + 0.145);
      groove.addColorStop(0, ink ? '#171126' : '#070713');
      groove.addColorStop(0.25, ink ? '#cac5ff' : '#171421');
      groove.addColorStop(0.88, ink ? '#ffffff' : '#363042');
      groove.addColorStop(1, ink ? '#cec9fe' : '#fff');
      ctx.fillStyle = groove;
      ctx.beginPath();
      ctx.arc(x, y, value === 1 ? 0.21 : 0.149, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
