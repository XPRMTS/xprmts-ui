import { h, still, T } from '../../pieces/core.js';
import { key, arrow } from '../specimen.js';
import { studio, select, plate, aim } from '../studio.js';

export const id = 'watching-lenses',
  name = 'Watching lenses',
  about = 'Catch an eye';
export const use =
  'Move across the lenses to direct their gaze. Use the arrows to look left or right. Tap Blink to close both eyes.';
export const keys = [
  ['Arrow keys', 'Move across the field'],
  ['Home', 'Return to the center'],
];
export const settings = (t) => [
  select(t, 'lens', 'Lens', 'round', ['Round', 'Wide', 'Slit'], 'Choose a pupil shape.'),
  t.B('night', 'Night vision', false, 'Switch to dark glass.'),
];
export const variants = [
  ['Wide', { lens: 'wide', x: 36 }],
  ['Night', { night: true, x: 225, y: 65 }],
  ['Slit', { lens: 'slit', x: 312, y: 150 }],
];
export const connect = `const demo = document.querySelector('#watching-lenses');
mount(demo, [], demo.dataset);
demo.addEventListener('gazechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'gazechange');
  const board = plate('Eyes'),
    { el, ctx } = board;
  const night = String(options.night) === 'true',
    lens = options.lens ?? 'round';
  el.dataset.lens = lens;
  el.classList.toggle('night', night);
  const move = aim(board, 'Look around', onClose, (x, y, send) => {
    ctx.clearRect(0, 0, 380, 228);
    for (const center of [105, 275]) {
      const dx = x - center,
        dy = y - 114,
        k = 31 / Math.max(80, Math.hypot(dx, dy));
      ctx.save();
      ctx.translate(center, 114);
      const circle = (r, color) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, 7);
        ctx.fill();
      };
      circle(77, night ? '#131218' : '#fefdf7');
      ctx.translate(dx * k, dy * k);
      circle(44, '#19181d');
      circle(40, getComputedStyle(el).color);
      for (let i = 0; i < 54; i++) {
        ctx.rotate(Math.PI / 27);
        ctx.fillStyle = '#16131777';
        ctx.fillRect(0, 27, 1.6, 12);
      }
      ctx.fillStyle = '#0c0c0e';
      ctx.beginPath();
      ctx.ellipse(0, 0, lens === 'slit' ? 8 : lens === 'wide' ? 33 : 25, 27, 0, 0, 7);
      ctx.fill();
      ctx.translate(-12, -16);
      circle(8, '#fff');
      ctx.translate(17, -5);
      circle(3, '#fff');
      ctx.restore();
    }
    if (send) emit({ x, y });
  });
  function look(d) {
    move(190 + d * 176, 114);
  }
  let timer;
  onClose(() => clearTimeout(timer));
  const blink = key('Blink', 'Blink', () => {
    if (still.matches) {
      clearTimeout(timer);
      el.style.scale = '1 .04';
      timer = setTimeout(() => (el.style.scale = ''), 220);
      return;
    }
    el.animate([{ scale: '1 1' }, { scale: '1 .035', offset: 0.4 }, { scale: '1 1' }], {
      duration: T(295),
      easing: 'ease-in-out',
    });
  });
  host.replaceChildren(
    h('div', { class: 'glass' }, el),
    h('div', { class: 'xpui-tool-row' }, arrow('Look left', -1, look), blink, arrow('Look right', 1, look)),
  );
  move(options.x ?? 282, options.y ?? 68, false);
  return { destroy: dispose };
}
