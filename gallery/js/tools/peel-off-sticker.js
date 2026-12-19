import { h, Spring, run, still, clamp } from '../../pieces/core.js';
import { mark } from '../specimen.js';

export const id = 'peel-off-sticker',
  name = 'Peel-off sticker',
  about = 'Lift the seal';
export const use =
  'Pull the foil seal to the right or tap it to see the edition number. Pull back to cancel. Press again to put the seal back.';
export const keys = [
  ['Space or Enter', 'Peel or reseal'],
  ['Right and left', 'Open or close'],
  ['Escape', 'Cancel a pull'],
];
export const settings = (t) => [
  t.E(
    'stock',
    'Finish',
    'foil',
    [
      ['foil', 'Foil'],
      ['paper', 'Ivory'],
      ['ink', 'Ink'],
    ],
    'Choose the sticker material.',
  ),
  t.E(
    'work',
    'Series',
    '0',
    [
      ['0', 'Flux'],
      ['1', 'Limen'],
      ['2', 'Severance'],
      ['3', 'Passage'],
    ],
    'Choose the signed print.',
  ),
  t.B('peeled', 'Open', false, 'Start with the edition in view.'),
];
export const variants = [
  ['Silver seal', { work: 3 }],
  ['Half lifted', { work: 1, stock: 'paper', progress: 0.42 }],
  ['Under the seal', { work: 2, peeled: true }],
];
export const connect = `const seal = document.querySelector('#peel-off-sticker');
mount(seal, pictures, seal.dataset);
seal.addEventListener('peelchange', e => {
  showEdition(e.detail.open, e.detail.number);
});`;

// A single guilloche engraved around the center of the seal.
const engraving = Array.from(
  { length: 44 },
  (_, i) => '<ellipse cx="50" cy="50" rx="23" ry="10" transform="rotate(' + (i * 180) / 44 + ' 50 50)"/>',
).join('');
const stamp =
  '<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width=".5"><circle cx="50" cy="50" r="46"/><circle cx="50" cy="50" r="42" stroke-dasharray=".45 2.3" stroke-width="2"/>' +
  engraving +
  '</svg>';

export function mount(host, pictures, options = {}) {
  const work = pictures[options.work ?? 0] ?? pictures[0];
  const number = options.number ?? [7, 14, 18, 3][options.work ?? 0] ?? 1;
  let open = String(options.peeled) === 'true',
    drag,
    running = false,
    dead = false;
  const rest = 0.056;
  const spring = new Spring(open ? 1 : (options.progress ?? rest), 17);
  host.classList.add('xpui-seal');
  host.dataset.stock = options.stock ?? 'foil';
  const print = h('img', { src: work.src, alt: work.alt });
  const title = h(
    'span',
    { class: 'xpui-seal-title' },
    h('strong', {}, work.title),
    h('span', {}, work.name),
  );
  const numberText = 'Edition ' + number + ' of 25';
  const edition = h(
    'span',
    { class: 'xpui-seal-edition', 'aria-hidden': true },
    'Edition',
    h('b', {}, String(number).padStart(2, '0')),
    'of 25',
  );
  const face = h(
    'span',
    { class: 'xpui-seal-face' },
    h('i', { html: stamp }),
    h('b', {}, 'XPRMTS'),
    ' ',
    h('span', {}, 'Peel', mark('M3 12h17m-6-6 6 6-6 6')),
  );
  const back = h('span', { class: 'xpui-seal-back' });
  const wheel = h('span', { class: 'xpui-seal-wheel', 'aria-hidden': true }, face, back);
  const action = h('button', { class: 'xpui-seal-action', type: 'button' }, wheel);
  const hint = h(
    'button',
    {
      class: 'xpui-seal-hint',
      type: 'button',
      onclick: () => {
        action.focus({ preventScroll: true });
        set(false);
      },
    },
    mark('M4 10a8 8 0 1 1 2 8M4 4v6h6'),
    'Reseal',
  );
  const status = h('span', { class: 'ec-sr', role: 'status' });
  host.replaceChildren(print, title, edition, action, hint, status);
  function paint() {
    const f = clamp(spring.x, 0, 1);
    // Reflect the lifted segment across the crease. Both circles meet at x=f.
    face.style.clipPath = 'inset(0 0 0 ' + f * 100 + '%)';
    back.style.transform = 'translateX(' + (2 * f - 1) * 100 + '%)';
    back.style.clipPath = 'inset(0 0 0 ' + (1 - f) * 100 + '%)';
    back.style.setProperty('--crease', (1 - f) * 100 + '%');
    wheel.style.opacity = clamp((1 - f) * 4, 0, 1);
    wheel.style.setProperty('--flit', f * 170 + '%');
    wheel.style.setProperty('--lift', Math.sin(Math.PI * f) * 14 + 'px');
  }
  function settle(target) {
    spring.to = target;
    if (still.matches) {
      spring.set(target);
      paint();
      return;
    }
    if (running) return;
    running = true;
    run((dt) => {
      if (dead || drag) {
        running = false;
        return false;
      }
      running = spring.step(dt);
      paint();
      return running;
    });
  }
  function set(next, initial = false) {
    const changed = open !== next;
    open = next;
    host.toggleAttribute('data-open', open);
    hint.inert = !open;
    action.setAttribute('aria-label', open ? numberText + '. Reseal' : 'XPRMTS Peel to reveal edition');
    action.setAttribute('aria-expanded', String(open));
    if (initial) return;
    settle(open ? 1 : rest);
    if (changed) {
      status.textContent = open ? numberText : 'Sealed';
      host.dispatchEvent(new CustomEvent('peelchange', { bubbles: true, detail: { number, open } }));
    }
  }
  function finish(cancel) {
    const g = drag;
    if (!g) return;
    drag = null;
    action.removeAttribute('data-held');
    if (action.hasPointerCapture(g.id)) action.releasePointerCapture(g.id);
    if (cancel) set(open);
    else set(g.moved ? spring.x > 0.48 : !open);
  }
  action.onpointerenter = (e) => {
    if (e.pointerType === 'mouse' && !drag && !open && !still.matches && spring.to === rest) settle(0.145);
  };
  action.onpointerleave = () => {
    if (!drag && !open && spring.to === 0.145) settle(rest);
  };
  action.onpointerdown = (e) => {
    if (drag || !e.isPrimary || e.button !== 0) return;
    drag = { id: e.pointerId, x: e.clientX, width: action.getBoundingClientRect().width, from: spring.x };
    action.setPointerCapture(e.pointerId);
    action.setAttribute('data-held', '');
  };
  action.onpointermove = (e) => {
    if (e.pointerId !== drag?.id) return;
    const dx = e.clientX - drag.x;
    if (Math.abs(dx) > 4) drag.moved = true;
    if (!drag.moved) return;
    spring.set(clamp(drag.from + dx / drag.width, 0, 1));
    paint();
  };
  action.onpointerup = (e) => {
    if (e.pointerId === drag?.id) finish(false);
  };
  action.onlostpointercapture = (e) => {
    if (e.pointerId === drag?.id) finish(true);
  };
  action.onkeydown = (e) => {
    if (e.key === 'Escape' && drag) {
      e.stopPropagation();
      finish(true);
    }
    if (e.repeat && ['Enter', ' '].includes(e.key)) e.preventDefault();
    if (!drag && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
      set(e.key === 'ArrowRight');
    }
  };
  action.onclick = (e) => {
    if (e.detail === 0 && !drag) set(!open);
  };
  set(open, true);
  paint();
  return {
    destroy() {
      dead = true;
    },
  };
}
