import { gesture } from './gesture.js';
// Shared behavior for the interactive studio examples. Everything stays local to one mount.
import { h, still, T, run } from '../pieces/core.js';
import { arrow } from './specimen.js';
import { counts } from './charts/counts.js';

export const photo = (pic, cls = '', alt = pic.alt) =>
  h('img', { class: cls, src: pic.src, alt, draggable: 'false' });
export const stack = (title, caption) =>
  h('span', { class: 'st-stack' }, h('strong', {}, title), h('span', {}, caption));
export const select = (t, id, label, initial, items, hint) =>
  t.E(
    id,
    label,
    initial,
    items.map((s) => [s.toLowerCase(), s]),
    hint,
  );
export const icons = {
  check: 'M4 12l5 5L20 6',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  close: 'M5 5l14 14M19 5 5 19',
  undo: 'M4 5v6h6M5 11a8 8 0 1 1 2 7',
  heart: 'M12 21C7 17 2 13 2 8.5A5.5 5.5 0 0 1 12 5a5.5 5.5 0 0 1 10 3.5C22 13 17 17 12 21Z',
  save: 'M6 4q0-1 1-1h10q1 0 1 1v17l-6-4-6 4Z',
  up: 'M5 11l7-7 7 7M12 4v16',
  play: 'M6 4v16l14-8Z',
  pause: 'M8 5v14M16 5v14',
  arrow: 'M4 12h16m-7-7 7 7-7 7',
};
export function studio(host, id, event) {
  host.classList.add('xpui-studio', 'xpui-' + id);
  const numbers = counts(),
    cleanup = [];
  let dead = false;
  function emit(detail) {
    if (!dead) host.dispatchEvent(new CustomEvent(event, { bubbles: true, detail }));
  }
  function pop(el, from = 0.84) {
    if (still.matches) return;
    el.getAnimations()
      .filter((a) => a.id === 'studio-pop')
      .forEach((a) => a.cancel());
    el.animate([{ scale: from }, { scale: 1.065, offset: 0.55 }, { scale: 1 }], {
      id: 'studio-pop',
      duration: T(285),
      easing: 'ease-out',
    });
  }
  return {
    emit,
    pop,
    number: (el, n) => numbers.set(el, n),
    onClose: (f) => cleanup.push(f),
    dispose() {
      dead = true;
      numbers.destroy();
      cleanup.forEach((f) => f());
    },
  };
}

// Keep the shared clock idle when an example is paused, still or outside the viewport.
export function motion(node, onClose, paint) {
  let visible = false,
    queued = false,
    dead = false,
    playing = true;
  const active = () => playing && visible && !still.matches && !document.hidden && !dead;
  function tick(dt) {
    if (!active()) {
      queued = false;
      return false;
    }
    paint(dt);
  }
  function refresh() {
    paint(0);
    if (active() && !queued) {
      queued = true;
      run(tick);
    }
  }
  const viewer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    refresh();
  });
  viewer.observe(node);
  document.addEventListener('visibilitychange', refresh);
  still.addEventListener('change', refresh);
  onClose(() => {
    dead = true;
    viewer.disconnect();
    document.removeEventListener('visibilitychange', refresh);
    still.removeEventListener('change', refresh);
  });
  return (on) => {
    playing = on;
    refresh();
  };
}

// One bounded drawing buffer per example. Use the same coordinates at every card width.
// Canvas cannot inherit a CSS color. Resolve it once per theme change, never per frame.
export function watchInk(host, paint) {
  const root = host.ownerDocument.documentElement;
  const chip = h('span', { hidden: true });
  chip.style.cssText = 'color-scheme:dark;color:var(--xpui-accent)';
  let frame, last;
  function refresh() {
    const parent = host.isConnected ? host : root;
    parent.append(chip);
    const ink = getComputedStyle(chip).color;
    chip.remove();
    if (last === ink) return;
    last = ink;
    const color = h('canvas', { width: 1, height: 1 }).getContext('2d');
    color.fillStyle = ink;
    color.fillRect(0, 0, 1, 1);
    const [r, g, b] = color.getImageData(0, 0, 1, 1).data;
    const hi = Math.max(r, g, b),
      lo = Math.min(r, g, b),
      range = hi - lo;
    const turn = hi === r ? g - b : hi === g ? b - r + 2 * range : r - g + 4 * range;
    const hue = range ? (360 + Math.round((60 * turn) / range)) % 360 : 0;
    const saturation = range ? Math.round((100 * range) / (255 - Math.abs(hi + lo - 255))) : 0;
    paint({ ink, hue, saturation, light: Math.round((hi + lo) / 5.1) });
  }
  function schedule() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(refresh);
  }
  const observer = new MutationObserver(schedule);
  const attributeFilter = ['data-xpui-accent', 'data-accent', 'data-xpui-theme', 'data-xpui-ground'];
  observer.observe(root, { attributes: true, attributeFilter });
  const element = host.getRootNode().host;
  if (element)
    observer.observe(element, { attributes: true, attributeFilter: [...attributeFilter, 'style'] });
  refresh();
  if (!host.isConnected) schedule();
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
  };
}

