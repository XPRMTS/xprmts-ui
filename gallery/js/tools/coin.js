import { action as primary } from '../studio-action.js';
import { h, still, T } from '../../pieces/core.js';
import { key, mark } from '../specimen.js';
import { studio, select } from '../studio.js';

export const id = 'coin',
  name = 'Coin',
  about = 'Turn a token';
export const use =
  'Move over the metal to catch the light. Flip the token to see the edition number on its reverse.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'metal', 'Metal', 'gold', ['Gold', 'Silver', 'Copper'], 'Choose a finish.'),
  t.B('back', 'Reverse', false, 'Show the edition number first.'),
];
export const variants = [
  ['Copper', { metal: 'copper' }],
  ['Silver', { metal: 'silver' }],
  ['Reverse', { back: true }],
];
export const connect = `const demo = document.querySelector('#coin');
mount(demo, [], demo.dataset);
demo.addEventListener('coinflip', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'coinflip');
  const metal = options.metal ?? 'gold';
  let back = String(options.back) === 'true';
  const filigree = Array.from(
    { length: 24 },
    (_, i) => '<ellipse cx="100" cy="100" rx="73" ry="44" transform="rotate(' + i * 7.5 + ' 100 100)"/>',
  ).join('');
  const engrave = h('span', {
    class: 'mint',
    'aria-hidden': true,
    html:
      '<svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="94"/><circle class="edge" cx="100" cy="100" r="86"/><circle cx="100" cy="100" r="78"/>' +
      filigree +
      '</svg>',
  });
  const face = h('strong', {}),
    token = h('span', { class: 'token' }, engrave, face);
  const field = key('Flip token', token, flip, 'coin-box');
  field.dataset.metal = metal;
  const state = h('strong', { role: 'status' });
  const button = primary(onClose, ['Flip'], flip);
  function flip() {
    back = !back;
    show();
    emit({ side: state.textContent, metal });
    if (!still.matches) {
      token.getAnimations().forEach((a) => a.cancel());
      token.animate(
        [
          { transform: 'rotateY(-90deg)' },
          { transform: 'rotateY(9deg)', offset: 0.72 },
          { transform: 'rotateY(0deg)' },
        ],
        { duration: T(420), easing: 'ease-out' },
      );
    }
  }
  function show() {
    face.textContent = back ? '07' : '✦';
    state.textContent = back ? 'Edition 07' : 'Studio mark';
    token.classList.toggle('reverse', back);
  }
  field.onpointermove = (e) => {
    const r = field.getBoundingClientRect(),
      x = (e.clientX - r.left) / r.width - 0.5,
      y = (e.clientY - r.top) / r.height - 0.5;
    token.style.setProperty('--shine', 50 + x * 78 + '%');
    if (!still.matches) token.style.rotate = -y + ' ' + x + ' 0 22deg';
  };
  field.onpointerleave = () => {
    token.style.rotate = '';
    token.style.removeProperty('--shine');
  };
  host.replaceChildren(field, h('div', { class: 'xpui-tool-row' }, state, button));
  show();
  return { destroy: dispose };
}
