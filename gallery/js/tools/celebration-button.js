import { action as primary } from '../studio-action.js';
import { h, run, still, T } from '../../pieces/core.js';
import { mark } from '../specimen.js';
import { studio, select, icons } from '../studio.js';

export const id = 'celebration-button',
  name = 'Celebration button',
  about = 'Cheer';
export const use =
  'Mark the last proof as finished. Watch the rays scatter from the check. Reset to try another finish.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  t.B('done', 'Complete', false, 'Show a finished proof run.'),
  select(t, 'rays', 'Burst', 'sun', ['Sun', 'Orbit'], 'Choose the shape of the rays.'),
];
export const variants = [
  ['One left', {}],
  ['Sunburst', { done: true }],
  ['Orbit', { rays: 'orbit', done: true }],
];
export const connect = `const demo = document.querySelector('#celebration-button');
mount(demo, [], demo.dataset);
demo.addEventListener('proofcomplete', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, number, pop, dispose, onClose } = studio(host, id, 'proofcomplete');
  let done = String(options.done) === 'true';
  const rays = Array.from({ length: 25 }, (_, i) => h('i', { style: 'rotate:' + i * 14.4 + 'deg' }));
  const badge = mark(icons.check);
  const stamp = h('div', { class: 'win-burst', 'aria-hidden': true }, rays, badge);
  host.dataset.orbit = String(options.rays === 'orbit');
  const count = h('span'),
    text = h('span', { class: 'st-sub', role: 'status' });
  const button = primary(onClose, ['Sign last print', 'Reset proofs'], () => {
    done = !done;
    show(true);
  });
  host.replaceChildren(stamp, count, text, button);
  function show(change) {
    host.toggleAttribute('data-done', done);
    number(count, done ? '25 / 25' : '24 / 25');
    text.textContent = done ? 'Every print is signed' : 'One print left to sign';
    button.say(done ? 'Reset proofs' : 'Sign last print');
    if (!change) return;
    if (done && !still.matches) {
      pop(badge, 0.45);
      rays.forEach((el, i) =>
        el.animate(
          [
            { transform: 'translateY(-30px) scale(.1)', opacity: 0 },
            { transform: 'translateY(-' + (i % 2 ? 78 : 70) + 'px) scale(1.2)', opacity: 1, offset: 0.52 },
            { transform: 'translateY(-57px)', opacity: 1 },
          ],
          { duration: T(580), delay: T((i % 3) * 28), easing: 'ease-out' },
        ),
      );
    } else rays.forEach((el) => el.getAnimations().forEach((a) => a.cancel()));
    emit({ done, count: done ? 25 : 24 });
  }
  show(false);
  return { destroy: dispose };
}
