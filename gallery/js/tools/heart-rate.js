import { accepts, heart_rate as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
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
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Give a start time and 2–240 one-minute BPM samples. The trace shows the recorded trend.',
    );

  const { emit, dispose, onClose } = studio(host, id, 'heartratechange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  if (input) {
    const { el, ctx } = plate('Recorded pulse');
    let at = 0;
    const value = stat(''),
      time = state('');
    function show(send) {
      const minutes = Number(input.start.slice(0, 2)) * 60 + Number(input.start.slice(3)) + at;
      time.textContent =
        String(Math.floor(minutes / 60) % 24).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
      value.textContent = input.bpm[at];
      ctx.clearRect(0, 0, 380, 228);
      ctx.strokeStyle = ctx.fillStyle = getComputedStyle(value).color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      const x = (i) => 10 + (360 * i) / (input.bpm.length - 1);
      const low = Math.min(...input.bpm) - 5,
        span = Math.max(...input.bpm) + 5 - low;
      const y = (i) => 208 - (188 * (input.bpm[i] - low)) / span;
      input.bpm.forEach((_, i) => ctx.lineTo(x(i), y(i)));
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x(at), y(at), 6, 0, 2 * Math.PI);
      ctx.fill();
      scrub.value = String(at);
      scrub.setAttribute('aria-valuetext', time.textContent + ' · ' + input.bpm[at] + ' BPM');
      if (send) emit({ active: false, index: at, bpm: input.bpm[at], time: time.textContent });
    }
    const scrub = document.createElement('input');
    scrub.className = 'st-rail';
    scrub.type = 'range';
    scrub.min = '0';
    scrub.max = String(input.bpm.length - 1);
    scrub.value = '0';
    scrub.setAttribute('aria-label', 'Minute');
    scrub.oninput = () => {
      at = Number(scrub.value);
      show(true);
    };
    const next = primary(onClose, ['Next minute'], () => {
      at = (at + 1) % input.bpm.length;
      show(true);
    });
    host.replaceChildren(row(value, code('BPM')), el, scrub, row(time, next));
    show(false);
    return { destroy: dispose };
  }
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
