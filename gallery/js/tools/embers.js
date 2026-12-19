import { h } from '../../pieces/core.js';
import { key, choices } from '../specimen.js';
import { studio, select, motion, plate, noise } from '../studio.js';

export const id = 'embers',
  name = 'Embers',
  about = 'Stir the fire';
export const use = 'Pick a wind direction to bend the rising embers. Tap the fire to send up a fresh burst.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'wind', 'Wind', 'calm', ['Left', 'Calm', 'Right'], 'Set the drift of the sparks.'),
  t.B('blue', 'Blue flame', false, 'Switch to cool blue sparks.'),
];
export const variants = [
  ['Breeze', { wind: 'left' }],
  ['Updraft', { wind: 'calm', blue: true }],
  ['Gust', { wind: 'right' }],
];
export const connect = `const demo = document.querySelector('#embers');
mount(demo, [], demo.dataset);
demo.addEventListener('windchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'windchange');
  const { el, ctx } = plate('Firelight'),
    random = noise(28);
  const wind = ['Left', 'Calm', 'Right'];
  let d = wind.indexOf((options.wind ?? 'calm').replace(/^./, (s) => s.toUpperCase())) - 1,
    t = 0,
    born = -4;
  const particles = Array.from({ length: 124 }, () => [random(), random(), random(), random() * 6.28]);
  const cool = String(options.blue) === 'true';
  const fire = key(
    'Stir embers',
    el,
    () => {
      born = t;
      draw(0);
      emit({ direction: wind[d + 1], burst: true });
    },
    'fire',
  );
  fire.dataset.xpuiTone = cool ? 'blue' : 'gold';
  const group = choices('Wind', wind, (i) => {
    d = i - 1;
    group.show(i);
    draw(0);
    emit({ direction: wind[i], burst: false });
  });
  function draw(dt) {
    t += dt;
    ctx.clearRect(0, 0, 380, 228);
    particles.forEach(([s, y, r, a], i) => {
      const burst = i >= 88;
      const age = burst ? (t - born) * (0.48 + r * 0.25) + 0.12 * y : (y + t * (0.19 + 0.17 * r)) % 1;
      if (age > 1) return;
      const h = age * (120 + 105 * r);
      const x = 190 + (s - 0.5) * (burst ? 260 * age : 400) + d * h * 0.55 + Math.sin(a + t * 3) * age * 18;
      ctx.globalAlpha = 1 - age * age;
      ctx.strokeStyle = cool ? (i % 3 ? '#55bcff' : '#b5f4ff') : i % 3 ? '#ff6722' : '#ffd87f';
      ctx.lineWidth = 0.9 + r * 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, 227 - h);
      ctx.lineTo(x + 2 * d + Math.cos(a), 225 - h - r * 4);
      ctx.stroke();
    });
  }
  host.replaceChildren(fire, group.row);
  group.show(d + 1);
  motion(el, onClose, draw);
  return { destroy: dispose };
}