export function plate(label) {
  const el = h('canvas', { width: 760, height: 456, role: 'img', 'aria-label': label, class: 'st-plate' });
  const ctx = el.getContext('2d');
  ctx.scale(2, 2);
  function point(e) {
    const r = el.getBoundingClientRect();
    return [
      Math.max(0, Math.min(380, (380 * (e.clientX - r.left)) / r.width)),
      Math.max(0, Math.min(228, (228 * (e.clientY - r.top)) / r.height)),
    ];
  }
  return { el, ctx, point };
}
export function noise(seed = 1) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// The same fixed drawing area supports touch, mouse, pen and discrete keyboard steps.
export function aim({ el, point }, label, onClose, draw, x = 190, y = 114, fixed = false) {
  let frame = 0,
    latest;
  el.classList.add('st-aim');
  el.tabIndex = 0;
  el.setAttribute('aria-label', label + '. Use arrow keys to move or Home to center.');
  el.setAttribute('aria-keyshortcuts', 'ArrowLeft ArrowRight ArrowUp ArrowDown Home');
  function set(a, b, send = true, moving = false) {
    x = Math.round(Math.min(380, Math.max(0, a)));
    y = Math.round(Math.min(228, Math.max(0, b)));
    cancelAnimationFrame(frame);
    frame = 0;
    draw(x, y, send, moving);
  }
  let drag;
  el.onpointerdown = (e) => {
    if (!e.isPrimary || e.button || drag) return;
    if (e.pointerType !== 'touch') {
      set(...point(e));
      return;
    }
    drag = { id: e.pointerId, intent: gesture(e) };
    el.setPointerCapture(e.pointerId);
  };
  el.onpointermove = (e) => {
    if (e.pointerType === 'touch' && (drag?.id !== e.pointerId || !drag.intent.move(e))) return;
    if (e.pointerType !== 'mouse' && !e.buttons) return;
    latest = e;
    if (!frame) frame = requestAnimationFrame(() => set(...point(latest), true, true));
  };
  el.onpointerup =
    el.onpointercancel =
    el.onlostpointercapture =
      (e) => {
        if (drag?.id !== e.pointerId) return;
        const { intent } = drag;
        drag = null;
        cancelAnimationFrame(frame);
        frame = 0;
        if (e.type === 'pointerup' && (intent.tap || intent.moved)) set(...point(e));
      };
  el.onkeydown = (e) => {
    const target = {
      ArrowLeft: [x - 15, y],
      ArrowRight: [x + 15, y],
      ArrowUp: [x, y - 15],
      ArrowDown: [x, y + 15],
      Home: [190, 114],
    }[e.key];
    if (!target) return;
    e.preventDefault();
    set(...target);
  };
  // The first paint can run before the host has inherited its theme.
  const recolor = () => draw(x, y, false);
  onClose(() => cancelAnimationFrame(frame));
  if (!fixed) {
    const size = new ResizeObserver(recolor),
      theme = new MutationObserver(recolor);
    size.observe(el);
    theme.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'data-accent', 'data-xpui-accent', 'data-xpui-theme'],
    });
    onClose(() => {
      size.disconnect();
      theme.disconnect();
    });
  }
  // An animation repaint must not cancel a pending pointer sample.
  return (a, b, send = true) =>
    a === undefined && b === undefined && !send ? recolor() : set(a ?? x, b ?? y, send);
}

export const row = (...nodes) => h('div', { class: 'xpui-tool-row' }, ...nodes);
export const pile = (...nodes) => h('div', { class: 'st-gridline' }, ...nodes);
export const hint = (text) => h('span', { class: 'st-sub' }, text);
export const code = (text) => h('span', { class: 'st-code' }, text);
export const head = (text) => h('strong', { class: 'st-head' }, text);
export const panel = (...nodes) => h('div', { class: 'st-surface st-gridline' }, ...nodes);
export const state = (text) => h('span', { class: 'st-sub', role: 'status' }, text);
export const rail = (label, value, max, input, min = 0) =>
  h('input', {
    type: 'range',
    class: 'st-rail',
    'aria-label': label,
    min,
    max,
    value,
    oninput: (e) => input(+e.target.value),
  });
export function reveal(el) {
  if (still.matches) return;
  el.getAnimations()
    .filter((a) => a.id === 'studio-reveal')
    .forEach((a) => a.cancel());
  el.animate(
    [
      { opacity: 0.48, transform: 'translateY(4px)' },
      { opacity: 1, transform: 'none' },
    ],
    { id: 'studio-reveal', duration: T(220), easing: 'cubic-bezier(.2,.75,.3,1)' },
  );
}
export const drawing = (label, body, height = 178) =>
  h('div', {
    class: 'st-drawing',
    role: 'img',
    'aria-label': label,
    html: '<svg aria-hidden="true" viewBox="0 0 300 ' + height + '">' + body + '</svg>',
  });
export function stepper(label, prev, next, fn) {
  return row(arrow(prev, -1, fn), label, arrow(next, 1, fn));
}
