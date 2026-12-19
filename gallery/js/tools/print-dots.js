import { actionKey } from '../studio-action.js';
import { gesture } from '../gesture.js';
import { h } from '../../pieces/core.js';
import { focusFrame, key, choices, mark } from '../specimen.js';
import { counts } from '../charts/counts.js';
import { wire, screenDots, vector } from '../halftone.js';

export const id = 'print-dots',
  name = 'Print dots',
  about = 'Make a halftone';
export const use =
  'Drag to turn the form. Choose how many dots fit across the print. Flip the ink and paper or save your exact view as a vector file.';
export const keys = [
  ['Arrows', 'Turn the form'],
  ['Shift + arrows', 'Turn a quarter turn'],
  ['Home', 'Restore the angle'],
  ['Arrows on the slider', 'Add or remove a column'],
];
export const settings = (t) => [
  t.E(
    'stock',
    'Paper',
    'night',
    [
      ['night', 'Black'],
      ['cream', 'Ivory'],
      ['bright', 'Color'],
    ],
    'Choose the ink and paper.',
  ),
  t.E(
    'density',
    'Dots across',
    '48',
    [
      ['28', '28'],
      ['48', '48'],
      ['72', '72'],
    ],
    'Start with fine or coarse dots.',
  ),
];
export const variants = [
  ['Coarse', { stock: 'bright', density: 28, shape: 'loop' }],
  ['On ivory', { stock: 'cream', density: 52, shape: 'coil' }],
  ['Fine', { density: 84, yaw: 0.6, pitch: -0.4 }],
];
export const connect = `const dots = document.querySelector('#print-dots');
const print = mount(dots, [], dots.dataset);
dots.addEventListener('printchange', () => {
  const svg = print.toSVG();
  updateProof(svg);
});`;
const kinds = ['knot', 'loop', 'coil'];
export function mount(host, _pictures, options = {}) {
  host.classList.add('xpui-dots');
  host.dataset.stock = options.stock || 'night';
  let active = Math.max(0, kinds.indexOf(options.shape)),
    columns = Number(options.density) || 48;
  let path = wire(kinds[active]),
    points = [],
    yaw = options.yaw || 0,
    pitch = options.pitch || 0;
  let drag, frame;
  const numbers = counts();
  const choice = choices('Form', ['Knot', 'Loop', 'Coil'], (i) => {
    if (i === active) return;
    active = i;
    choice.show(i);
    path = wire(kinds[i]);
    home();
  });
  const canvas = h('canvas', {
    tabindex: 0,
    role: 'group',
    width: 768,
    height: 768,
    'aria-label': 'Halftone. Drag or use arrows to turn.',
  });
  const hint = h(
    'span',
    { class: 'xpui-dots-hint', 'aria-hidden': true },
    mark('M2 12h20M6 8l-4 4 4 4m12-8 4 4-4 4'),
    'Drag to turn',
  );
  const plate = h('div', { class: 'xpui-dots-plate' }, canvas, hint);
  focusFrame(canvas, plate);
  const scale = h('input', {
    type: 'range',
    min: 20,
    max: 88,
    step: 1,
    value: columns,
    'aria-label': 'Dots across',
  });
  const value = h('span', { class: 'xpui-dots-value', 'aria-hidden': true });
  const row = h('div', { class: 'xpui-tool-row' }, h('span', {}, 'Dots across'), scale, value);
  const flip = key(
    'Swap ink and paper',
    mark('M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20ZM12 2v20M9 3v18M6 4v16M3 8v8'),
    () => {
      host.toggleAttribute('data-swap');
      flip.setAttribute('aria-pressed', host.hasAttribute('data-swap'));
      draw();
    },
    'sample-arrow',
  );
  flip.setAttribute('aria-pressed', 'false');
  flip.title = 'Swap ink and paper';
  const reset = key('Reset angle', mark('M4 4v6h6M4 10a8 8 0 1 1 1 7'), home, 'sample-arrow');
  reset.title = 'Reset angle';
  const save = actionKey(
    'Save SVG',
    [mark('M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4'), 'Save SVG'],
    () => {
      const blob = new Blob([toSVG()], { type: 'image/svg+xml' });
      const url = URL.createObjectURL(blob);
      h('a', { href: url, download: kinds[active] + '-' + columns + '.svg' }).click();
      save.motion.done();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    },
    { done: 'Saved' },
  );
  host.replaceChildren(choice.row, plate, row, h('div', { class: 'xpui-tool-row' }, flip, reset, save));
  function draw(emit = true) {
    cancelAnimationFrame(frame);
    points = screenDots(path, columns, yaw, pitch);
    const ctx = canvas.getContext('2d');
    const unit = canvas.width / columns;
    ctx.setTransform(unit, 0, 0, unit, 0, 0);
    ctx.clearRect(0, 0, columns, columns);
    ctx.beginPath();
    for (const [x, y, r] of points) {
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, Math.PI * 2);
    }
    ctx.fillStyle = getComputedStyle(plate).color;
    ctx.fill();
    canvas.setAttribute('aria-description', kinds[active] + ', ' + points.length + ' dots');
    if (emit)
      host.dispatchEvent(
        new CustomEvent('printchange', {
          bubbles: true,
          detail: { columns, shape: kinds[active], yaw, pitch },
        }),
      );
  }
  function home() {
    yaw = options.yaw || 0;
    pitch = options.pitch || 0;
    draw();
  }
  function toSVG() {
    if (!points.length) draw(false);
    const style = getComputedStyle(plate);
    // Bake the theme into ordinary RGB so the vector also opens outside a browser.
    const reader = h('canvas', { width: 1, height: 1 }).getContext('2d');
    function hex(color) {
      reader.fillStyle = color;
      reader.fillRect(0, 0, 1, 1);
      return (
        '#' +
        Array.from(reader.getImageData(0, 0, 1, 1).data.slice(0, 3), (c) =>
          c.toString(16).padStart(2, '0'),
        ).join('')
      );
    }
    return vector(points, columns, hex(style.backgroundColor), hex(style.color));
  }
  scale.oninput = () => {
    columns = Number(scale.value);
    numbers.set(value, columns);
    draw();
  };
  canvas.onkeydown = (e) => {
    const step = e.shiftKey ? Math.PI / 2 : Math.PI / 24;
    const move = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[
      e.key
    ];
    if (!move && e.key !== 'Home') return;
    e.preventDefault();
    if (!move) home();
    else {
      yaw += move[0];
      pitch += move[1];
      draw();
    }
  };
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0 || drag) return;
    const rect = canvas.getBoundingClientRect();
    drag = {
      id: e.pointerId,
      intent: gesture(e),
      x: e.clientX,
      y: e.clientY,
      yaw,
      pitch,
      scale: Math.PI / rect.width,
    };
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (drag?.id !== e.pointerId || !drag.intent.move(e)) return;
    plate.toggleAttribute('data-held', true);
    yaw = drag.yaw + (e.clientX - drag.x) * drag.scale;
    pitch = drag.pitch - (e.clientY - drag.y) * drag.scale;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => draw());
  };
  canvas.onlostpointercapture =
    canvas.onpointercancel =
    canvas.onpointerup =
      (e) => {
        if (drag?.id !== e.pointerId) return;
        if (!drag.intent.moved) {
          drag = null;
          return;
        }
        cancelAnimationFrame(frame);
        if (e.type !== 'pointerup') {
          yaw = drag.yaw;
          pitch = drag.pitch;
        }
        drag = null;
        plate.removeAttribute('data-held');
        draw();
      };
  choice.show(active);
  numbers.set(value, columns);
  // The gallery mounts off the page. Resolve the ink after the first layout
  // and once per theme change. A stationary print has no animation loop.
  const observe = new ResizeObserver(() => draw(false));
  observe.observe(canvas);
  const theme = new MutationObserver(() => draw(false));
  theme.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-xpui-accent', 'data-xpui-ground', 'data-xpui-mode'],
  });
  return {
    toSVG,
    destroy() {
      save.destroy();
      observe.disconnect();
      theme.disconnect();
      cancelAnimationFrame(frame);
      numbers.destroy();
    },
  };
}
