import { action } from '../studio-action.js';
import { h, still, run } from '../../pieces/core.js';
import { mark } from '../specimen.js';
import { studio, select } from '../studio.js';

export const id = 'prize-wheel',
  name = 'Prize wheel',
  about = 'Spin to win';
export const use =
  'Spin the sample wheel and read the prize under the pointer. Set winner to an index from 0 to 7 to replay a known result. These are practice draws. No prize is issued.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'set', 'Prizes', 'studio', ['Studio', 'Points'], 'Pick studio goods or points.'),
];
export const variants = [
  ['Studio', { start: 2 }],
  ['Points', { set: 'points', start: 4 }],
  ['Top prize', { start: 6 }],
];
export const connect = `const demo = document.querySelector('#prize-wheel');
mount(demo, [], demo.dataset);
demo.addEventListener('prizedrawn', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, pop, dispose, onClose } = studio(host, id, 'prizedrawn');
  const winner = options.winner;
  if (winner !== undefined && (!Number.isInteger(winner) || winner < 0 || winner > 7)) {
    host.replaceChildren(h('span', { role: 'status' }, 'Choose a winning index from 0 to 7.'));
    return { destroy: dispose };
  }
  const items =
    options.set === 'points'
      ? ['10', '50', '15', '100', '5', '20', '500', '25']
      : ['Print', 'Zine', 'Pin', 'Frame', 'Card', 'Book', 'Pass', 'Patch'];
  let index = Number(options.start ?? 0),
    angle = -45 * index,
    spinning = false,
    dead = false;
  const slices = items.map((s, i) => h('b', { style: '--i:' + i }, h('span', {}, s)));
  const disk = h('div', { class: 'disk', 'aria-hidden': true }, slices);
  const pin = h('span', { class: 'pin', 'aria-hidden': true });
  const star = mark('M12 2Q12 12 22 12Q12 12 12 22Q12 12 2 12Q12 12 12 2Z');
  const dial = h('div', { class: 'dial' }, disk, h('span', { class: 'hub' }, star), pin);
  const result = h('strong', { role: 'status' }),
    ticket = h('span', { class: 'st-sub' });
  const symbol = mark('M20 10a8 8 0 1 0-1 6M20 4v6h-6');
  const start = action(onClose, ['Spin', 'Spinning', 'Spin again'], spin, { symbol });
  host.replaceChildren(dial, h('div', { class: 'xpui-tool-row' }, result, ticket), start);
  function turn(value) {
    disk.style.transform = 'rotate(' + value + 'deg)';
    symbol.style.transform = 'rotate(' + value + 'deg)';
  }
  function settle(won) {
    turn(angle);
    if (won) slices[index].classList.add('picked');
    result.textContent = won ? 'Won ' + items[index] : 'Prize draw';
    ticket.textContent = won ? '0' + (index + 1) + ' / 08' : '8 prizes';
    start.say(won ? 'Spin again' : 'Spin');
  }
  function spin() {
    if (spinning) return;
    spinning = true;
    slices[index].classList.remove('picked');
    const from = angle;
    index = winner ?? Math.floor(Math.random() * items.length);
    angle += 1080 + ((360 - index * 45 - (angle % 360)) % 360);
    function finish() {
      spinning = false;
      start.button.removeAttribute('aria-disabled');
      start.button.removeAttribute('aria-busy');
      pin.style.rotate = '';
      settle(true);
      pop(star);
      pop(result, 0.93);
      emit({ prize: items[index], index });
    }
    if (still.matches) {
      finish();
      return;
    }
    start.say('Spinning');
    start.button.setAttribute('aria-disabled', 'true');
    start.button.setAttribute('aria-busy', 'true');
    result.textContent = 'Drawing…';
    ticket.textContent = '8 prizes';
    let time = 0;
    run((dt) => {
      if (dead) return false;
      time += dt;
      if (time >= 2.32 || still.matches) {
        finish();
        return false;
      }
      const t = Math.max(0, (time - 0.12) / 2.2);
      const value = time < 0.12 ? from - 7 * (time / 0.12) ** 2 : angle - (angle - from + 7) * (1 - t) ** 4;
      turn(value);
      const phase = ((value + 22.5) % 45) / 45;
      pin.style.rotate = -16 * Math.max(0, 1 - phase * 3) + 'deg';
      return true;
    });
  }
  settle(options.start !== undefined);
  onClose(() => (dead = true));
  return { destroy: dispose };
}
