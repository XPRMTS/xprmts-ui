import { studio, select, motion, plate, row, code, state } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { stat } from '../workshop.js';

export const id = 'heart-rate',
  name = 'Heart rate',
  about = 'See a heartbeat';
export const use = 'Pause a simulated pulse to inspect the trace. The demo does not measure heart rate.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Rest', 'Walk', 'Run'];
export const settings = (t) => [select(t, 'mode', 'Rate', 'rest', modes, 'Choose the starting rate.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#heart-rate');
mount(demo, [], demo.dataset);
demo.addEventListener('heartratechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'heartratechange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const rate = [62, 94, 136][index],
    board = plate('Illustrative pulse'),
    { el, ctx } = board,
    amount = stat(rate),
    status = state(modes[index]);
  let t = 0,
    active = true;
  const go = primary(onClose, ['Pause', 'Play'], () => {
    active = !active;
    play(active);
    go.say(active ? 'Pause' : 'Play');
    emit({ active });
  });
  host.replaceChildren(row(amount, code('BPM · Sample')), el, row(status, go));
  const play = motion(el, onClose, (dt) => {
    t += (dt * rate) / 60;
    ctx.clearRect(0, 0, 380, 228);
    ctx.strokeStyle = getComputedStyle(amount).color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= 380; x++) {
      const u = (x / 164 + t) % 1;
      const peak = (a, b) => Math.exp(-(((u - a) / b) ** 2));
      const y =
        114 -
        11 * peak(0.2, 0.045) +
        19 * peak(0.34, 0.019) -
        78 * peak(0.382, 0.017) +
        38 * peak(0.41, 0.018) -
        22 * peak(0.62, 0.072);
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  });
  return { destroy: dispose };
}
