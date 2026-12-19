import { h } from '../../pieces/core.js';
import { choices } from '../specimen.js';
import { studio, select, plate, aim, row, code } from '../studio.js';

export const id = 'showpiece-3d',
  name = '3D showpiece',
  about = 'Aim a light';
export const use =
  'Move over the knot to aim a studio light. Pick a metal finish to compare its reflections. Arrow keys move the light.';
export const keys = [
  ['Arrow keys', 'Move across the field'],
  ['Home', 'Return to the center'],
];
export const settings = (t) => [
  select(t, 'mode', 'Finish', 'cobalt', ['Cobalt', 'Copper', 'Silver'], 'Choose the starting finish.'),
];
export const variants = [
  ['Cobalt', { mode: 'cobalt' }],
  ['Copper', { mode: 'copper' }],
  ['Silver', { mode: 'silver' }],
];
export const connect = `const demo = document.querySelector('#showpiece-3d');
mount(demo, [], demo.dataset);
demo.addEventListener('showpiecechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'showpiecechange');
  let index = Math.max(0, ['cobalt', 'copper', 'silver'].indexOf(options.mode));
  const board = plate('Trefoil knot'),
    { el, ctx } = board;
  const finishes = ['Cobalt', 'Copper', 'Silver'],
    tints = [
      [88, 116, 255],
      [251, 145, 89],
      [201, 211, 231],
    ];
  const group = choices('Finish', finishes, (i) => {
    index = i;
    group.show(i);
    move();
  });
  const surface = trefoil(el.width, el.height);
  const pixels = ctx.createImageData(el.width, el.height),
    rgba = pixels.data;
  for (let k = 0; k < rgba.length; k += 4) {
    rgba[k] = 12;
    rgba[k + 1] = 12;
    rgba[k + 2] = 18;
    rgba[k + 3] = 255;
  }
  const move = aim(board, 'Light a trefoil', onClose, (x, y, send) => {
    const lx = (x - 190) / 110,
      ly = (y - 114) / 75,
      lz = 1 / Math.hypot(lx, ly, 1);
    const tint = tints[index];
    for (let j = 0; j < surface.length; j += 5) {
      const k = surface[j],
        a = surface[j + 1],
        b = surface[j + 2],
        c = surface[j + 3],
        shade = surface[j + 4];
      const light = (lx * a + ly * b + c) * lz;
      const reflection = Math.max(0, 2 * c * light - lz),
        fourth = reflection * reflection * reflection * reflection;
      const strip = Math.max(0, 1 - Math.abs(light - 0.78) * 15);
      const gloss = 195 * fourth * fourth * fourth * reflection + 96 * strip + 100 * (1 - c) ** 3;
      const base = (0.12 + 0.78 * Math.max(0, light) + 0.42 * Math.max(0, -b - 0.2)) * shade;
      rgba[k] = base * tint[0] + gloss;
      rgba[k + 1] = base * tint[1] + gloss;
      rgba[k + 2] = base * tint[2] + gloss;
    }
    ctx.putImageData(pixels, 0, 0);
    if (send) emit({ x, y, finish: finishes[index] });
  });
  host.replaceChildren(row(h('strong', {}, 'Trefoil'), code('3D / 01')), el, group.row);
  group.show(index);
  move(90, 47, false);
  return { destroy: dispose };
}

// The gallery and all three finish samples use the same fixed-size plate.
let knot;
function trefoil(w, height) {
  if (knot) return knot;
  // Cache the visible surface of a closed tube. Only the light changes on pointer input.
  const depth = new Float32Array(w * height);
  const radius = 41;
  for (let i = 0; i < 1440; i++) {
    const t = (i * Math.PI) / 720;
    const cx = w / 2 + 59 * (Math.sin(t) + 2 * Math.sin(2 * t)),
      cy = height / 2 + 16 + 59 * (Math.cos(t) - 2 * Math.cos(2 * t)),
      cz = 110 + 64 * Math.sin(3 * t);
    for (let v = Math.ceil(cy - radius); v <= cy + radius; v++) {
      const rr = radius * radius - (v - cy) ** 2;
      const reach = Math.sqrt(rr);
      for (let u = Math.ceil(cx - reach); u <= cx + reach; u++) {
        const j = v * w + u;
        depth[j] = Math.max(depth[j], cz + Math.sqrt(rr - (u - cx) ** 2));
      }
    }
  }
  const data = new Float32Array(w * height * 5);
  let n = 0;
  for (let j = w; j < depth.length - w; j++) {
    const z = depth[j],
      k = j * 4;
    if (!z) continue;
    const a = (depth[j - 1] - depth[j + 1]) / 2,
      b = (depth[j - w] - depth[j + w]) / 2,
      c = 1 / Math.hypot(a, b, 1);
    data[n++] = k;
    data[n++] = a * c;
    data[n++] = b * c;
    data[n++] = c;
    data[n++] = 0.62 + z / 510;
  }
  knot = data.slice(0, n);
  return knot;
}
