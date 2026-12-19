import { actionKey } from '../studio-action.js';
import { gesture } from '../gesture.js';
import { h, run, Spring, still } from '../../pieces/core.js';
import { key, choices, mark } from '../specimen.js';

export const id = 'wire-shape',
  name = 'Wire shape',
  about = 'Draw in 3D';
export const use =
  'Drag the drawing to turn it. Switch forms to bend the same rings into a new shape. Save the view as a transparent SVG.';
export const keys = [
  ['Arrows', 'Turn the drawing'],
  ['Shift + arrows', 'Turn by one degree'],
  ['Enter or Space', 'Turn a quarter turn'],
  ['Home', 'Reset the angle'],
];
export const settings = (t) => [
  t.E(
    'form',
    'Form',
    'globe',
    [
      ['globe', 'Globe'],
      ['bloom', 'Bloom'],
      ['coil', 'Coil'],
    ],
    'Start with a different arrangement of rings.',
  ),
  t.E(
    'density',
    'Rings',
    '48',
    [
      ['24', '24'],
      ['48', '48'],
      ['72', '72'],
    ],
    'Choose the number of lines.',
  ),
  t.B('paper', 'On paper', false, 'Use dark ink on a pale sheet.'),
];
export const variants = [
  ['Fine globe', { density: 72, y: 0, x: 18 }],
  ['Folded petals', { form: 'bloom', paper: true, density: 24 }],
  ['Coil on edge', { form: 'coil', x: 65, y: 32 }],
];
export const connect = `const view = document.querySelector('#wire-shape');
mount(view, [], view.dataset);
view.addEventListener('wirechange', e => {
  saveView(e.detail);
});`;

const forms = ['Globe', 'Bloom', 'Coil'],
  rad = Math.PI / 180;
const svgNS = 'http://www.w3.org/2000/svg';
const { sin, cos } = Math;
// Each ring has a centre and two radius vectors. Interpolate in 3D before projecting.
function ring(form, t) {
  const a = t * Math.PI * 2,
    c = cos(a),
    s = sin(a);
  if (form === 0) return [0, 0, 0, cos(a / 2), 0, sin(a / 2), 0, 1, 0];
  if (form === 1) {
    const radius = 0.34 + 0.09 * cos(6 * a),
      offset = radius + 0.13;
    return [offset * c, offset * s, 0.06 * sin(6 * a), radius * c, radius * s, 0, -0.23 * s, 0.23 * c, 0.075];
  }
  return [0.615 * c, 0.615 * s, 0.16 * sin(a * 3), 0.36 * c, 0.36 * s, 0, 0, 0, 0.36];
}

