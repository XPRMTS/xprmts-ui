import { h } from '../../pieces/core.js';
import { arrow } from '../specimen.js';
import { studio, select, motion, plate, noise } from '../studio.js';

export const id = 'star-field',
  name = 'Star field',
  about = 'Map the stars';
export const use =
  'Pick a constellation to connect its brightest stars. The sky stays still with reduced motion.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(
    t,
    'map',
    'Constellation',
    'orion',
    ['Orion', 'Dipper', 'Cassiopeia'],
    'Start with a familiar pattern.',
  ),
  t.B('bare', 'Stars only', false, 'Hide the connecting lines.'),
];
export const variants = [
  ['Orion', { map: 'orion' }],
  ['The Dipper', { map: 'dipper' }],
  ['Unmarked', { map: 'cassiopeia', bare: true }],
];
export const connect = `const demo = document.querySelector('#star-field');
mount(demo, [], demo.dataset);
demo.addEventListener('skychange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'skychange');
  const patterns = [
    [
      [126, 52],
      [184, 26],
      [237, 57],
      [203, 110],
      [186, 116],
      [168, 121],
      [141, 192],
      [234, 176],
      [203, 110],
      [168, 121],
      [126, 52],
    ],
    [
      [44, 62],
      [94, 52],
      [148, 92],
      [187, 116],
      [293, 82],
      [311, 154],
      [226, 178],
      [187, 116],
    ],
    [
      [54, 83],
      [118, 153],
      [179, 80],
      [236, 161],
      [320, 54],
    ],
  ];
  const names = ['Orion', 'Dipper', 'Cassiopeia'];
  let index = names.findIndex((s) => s.toLowerCase() === (options.map ?? 'orion')),
    t = 0;
  if (
    options.constellation &&
    Array.isArray(options.points) &&
    options.points.length >= 2 &&
    options.points.every((p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite))
  ) {
    names.push(options.constellation);
    index = patterns.push(options.points) - 1;
  }
  index = Math.max(0, index);
  const { el, ctx } = plate('Night sky'),
    random = noise(42);
  const stars = Array.from({ length: 320 }, () => [
    random() * 380,
    random() * 228,
    random() ** 3,
    random() * 6,
  ]);
  function paint(dt) {
    t += dt;
    ctx.clearRect(0, 0, 380, 228);
    ctx.fillStyle = '#fff';
    for (const [x, y, r, a] of stars) {
      ctx.globalAlpha = 0.53 + 0.26 * Math.sin(t + a);
      ctx.fillRect(x, y, r + 1, r + 1);
    }
    const points = patterns[index];
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = '#ceddff';
    ctx.beginPath();
    points.forEach(([x, y]) => ctx.lineTo(x, y));
    if (String(options.bare) !== 'true') ctx.stroke();
    ctx.globalAlpha = 1;
    for (const [x, y] of points) {
      ctx.beginPath();
      ctx.arc(x, y, 2.4, 0, 7);
      ctx.shadowBlur = 14;
      ctx.shadowColor = '#b7dbff';
      ctx.fill();
      ctx.fillRect(x - 0.5, y - 7, 1, 14);
      ctx.fillRect(x - 6, y - 0.5, 12, 1);
    }
    ctx.shadowBlur = 0;
  }
  const name = h('strong', { role: 'status' });
  function move(d) {
    index = (index + d + names.length) % names.length;
    show();
    emit({ constellation: names[index] });
  }
  function show() {
    name.textContent = names[index];
    el.setAttribute('aria-label', names[index] + ' at night');
    el.dataset.xpuiLines = String(options.bare) !== 'true' ? 'on' : 'off';
    paint(0);
  }
  host.replaceChildren(
    el,
    h('div', { class: 'xpui-tool-row' }, arrow('Previous sky', -1, move), name, arrow('Next sky', 1, move)),
  );
  show();
  motion(el, onClose, paint);
  return { destroy: dispose };
}
