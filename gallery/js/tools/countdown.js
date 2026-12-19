import { action as primary } from '../studio-action.js';
import { h } from '../../pieces/core.js';
import { key } from '../specimen.js';
import { studio, select, row, code, state } from '../studio.js';

export const id = 'countdown',
  name = 'Countdown',
  about = 'Time a drop';
export const use =
  'Start a short countdown to a sample print release. Pause or reset without losing the chosen duration.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(
    t,
    'mode',
    'Length',
    '30 seconds',
    ['30 seconds', '1 minute', '5 seconds'],
    'Choose the starting length.',
  ),
];
export const variants = [
  ['30 seconds', { mode: '30 seconds' }],
  ['1 minute', { mode: '1 minute' }],
  ['5 seconds', { mode: '5 seconds' }],
];
export const connect = `const demo = document.querySelector('#countdown');
mount(demo, [], demo.dataset);
demo.addEventListener('countdownchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, number, dispose, onClose } = studio(host, id, 'countdownchange');
  const length = [30, 60, 5][Math.max(0, ['30 seconds', '1 minute', '5 seconds'].indexOf(options.mode))];
  let left = length,
    deadline = 0,
    timer = 0;
  const digits = h('strong', { class: 'clock-face' }),
    status = state('');
  const track = h(
    'div',
    { class: 'clock-ticks', 'aria-hidden': true },
    Array.from({ length: 30 }, () => h('i')),
  );
  function remaining() {
    return Math.max(0, (deadline - Date.now()) / 1000);
  }
  function stop() {
    clearInterval(timer);
    timer = 0;
  }
  const action = primary(onClose, ['Start', 'Pause', 'Resume', 'Restart'], () => {
    if (timer) {
      left = remaining();
      stop();
    } else {
      if (!left) left = length;
      deadline = Date.now() + left * 1000;
      timer = setInterval(tick, 125);
    }
    show(true);
  });
  const reset = key('Reset clock', 'Reset', () => {
    stop();
    left = length;
    show(true);
  });
  function tick() {
    const next = remaining();
    if (Math.ceil(next) === Math.ceil(left)) return;
    left = next;
    if (!left) stop();
    show(!left);
  }
  function show(send) {
    const s = Math.ceil(left);
    number(digits, String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'));
    Array.from(track.children).forEach((el, i) => el.classList.toggle('on', i < (30 * left) / length));
    status.textContent = !left
      ? 'Drop open'
      : timer
        ? 'Counting down'
        : left === length
          ? 'Print drop'
          : 'Paused';
    action.say(!left ? 'Restart' : timer ? 'Pause' : left === length ? 'Start' : 'Resume');
    if (send) emit({ seconds: s, running: !!timer });
  }
  host.replaceChildren(
    row(status, code(length + ' s')),
    digits,
    track,
    h('div', { class: 'st-grid' }, reset, action),
  );
  show(false);
  onClose(stop);
  return { destroy: dispose };
}
