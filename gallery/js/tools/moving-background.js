import { h } from '../../pieces/core.js';
import { key, choices } from '../specimen.js';
import { studio, select, motion, plate } from '../studio.js';

export const id = 'moving-background',
  name = 'Moving background',
  about = 'Shift light';
export const use =
  'Change the light behind an album title. Tap the cover to move the horizon to a new position.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'sky', 'Light', 'dusk', ['Dusk', 'Tide', 'Dawn'], 'Choose the colors of the horizon.'),
];
export const variants = [
  ['Warm', { sky: 'dusk' }],
  ['Cool', { sky: 'tide', phase: 3 }],
  ['Morning', { sky: 'dawn', phase: 6 }],
];
export const connect = `const demo = document.querySelector('#moving-background');
mount(demo, [], demo.dataset);
demo.addEventListener('horizonchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'horizonchange');
  const palettes = [
    ['#210e37', '#ac1c67', '#ffbe70', '#ff5944'],
    ['#060d34', '#0c5992', '#81fddb', '#3176e9'],
    ['#2c1f53', '#944ac3', '#ffe8d4', '#ff99ba'],
  ];
  const skies = ['Dusk', 'Tide', 'Dawn'];
  let index = skies.findIndex((s) => s.toLowerCase() === (options.sky ?? 'dusk')),
    phase = Number(options.phase ?? 0);
  const { el, ctx } = plate('Horizon');
  const cover = key(
    'Move horizon, TETRA / 01 Limen',
    [el, h('span', {}, 'TETRA / 01'), ' ', h('strong', {}, 'Limen')],
    () => {
      phase += 2;
      update();
    },
    'horizon',
  );
  const group = choices('Light', skies, (i) => {
    index = i;
    update();
  });
  function draw(dt) {
    phase += dt * 0.42;
    const [dark, mid, hot, soft] = palettes[index];
    const g = ctx.createLinearGradient(0, 10, 0, 228);
    g.addColorStop(0, dark);
    g.addColorStop(1, mid);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 380, 228);
    for (let i = 0; i < 6; i++) {
      const y = 140 + i * 17 + Math.sin(phase + i * 0.6) * 31;
      const ink = ctx.createLinearGradient(0, y - 38, 0, y + 79);
      ink.addColorStop(0, i === 0 ? hot : soft);
      ink.addColorStop(0.38, mid);
      ink.addColorStop(1, dark);
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(
        150,
        y + Math.sin(phase) * 125,
        240,
        y - 120,
        380,
        y + 52 * Math.cos(phase + i * 0.3),
      );
      ctx.lineTo(380, 228);
      ctx.lineTo(0, 228);
      ctx.fill();
    }
  }
  function update() {
    group.show(index);
    draw(0);
    emit({ palette: skies[index], phase });
  }
  host.replaceChildren(cover, group.row);
  group.show(index);
  motion(el, onClose, draw);
  return { destroy: dispose };
}
