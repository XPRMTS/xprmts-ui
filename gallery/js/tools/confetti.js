import { action as primary } from '../studio-action.js';
import { h, run, still } from '../../pieces/core.js';
import { studio, select, plate, noise } from '../studio.js';

export const id = 'confetti',
  name = 'Confetti',
  about = 'Finish in style';
export const use =
  'Finish a sample edition. Replay the burst from one side or both. Reduced motion shows the paper at rest.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'side', 'Launch', 'both', ['Left', 'Both', 'Right'], 'Choose the starting point.'),
  t.B('gold', 'Gold paper', false, 'Use a single family of golds.'),
];
export const variants = [
  ['Left', { side: 'left' }],
  ['Gold', { gold: true, done: true }],
  ['Right', { side: 'right', done: true }],
];
export const connect = `const demo = document.querySelector('#confetti');
mount(demo, [], demo.dataset);
demo.addEventListener('editionfinish', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, pop, dispose, onClose } = studio(host, id, 'editionfinish');
  const { el, ctx } = plate('Paper confetti');
  const side = options.side ?? 'both',
    random = noise(11);
  const gold = String(options.gold) === 'true';
  const palette = gold
    ? ['#f4af2a', '#ffe484', '#b96c1f']
    : ['#ff794c', '#8c80ff', '#1fac8e', '#ef55aa', '#efb51b'];
  const pieces = Array.from({ length: 86 }, (_, i) => [
    side === 'both' ? i % 2 : side === 'right',
    45 + random() * 232,
    352 + random() * 176,
    random() * 7,
    i % palette.length,
  ]);
  const title = h('strong', { role: 'status' }),
    button = primary(onClose, ['Finish edition', 'Replay'], start);
  const wrap = h('div', { class: 'celebrate' }, el, title);
  wrap.dataset.launch = side;
  wrap.classList.toggle('gold', gold);
  let frame = 0;
  function draw(t) {
    ctx.clearRect(0, 0, 380, 228);
    for (const [right, vx, vy, a, c] of pieces) {
      const x = vx * t + Math.sin(t * 5 + a) * 18,
        y = 216 - vy * t + 258 * t * t;
      ctx.save();
      ctx.translate(right ? 380 - x : x, y);
      ctx.rotate(a + t * 4);
      ctx.fillStyle = palette[c];
      ctx.fillRect(-4, -2, 8, 2 + 4 * Math.abs(Math.sin(a + t * 6)));
      ctx.restore();
    }
  }
  function show(done) {
    title.textContent = done ? 'Edition closed' : '24 of 25';
    button.say(done ? 'Replay' : 'Finish edition');
  }
  function start() {
    const token = ++frame;
    show(true);
    emit({ edition: 25, launch: side });
    pop(title, 0.9);
    if (still.matches) {
      draw(0.63);
      return;
    }
    let t = 0;
    run((dt) => {
      if (frame !== token) return false;
      if (still.matches) {
        draw(0.63);
        return false;
      }
      t += dt;
      draw(t);
      return t < 2.2;
    });
  }
  host.replaceChildren(wrap, button);
  show(!!options.done);
  draw(options.done ? 0.63 : 0.35);
  onClose(() => frame++);
  return { destroy: dispose };
}
