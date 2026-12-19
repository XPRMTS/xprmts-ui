import { h, clamp } from '../../pieces/core.js';
import { key, arrow } from '../specimen.js';
import { studio, select } from '../studio.js';

export const id = 'leaning-letters',
  name = 'Leaning letters',
  about = 'Bend type';
export const use =
  'Supply a short title. Slide across the letters to pull them toward you. Tap Center to straighten them. The arrows below work without a pointer.';
export const keys = [
  ['Left and Right', 'Move the focus'],
  ['Home and End', 'Move to either edge'],
];
export const settings = (t) => [
  select(t, 'word', 'Type', 'wave', ['Wave', 'Flux', 'Lift'], 'Choose a four-letter word.'),
  t.B('mirror', 'Push away', false, 'Reverse the direction of the letters.'),
];
export const variants = [
  ['Left pull', { start: 0 }],
  ['Centered', { word: 'lift', flat: true }],
  ['Push away', { start: 76, mirror: true, word: 'flux' }],
];
export const connect = `const demo = document.querySelector('#leaning-letters');
mount(demo, [], demo.dataset);
demo.addEventListener('leanchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'leanchange');
  const word = Array.from((options.title || options.word || 'wave').toUpperCase())
    .slice(0, 12)
    .join('');
  const letters = [...word].map((l) => h('span', {}, l));
  const plate = h(
    'div',
    {
      class: 'lean-plate',
      role: 'slider',
      tabindex: 0,
      'aria-label': word + ' focus',
      'aria-valuemin': 0,
      'aria-valuemax': 100,
    },
    letters,
    h('i'),
  );
  plate.style.setProperty('--letter-size', Math.min(23, 79 / [...word].length) + 'cqi');
  let x = options.start ?? 65;
  function move(d) {
    draw(clamp(x + d * 10, 0, 100));
  }
  function draw(v, flat = false, send = true) {
    x = Math.round(v);
    plate.setAttribute('aria-valuenow', x);
    plate.style.setProperty('--x', x + '%');
    letters.forEach((l, i) => {
      const dx = x / 100 - (i + 0.5) / letters.length;
      const force = flat ? 0 : Math.max(0, 1 - 2.5 * Math.abs(dx));
      const a = (String(options.mirror) === 'true' ? -1 : 1) * clamp(dx * 28, -10, 10);
      l.style.transform = flat ? 'none' : 'skewX(' + -a + 'deg) scaleY(' + (1 + 0.64 * force) + ')';
      l.style.color = force > 0.63 ? 'var(--link)' : 'var(--text)';
    });
    if (send) emit({ position: x });
  }
  plate.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' && !e.buttons) return;
    const b = plate.getBoundingClientRect();
    draw(clamp((100 * (e.clientX - b.left)) / b.width, 0, 100));
  });
  plate.addEventListener('pointerdown', (e) => {
    const b = plate.getBoundingClientRect();
    draw(clamp((100 * (e.clientX - b.left)) / b.width, 0, 100));
  });
  plate.addEventListener('keydown', (e) => {
    const to = { ArrowLeft: x - 5, ArrowRight: x + 5, Home: 0, End: 100 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    draw(clamp(to, 0, 100));
  });
  host.replaceChildren(
    plate,
    h(
      'div',
      { class: 'xpui-tool-row' },
      arrow('Pull left', -1, move),
      key('Center', 'Center', () => draw(50, true)),
      arrow('Pull right', 1, move),
    ),
  );
  draw(x, options.flat, false);
  return { destroy: dispose };
}
