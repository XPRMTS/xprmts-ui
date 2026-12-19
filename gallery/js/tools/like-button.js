import { h, still, T } from '../../pieces/core.js';
import { counterKey, mark, press } from '../specimen.js';
import { studio, photo, stack, icons, select } from '../studio.js';

export const id = 'like-button',
  name = 'Like button',
  about = 'Like a print';
export const use = 'Tap the heart or double-click the print. A second tap on the heart removes your like.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  t.B('liked', 'Already liked', false, 'Show a saved like.'),
  select(t, 'work', 'Print', 'flux', ['Flux', 'Limen', 'Passage'], 'Choose a print.'),
];
export const variants = [
  ['First like', { total: 0, liked: true, work: 'limen' }],
  ['One away', { total: 999, work: 'passage' }],
  ['Milestone', { total: 999, liked: true }],
];
export const connect = `const demo = document.querySelector('#like-button');
mount(demo, pictures, demo.dataset);
demo.addEventListener('likechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, number, pop, dispose } = studio(host, id, 'likechange');
  const work = pictures[{ limen: 1, passage: 3 }[options.work] ?? 0];
  let liked = String(options.liked) === 'true';
  const total = options.total ?? 127;
  const count = h('span'),
    heart = mark(icons.heart);
  const button = counterKey('Like print', [heart, count], () => update(!liked), 'like-action st-on');
  const burst = mark(icons.heart);
  const art = h('div', { class: 'st-cut', ondblclick: () => update(true) }, photo(work), burst);
  host.replaceChildren(art, h('div', { class: 'st-row' }, stack(work.name, work.title), button));
  function update(next, notify = true) {
    liked = next;
    press(button, liked);
    const n = total + Number(liked);
    number(count, n);
    if (!notify) return;
    pop(heart);
    if (liked && !still.matches) {
      burst.getAnimations().forEach((a) => a.cancel());
      burst.animate(
        [
          { opacity: 0, scale: 0.45 },
          { opacity: 1, scale: 1.1, offset: 0.35 },
          { opacity: 1, scale: 1, offset: 0.7 },
          { opacity: 0, scale: 0.95, translate: '0 -15px' },
        ],
        { duration: T(540), easing: 'ease-out' },
      );
    }
    emit({ liked, count: n });
  }
  update(liked, false);
  return { destroy: dispose };
}
