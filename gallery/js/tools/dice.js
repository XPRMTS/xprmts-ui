import { actionKey } from '../studio-action.js';
import { h, still, run } from '../../pieces/core.js';
import { key, mark, press } from '../specimen.js';
import { counts } from '../charts/counts.js';
import { angles, rolled, drawDie } from '../solid-die.js';

export const id = 'dice',
  name = 'Dice',
  about = 'Hold and roll';
export const use =
  'Press a die to hold it. Roll again to change only the loose dice. With one die, tap it to roll.';
export const keys = [['Space or Enter', 'Hold a die or roll the loose dice']];
export const settings = (t) => [
  t.E(
    'count',
    'Dice',
    '2',
    [
      ['1', 'One'],
      ['2', 'Two'],
      ['3', 'Three'],
    ],
    'Choose how many dice to throw.',
  ),
  t.E(
    'stock',
    'Finish',
    'mix',
    [
      ['mix', 'Mixed'],
      ['ivory', 'Ivory'],
      ['ink', 'Ink'],
    ],
    'Choose the material.',
  ),
];
export const variants = [
  ['Single', { count: 1, stock: 'ivory', faces: [6] }],
  ['A held pair', { count: 3, stock: 'ink', faces: [5, 4, 5], held: [0, 2] }],
  ['All sixes', { faces: [6, 6], held: [0, 1] }],
];
export const connect = `const tray = document.querySelector('#dice');
mount(tray, [], tray.dataset);
tray.addEventListener('dicechange', e => {
  showScore(e.detail.faces, e.detail.total);
});`;

const interval = Math.PI * 2;
const lock = 'M6 10h12v10H6zM8 10V7a4 4 0 0 1 8 0v3';
export function mount(host, _pictures, options = {}) {
  const count = [1, 2, 3].includes(+options.count) ? +options.count : 2;
  const stock = options.stock ?? 'mix';
  const numbers = counts(),
    amount = h('strong', { 'aria-hidden': true }),
    status = h('span', { role: 'status', class: 'ec-sr' });
  let dead = false,
    running = false;
  host.classList.add('xpui-dice');
  host.dataset.count = count;
  host.dataset.stock = stock;
  const roll = actionKey('Roll dice', 'Roll dice', toss);
  const note = h('span', { class: 'xpui-dice-note' });
  const dice = Array.from({ length: count }, (_, i) => {
    const canvas = h('canvas', { width: 320, height: 320, 'aria-hidden': true });
    const value = options.faces?.[i] ?? [5, 2, 3][i];
    const held = count > 1 && !!options.held?.includes(i);
    const button = key(
      'Die ' + (i + 1),
      [canvas, h('span', { class: 'xpui-dice-lock' }, mark(lock))],
      () => toggle(i),
      'xpui-die',
    );
    const die = { canvas, button, value, held, ink: stock === 'ink' || (stock === 'mix' && i % 2 === 1) };
    die.pose = pose(value, i);
    drawDie(canvas, die.pose, die.ink);
    return die;
  });
  const tray = h(
    'div',
    { class: 'xpui-dice-tray' },
    dice.map((d) => d.button),
  );
  const score = h('span', { class: 'xpui-dice-score' }, 'Total ', amount);
  host.replaceChildren(tray, h('div', { class: 'xpui-tool-row' }, score, roll), note, status);

  function pose(n, i) {
    const [x, y] = angles(n);
    const direction = i % 2 ? 1 : -1;
    return [x - 0.34, y + direction * 0.2, direction * 0.19];
  }
  function sync(emit = false) {
    const all = dice.every((d) => d.held);
    const faces = dice.map((d) => d.value),
      total = faces.reduce((a, b) => a + b);
    const label = all
      ? 'Release all'
      : count === 1
        ? 'Roll again'
        : dice.some((d) => d.held)
          ? 'Roll free dice'
          : 'Roll dice';
    roll.setAttribute('aria-label', label);
    roll.say(label);
    note.textContent =
      count === 1 ? 'Tap the die to roll' : all ? 'All dice held' : 'Tap a die to hold or release it';
    dice.forEach(({ button, held, value }, i) => {
      button.setAttribute(
        'aria-label',
        count === 1 ? 'Roll die, showing ' + value : 'Hold die ' + (i + 1) + ', showing ' + value,
      );
      if (count > 1) press(button, held);
    });
    numbers.set(amount, total);
    if (!emit) return;
    status.textContent = faces.join(' and ') + '. Total ' + total;
    host.dispatchEvent(new CustomEvent('dicechange', { bubbles: true, detail: { faces, total } }));
  }
  function toggle(i) {
    if (count === 1) return toss();
    if (running) return;
    dice[i].held = !dice[i].held;
    sync();
  }
  function finish() {
    for (const d of dice)
      if (d.next) {
        d.value = d.next;
        d.pose = d.end;
        d.next = 0;
        d.canvas.style.removeProperty('transform');
        drawDie(d.canvas, d.pose, d.ink);
      }
    running = false;
    for (const button of [roll, ...dice.map((d) => d.button)]) button.removeAttribute('aria-disabled');
    host.removeAttribute('data-rolling');
    sync(true);
  }
  function toss() {
    if (running) return;
    if (dice.every((d) => d.held)) {
      dice.forEach((d) => (d.held = false));
      sync();
      return;
    }
    dice.forEach((d, i) => {
      if (d.held) return;
      d.next = rolled();
      d.end = pose(d.next, i);
      d.travel = d.end.map((value, k) => {
        const turn = ((value - d.pose[k] + 1.5 * interval) % interval) - interval / 2;
        return turn + (k === 0 ? -interval : k === 1 ? (i % 2 ? interval : -interval) : 0);
      });
    });
    if (still.matches) {
      finish();
      return;
    }
    let seconds = 0;
    running = true;
    for (const button of [roll, ...dice.map((d) => d.button)]) button.setAttribute('aria-disabled', 'true');
    host.setAttribute('data-rolling', '');
    run((dt) => {
      if (dead) return false;
      seconds += dt;
      if (still.matches || seconds >= 0.56) {
        finish();
        return false;
      }
      const t = seconds / 0.56;
      for (const d of dice)
        if (d.next) {
          const u = t < 0.7 ? t / 0.7 : (t - 0.7) / 0.3;
          const height = 4 * u * (1 - u) * (t < 0.7 ? 1 : 0.18);
          const spin = 1 - (1 - t) ** 2.25;
          d.canvas.style.transform = 'translateY(' + -height * 10 + '%) scale(' + (1 + height * 0.075) + ')';
          drawDie(
            d.canvas,
            d.pose.map((angle, k) => angle + spin * d.travel[k]),
            d.ink,
          );
        }
      return true;
    });
  }
  sync();
  return {
    destroy() {
      roll.destroy();
      dead = true;
      numbers.destroy();
    },
  };
}
