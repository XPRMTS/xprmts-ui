import { h, clamp } from '../../pieces/core.js';
import { choices, key, mark } from '../specimen.js';

export const id = 'loupe',
  name = 'Loupe',
  about = 'Look closer at a print';
export const use =
  'Move over the print or drag the lens. Tap the print to place it. Switch off the lens to compare the same spot at full size.';
export const keys = [
  ['Arrows', 'Move the lens'],
  ['Shift + arrows', 'Move in larger steps'],
  ['Home', 'Center the lens'],
  ['Space or Enter', 'Show or hide the lens'],
];
export const settings = (t) => [
  t.E(
    'art',
    'Print',
    '1',
    [
      ['1', 'Limen'],
      ['0', 'Flux'],
      ['2', 'Severance'],
      ['3', 'Passage'],
    ],
    'Choose the work to examine.',
  ),
  t.E(
    'zoom',
    'Magnification',
    '3',
    [
      ['2', '2×'],
      ['3', '3×'],
      ['5', '5×'],
    ],
    'Start at this magnification.',
  ),
  t.B('wide', 'Wide lens', false, 'See more of the print through the glass.'),
];
export const variants = [
  ['Original', { art: 3, off: true }],
  ['Fine detail', { art: 0, x: 0.65, y: 0.35, zoom: 5 }],
  ['Wide lens', { art: 2, wide: true, zoom: 2 }],
];
export const connect = `const loupe = document.querySelector('#loupe');
mount(loupe, pictures, loupe.dataset);
loupe.addEventListener('inspectprint', e => {
  rememberDetail(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const work = pictures[options.art ?? 1] ?? pictures[0];
  const scales = [2, 3, 5];
  let zoom = scales.find((v) => v === Number(options.zoom)) ?? 3;
  const wide = String(options.wide) === 'true';
  let x = options.x ?? (work === pictures[1] ? 0.61 : 0.5),
    y = options.y ?? (work === pictures[1] ? 0.185 : 0.5);
  let active = !options.off,
    drag = null;
  host.classList.add('xpui-loupe');
  host.toggleAttribute('data-wide', wide);
  const image = () => h('img', { src: work.src, alt: '', draggable: 'false' });
  const detail = image();
  const lens = h(
    'span',
    { class: 'xpui-loupe-glass' },
    h('span', { class: 'xpui-loupe-view' }, detail),
    h('span', { class: 'xpui-loupe-rim' }),
  );
  const plane = h(
    'button',
    {
      type: 'button',
      class: 'xpui-loupe-plane',
      'aria-label': 'Magnifier on ' + work.name + '. Use arrows to move.',
    },
    image(),
    lens,
  );
  const name = h('strong', { title: work.name }, work.name);
  const label = h('span');
  const toggle = key(null, [mark('M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6'), label], () =>
    show(!active),
  );
  const levels = choices(
    'Magnification',
    scales.map((n) => n + '×'),
    (i) => {
      zoom = scales[i];
      show(true);
    },
  );
  host.replaceChildren(
    plane,
    h('div', { class: 'xpui-tool-row xpui-loupe-title' }, name, toggle),
    levels.row,
  );
  function paint() {
    // Both images fill identical boxes. Scaling about the inspected pixel keeps it stationary.
    const radius = wide ? 0.31 : 0.21;
    const cx = clamp(x, radius + 0.02, 0.98 - radius);
    const cy = clamp(y, (radius + 0.02) * 0.8, 1 - (radius + 0.02) * 0.8);
    const px = cx * 100 + '%',
      py = cy * 100 + '%';
    lens.style.transform = 'translate(' + px + ',' + py + ')';
    detail.style.transformOrigin = x * 100 + '% ' + y * 100 + '%';
    detail.style.translate = '-' + px + ' -' + py;
    detail.style.scale = zoom;
  }
  function report() {
    host.dispatchEvent(new CustomEvent('inspectprint', { bubbles: true, detail: { x, y, zoom, active } }));
  }
  function show(on, emit = true) {
    active = on;
    label.textContent = active ? 'Lens on' : 'Lens off';
    for (const button of [toggle, plane]) button.setAttribute('aria-pressed', String(on));
    levels.show(scales.indexOf(zoom));
    paint();
    if (emit) report();
  }
  function move(e) {
    const b = plane.getBoundingClientRect();
    x = clamp((e.clientX - b.left) / b.width, 0, 1);
    y = clamp((e.clientY - b.top) / b.height, 0, 1);
    paint();
  }
  plane.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    drag = e.pointerId;
    plane.setPointerCapture(drag);
    if (!active) show(true, false);
    plane.toggleAttribute('data-held', true);
    move(e);
  };
  plane.onpointermove = (e) => {
    if (e.pointerId === drag || (e.pointerType === 'mouse' && active && drag === null)) move(e);
  };
  plane.onpointerleave = (e) => {
    if (!drag && e.pointerType === 'mouse' && active) report();
  };
  plane.onlostpointercapture = (e) => {
    if (e.pointerId !== drag) return;
    drag = null;
    plane.removeAttribute('data-held');
    report();
  };
  plane.onclick = (e) => {
    if (!e.detail) show(!active);
  };
  plane.onkeydown = (e) => {
    const delta = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
      Home: [0, 0],
    }[e.key];
    if (!delta) return;
    e.preventDefault();
    const step = e.shiftKey ? 0.12 : 0.02;
    x = e.key === 'Home' ? 0.5 : clamp(x + delta[0] * step, 0, 1);
    y = e.key === 'Home' ? 0.5 : clamp(y + delta[1] * step, 0, 1);
    show(true);
  };
  show(active, false);
}
