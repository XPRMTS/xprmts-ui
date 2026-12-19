import { key } from '../specimen.js';
import { Spring, run, still } from '../../pieces/core.js';
import { studio, select, plate, row, code, rail } from '../studio.js';
import { label } from '../workshop.js';

export const id = 'squeeze-ball',
  name = 'Squeeze ball',
  about = 'Press the ball';
export const use = 'Hold the ball to squeeze it. Release to let it spring back to your slider setting.';
export const keys = [['Keyboard', 'Arrow keys adjust the slider.']];
const modes = ['Light', 'Firm', 'Heavy'];
export const settings = (t) => [
  select(t, 'mode', 'Pressure', 'light', modes, 'Choose the starting pressure.'),
];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#squeeze-ball');
mount(demo, [], demo.dataset);
demo.addEventListener('squeezeballchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'squeezeballchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const board = plate('Pressure'),
    { el, ctx } = board;

  const value = code(''),
    control = rail('Pressure', [25, 50, 80][index], 100, (v) => {
      spring.set(v);
      show(v, true);
    });
  function show(v, send) {
    const f = v / 100;
    ctx.clearRect(0, 0, 380, 228);
    ctx.save();
    ctx.fillStyle = '#101018';
    ctx.fillRect(0, 0, 380, 228);
    const a = 61 + f * 42,
      b = 64 - f * 32;
    ctx.translate(190, 184 - b);
    ctx.scale(a / 72, b / 72);
    const g = ctx.createRadialGradient(-31, -44, 1, 0, 0, 78);
    g.addColorStop(0, '#fff3d5');
    g.addColorStop(0.24, '#ff9870');
    g.addColorStop(0.78, '#dd415d');
    g.addColorStop(1, '#61176b');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 72, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#320e35';
    for (const x of [-16, 16]) {
      ctx.beginPath();
      ctx.ellipse(x, -6, 4, 11 - f * 9, 0, 0, 7);
      ctx.fill();
    }
    ctx.restore();
    value.textContent = v + '%';
    if (send) control.value = v;
    if (send) emit({ value: v });
  }
  const spring = new Spring(+control.value, 20);
  let running = false,
    dead = false;
  function compress(down) {
    spring.to = down ? 100 : +control.value;
    if (still.matches) {
      spring.set(spring.to);
      show(spring.to, false);
      return;
    }
    if (running) return;
    running = true;
    run((dt) => {
      if (dead) return false;
      running = spring.step(dt);
      show(Math.round(spring.x), false);
      return running;
    });
  }
  const ball = key('Hold to squeeze', el, () => {}, 'pressure');
  ball.onpointerdown = (e) => {
    if (e.button || !e.isPrimary) return;
    ball.setPointerCapture(e.pointerId);
    compress(true);
  };
  ball.onkeydown = (e) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      compress(true);
    }
  };
  ball.onkeyup = (e) => {
    if (e.key === ' ' || e.key === 'Enter') compress(false);
  };
  ball.onlostpointercapture = ball.onblur = () => compress(false);
  host.replaceChildren(ball, row(label('Hold to squeeze'), value), control);
  show(spring.x, false);
  onClose(() => (dead = true));
  return { destroy: dispose };
}
