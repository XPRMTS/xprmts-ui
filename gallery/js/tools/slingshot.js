import { clamp, run, still } from '../../pieces/core.js';
import { studio, select, plate, row, code, state } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { slide } from '../workshop.js';

export const id = 'slingshot',
  name = 'Slingshot',
  about = 'Launch a ball';
export const use = 'Drag left and release to send a ball across the stage. Launch uses the current pull.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Low', 'High', 'Lob'];
export const settings = (t) => [select(t, 'mode', 'Arc', 'low', modes, 'Choose the starting arc.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#slingshot');
mount(demo, [], demo.dataset);
demo.addEventListener('slingshotchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'slingshotchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const board = plate('Bouncing ball'),
    { el, ctx } = board;
  let t = 0,
    active = false,
    power = 0.75;
  const status = state('Drag left or launch');
  const go = primary(onClose, ['Launch', 'Replay'], launch);
  function draw() {
    ctx.clearRect(0, 0, 380, 228);
    ctx.fillStyle = getComputedStyle(host.querySelector('.st-code')).color;
    ctx.beginPath();
    ctx.moveTo(0, 196);
    ctx.lineTo(380, 196);
    ctx.strokeStyle = ctx.fillStyle;
    ctx.stroke();
    const x = 80 - 55 * power + t * (60 + 220 * power),
      y = 181 - [78, 119, 154][index] * 4 * t * (1 - t);
    ctx.beginPath();
    ctx.arc(x, y, 15, 0, 7);
    ctx.fill();
  }
  function launch() {
    if (active) return;
    t = 0;
    active = true;
    go.button.disabled = true;
    status.textContent = 'In flight';
    run((dt) => {
      if (!active) return false;
      t = still.matches ? 1 : Math.min(1, t + dt);
      draw();
      if (t >= 1) {
        active = false;
        go.button.disabled = false;
        go.say('Replay');
        status.textContent = 'Landed';
        emit({ power });
        return false;
      }
    });
  }
  slide(
    el,
    'x',
    (d) => {
      if (!active) {
        power = clamp(-d * 2, 0, 1);
        draw();
      }
    },
    (cancel) => {
      if (!cancel) launch();
    },
  );
  host.replaceChildren(row(code(modes[index]), status), el, go);
  draw();
  const observer = new ResizeObserver(draw);
  observer.observe(el);
  onClose(() => {
    active = false;
    observer.disconnect();
  });
  return { destroy: dispose };
}