function path(r, x, y) {
  const cx = cos(x),
    sx = sin(x),
    cy = cos(y),
    sy = sin(y);
  function project(i) {
    const a = r[i],
      b = r[i + 1],
      c = r[i + 2];
    return [a * cy + c * sy, b * cx - (c * cy - a * sy) * sx];
  }
  const [mx, my] = project(0),
    [ux, uy] = project(3),
    [vx, vy] = project(6);
  const point = (u, v) =>
    Math.round((mx + ux * u + vx * v) * 4100) / 10 + ' ' + Math.round((my + uy * u + vy * v) * 4100) / 10;
  const k = 0.55228475;
  return (
    'M' +
    point(1, 0) +
    'C' +
    point(1, k) +
    ' ' +
    point(k, 1) +
    ' ' +
    point(0, 1) +
    'S' +
    point(-1, k) +
    ' ' +
    point(-1, 0) +
    ' ' +
    point(-k, -1) +
    ' ' +
    point(0, -1) +
    ' ' +
    point(1, -k) +
    ' ' +
    point(1, 0) +
    'Z'
  );
}
export function mount(host, _pictures, options = {}) {
  host.classList.add('xpui-wire');
  host.toggleAttribute('data-paper', String(options.paper) === 'true');
  const count = [24, 48, 72].includes(+options.density) ? +options.density : 48;
  let form = Math.max(
    0,
    forms.findIndex((f) => f.toLowerCase() === options.form),
  );
  const x = new Spring(options.x ?? -29, 16),
    y = new Spring(options.y ?? 23, 16),
    progress = new Spring(1, 12);
  const rings = () => Array.from({ length: count }, (_, i) => ring(form, i / count));
  let to = rings(),
    from = to,
    drag = null,
    dead = false,
    active = false;
  const drawing = document.createElementNS(svgNS, 'svg');
  drawing.setAttribute('viewBox', '-500 -500 1000 1000');
  drawing.setAttribute('fill', 'none');
  drawing.setAttribute('stroke', 'currentColor');
  drawing.setAttribute('stroke-width', count === 72 ? '2.7' : '3.6');
  drawing.setAttribute('aria-hidden', 'true');
  const lines = document.createElementNS(svgNS, 'path');
  drawing.append(lines);
  const angle = h('span', { class: 'xpui-wire-angle' });
  const stage = h(
    'button',
    { class: 'xpui-wire-stage', type: 'button' },
    drawing,
    angle,
    ' ',
    h('span', { class: 'xpui-wire-total' }, count + ' rings'),
    ' ',
    h('span', { class: 'xpui-wire-guide' }, 'Drag to turn'),
  );
  const modes = choices('Form', forms, choose);
  const reset = key('Reset angle', [mark('M4 5v6h6M5 11a8 8 0 1 1 2 7'), 'Reset'], home);
  const save = actionKey('Save SVG', [mark('M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4'), 'Save SVG'], download, {
    done: 'Saved',
  });
  host.replaceChildren(stage, modes.row, h('div', { class: 'xpui-tool-row' }, reset, save));
  function current() {
    const t = progress.x;
    return t === 1 ? to : to.map((r, i) => r.map((v, j) => from[i][j] + (v - from[i][j]) * t));
  }
  function draw() {
    lines.setAttribute(
      'd',
      current()
        .map((r) => path(r, x.x * rad, y.x * rad))
        .join(''),
    );
    const degrees = (n) => (((Math.round(n) % 360) + 360) % 360) + '°';
    angle.textContent = degrees(y.x) + ' / ' + degrees(x.x);
    stage.setAttribute(
      'aria-label',
      forms[form] + ', ' + angle.textContent + ' ' + count + ' rings Drag to turn. Use arrows to rotate.',
    );
  }
  function notify() {
    host.dispatchEvent(
      new CustomEvent('wirechange', {
        bubbles: true,
        detail: { form: forms[form].toLowerCase(), x: x.to, y: y.to, density: count },
      }),
    );
  }
  function tick(dt) {
    if (dead) return false;
    const changing = [x, y, progress].map((s) => s.step(dt)).some(Boolean);
    draw();
    return (active = changing);
  }
  function move() {
    notify();
    if (still.matches) {
      tick(0);
      return;
    }
    if (!active) {
      active = true;
      run(tick);
    }
  }
  function choose(i) {
    if (form === i) return;
    from = current();
    form = i;
    to = rings();
    progress.set(0);
    progress.to = 1;
    modes.show(i);
    move();
  }
  function home() {
    x.to = -29;
    y.to = 23;
    move();
  }
  stage.addEventListener('keydown', (e) => {
    if (e.key === 'Home') {
      e.preventDefault();
      home();
      return;
    }
    const d = e.shiftKey ? 1 : 15;
    const turns = { ArrowRight: [0, d], ArrowLeft: [0, -d], ArrowUp: [d, 0], ArrowDown: [-d, 0] };
    if (!turns[e.key]) return;
    e.preventDefault();
    const [dx, dy] = turns[e.key];
    x.to += dx;
    y.to += dy;
    move();
  });
  stage.addEventListener('pointerdown', (e) => {
    if (drag || !e.isPrimary || e.button !== 0) return;
    stage.setPointerCapture(e.pointerId);
    drag = {
      id: e.pointerId,
      left: e.clientX,
      top: e.clientY,
      x: x.x,
      y: y.x,
      scale: 185 / stage.offsetWidth,
      intent: gesture(e),
    };
  });
  stage.addEventListener('pointermove', (e) => {
    if (e.pointerId !== drag?.id) return;
    const dx = e.clientX - drag.left,
      dy = e.clientY - drag.top;
    if (!drag.intent.move(e)) return;
    x.set(drag.x - dy * drag.scale);
    y.set(drag.y + dx * drag.scale);
    draw();
  });
  function end(e) {
    if (e.pointerId !== drag?.id) return;
    if (e.type !== 'pointerup' || (!drag.intent.moved && !drag.intent.tap)) {
      if (drag.intent.moved) {
        x.set(drag.x);
        y.set(drag.y);
        draw();
      }
      drag = null;
      return;
    }
    if (drag.intent.tap) y.to += 90;
    drag = null;
    move();
  }
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
    stage.addEventListener(event, end);
  stage.addEventListener('click', (e) => {
    if (e.detail === 0) {
      y.to += 90;
      move();
    }
  });
  function download() {
    const svg = drawing.cloneNode(true);
    svg.setAttribute('stroke', getComputedStyle(drawing).color);
    svg.removeAttribute('aria-hidden');
    const data = new XMLSerializer().serializeToString(svg);
    const url = URL.createObjectURL(new Blob([data], { type: 'image/svg+xml' }));
    h('a', { href: url, download: 'wire-' + forms[form].toLowerCase() + '.svg' }).click();
    save.motion.done();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  modes.show(form);
  draw();
  return {
    destroy() {
      save.destroy();
      dead = true;
    },
  };
}
