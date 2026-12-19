import { gesture } from '../gesture.js';
import { h, clamp, Spring, run, still } from '../../pieces/core.js';
import { choices, arrow, mark } from '../specimen.js';

export const id = 'print-in-the-light',
  name = 'Print in the light',
  about = 'Compare finishes';
export const use =
  'Move the pointer over the print or drag across it. Switch finishes without moving the light to see how the same details catch it. Tap the print to sweep from side to side.';
export const keys = [
  ['Arrows', 'Move the light'],
  ['Space or Enter', 'Sweep across the print'],
  ['Home', 'Return to the first angle'],
];
export const settings = (t) => [
  t.E(
    'work',
    'Print',
    '3',
    [
      ['0', 'Flux'],
      ['1', 'Limen'],
      ['2', 'Severance'],
      ['3', 'Passage'],
    ],
    'Choose the starting print.',
  ),
  t.E(
    'finish',
    'Surface',
    'foil',
    [
      ['matte', 'Matte'],
      ['gloss', 'Gloss'],
      ['foil', 'Foil'],
    ],
    'Preview a paper finish.',
  ),
  t.B('flat', 'Keep flat', false, 'Change the reflection without tilting the print.'),
];
export const variants = [
  ['Soft matte', { work: 0, finish: 'matte', flat: true }],
  ['Gloss in the sun', { work: 1, finish: 'gloss', x: 0.57, y: 0.22 }],
  ['Foil at dusk', { work: 2, x: 0.24, y: 0.61 }],
];
export const connect = `const stage = document.querySelector('#print-in-the-light');
mount(stage, pictures, stage.dataset);
stage.addEventListener('finishchange', e => {
  chooseFinish(e.detail.print, e.detail.finish);
});`;
const finishes = ['Matte', 'Gloss', 'Foil'];
export function mount(host, pictures, options = {}) {
  host.classList.add('xpui-shine');
  const flat = String(options.flat) === 'true';
  let index = pictures[options.work] ? Number(options.work) : pictures.length - 1;
  let finish = finishes.findIndex((f) => f.toLowerCase() === options.finish);
  if (finish < 0) finish = 2;
  let dead = false,
    moving = false,
    drag = null;
  const x = new Spring(options.x ?? 0.68, 20),
    y = new Spring(options.y ?? 0.26, 20);
  const images = pictures.map((pic) => h('img', { src: pic.src, alt: pic.alt, draggable: 'false' }));
  const paper = h(
    'span',
    { class: 'xpui-shine-paper' },
    images,
    h('span', { class: 'xpui-shine-foil' }),
    h('span', { class: 'xpui-shine-glare' }),
  );
  const marker = h(
    'span',
    { class: 'xpui-shine-lamp', 'aria-hidden': true },
    mark('M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2M8 12a4 4 0 1 1 8 0 4 4 0 0 1-8 0'),
  );
  const wall = h(
    'button',
    { class: 'xpui-shine-wall', type: 'button' },
    paper,
    marker,
    h('span', { class: 'xpui-shine-tip' }, 'Move the light'),
  );
  const title = h('strong', {}, ''),
    page = h('span');
  const credit = h('div', { class: 'xpui-shine-credit', role: 'status' }, title, page);
  function change(delta) {
    index = (index + delta + pictures.length) % pictures.length;
    sync(true);
  }
  const nav = h(
    'div',
    { class: 'xpui-tool-row' },
    arrow('Previous print', -1, change),
    credit,
    arrow('Next print', 1, change),
  );
  const surface = choices('Paper finish', finishes, (i) => {
    finish = i;
    sync(true);
  });
  host.replaceChildren(wall, nav, surface.row);
  function sync(emit) {
    surface.show(finish);
    host.dataset.finish = finishes[finish].toLowerCase();
    const current = pictures[index];
    images.forEach((el, i) => el.toggleAttribute('data-active', index === i));
    title.textContent = current.title;
    page.textContent = String(index + 1).padStart(2, '0') + ' / ' + String(pictures.length).padStart(2, '0');
    paper.toggleAttribute('data-wide', current.width / current.height >= 0.93);
    paper.style.aspectRatio = current.width + ' / ' + current.height;
    wall.setAttribute('aria-label', 'Move the light over ' + current.name + '. Use arrow keys to adjust.');
    if (emit)
      host.dispatchEvent(
        new CustomEvent('finishchange', {
          bubbles: true,
          detail: { print: current.name, finish: host.dataset.finish },
        }),
      );
  }
  function draw() {
    const dx = 2 * x.x - 1,
      dy = 2 * y.x - 1;
    wall.style.setProperty('--lx', x.x * 100 + '%');
    wall.style.setProperty('--ly', y.x * 100 + '%');
    wall.style.setProperty('--streak', 50 + dx * 35 + dy * 16 + '%');
    wall.style.setProperty('--angle', 110 - dy * 17 + 'deg');
    wall.style.setProperty('--sx', -dx * 4 + 'cqi');
    wall.style.setProperty('--sy', 3 - dy * 3 + 'cqi');
    paper.style.transform =
      flat || still.matches ? 'none' : 'rotateY(' + -dx * 11 + 'deg) rotateX(' + dy * 10 + 'deg)';
  }
  function frame(dt) {
    if (dead) return false;
    const a = x.step(dt),
      b = y.step(dt);
    draw();
    moving = a || b;
    return moving;
  }
  function move(a, b, w = 20) {
    x.to = clamp(a, 0, 1);
    y.to = clamp(b, 0, 1);
    x.w = y.w = w;
    if (still.matches) frame(0);
    else if (!moving) {
      moving = true;
      run(frame);
    }
  }
  function aim(e) {
    const r = wall.getBoundingClientRect();
    move((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
  }
  function sweep() {
    move(x.to >= 0.5 ? 0.08 : 0.92, y.to >= 0.5 ? 0.25 : 0.75, 8);
  }
  wall.addEventListener('keydown', (e) => {
    const steps = { ArrowRight: [0.1, 0], ArrowLeft: [-0.1, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] };
    if (e.key === 'Home') {
      e.preventDefault();
      move(0.68, 0.26);
      return;
    }
    if (!steps[e.key]) return;
    e.preventDefault();
    const [a, b] = steps[e.key];
    move(x.to + a, y.to + b);
  });
  wall.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0 || drag) return;
    wall.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, intent: gesture(e, paper), start: [x.to, y.to] };
  });
  wall.addEventListener('pointermove', (e) => {
    if (drag) {
      if (e.pointerId !== drag.id) return;
      if (!drag.intent.move(e)) return;
    } else if (e.pointerType !== 'mouse' || still.matches) return;
    aim(e);
  });
  function finishDrag(e) {
    if (drag?.id !== e.pointerId) return;
    if (e.type === 'pointerup' && drag.intent.tap) sweep();
    else if (e.type !== 'pointerup' && drag.intent.moved) move(...drag.start);
    drag = null;
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    wall.addEventListener(type, finishDrag);
  wall.addEventListener('click', (e) => {
    if (e.detail === 0) sweep();
  });
  sync(false);
  draw();
  return {
    destroy() {
      dead = true;
    },
  };
}
