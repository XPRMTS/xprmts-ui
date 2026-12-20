import { gesture } from './gesture.js';
import { clamp, h, still, T } from '../pieces/core.js';

// Keep temporary inspection separate from the last explicit choice.
// Only the latter dispatches a change. A vertical touch still scrolls the page.
export function inspect(
  node,
  {
    label,
    count,
    minimum = 1,
    start = 0,
    pinned = false,
    releaseIndex,
    pick = (x) => Math.floor(x * count),
    describe,
    paint,
    commit,
    vertical = false,
    tooltip = true,
  },
) {
  let chosen = start,
    hover = null,
    held = pinned,
    drag = null;
  node.classList.add('st-inspect');
  node.tabIndex = 0;
  const attrs = {
    role: 'slider',
    'aria-label': label,
    'aria-valuemin': minimum,
    'aria-valuemax': minimum + count - 1,
    'aria-orientation': vertical ? 'vertical' : 'horizontal',
    'aria-keyshortcuts': 'Enter Space Escape Home End ArrowRight ArrowLeft ArrowUp ArrowDown',
  };
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  const tip = h('span', { class: 'st-inspect-tip', 'aria-hidden': true });
  if (tooltip) node.append(tip);
  function draw() {
    const i = hover ?? chosen,
      active = held || hover !== null,
      locked = held && chosen === i;
    const text = describe(i);
    node.dataset.inspect = active ? (locked ? 'pinned' : 'preview') : 'idle';
    node.setAttribute('aria-valuenow', minimum + i);
    node.setAttribute('aria-valuetext', text + (locked ? ', pinned' : ''));
    tip.textContent = text;
    paint(i, active, held ? chosen : null);
  }
  function preview(i) {
    if (hover !== i) {
      hover = i;
      draw();
    }
  }
  function select(i, pin = true) {
    held = pin;
    chosen = !pin && releaseIndex !== undefined ? releaseIndex : i;
    hover = null;
    draw();
    if (tooltip && !still.matches && pin) {
      tip
        .getAnimations()
        .filter((a) => a.id === 'inspect')
        .forEach((a) => a.cancel());
      tip.animate([{ scale: 0.9 }, { scale: 1.045, offset: 0.55 }, { scale: 1 }], {
        duration: T(230),
        id: 'inspect',
        easing: 'ease-out',
      });
    }
    commit(chosen, pin);
  }
  function at(e) {
    const r = node.getBoundingClientRect();
    return clamp(
      pick(clamp((e.clientX - r.left) / r.width, 0, 1), clamp((e.clientY - r.top) / r.height, 0, 1), e),
      0,
      count - 1,
    );
  }
  node.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    drag = { id: e.pointerId, intent: gesture(e) };
    node.setPointerCapture(e.pointerId);
    if (e.pointerType !== 'touch') preview(at(e));
  });
  node.addEventListener('pointermove', (e) => {
    if (
      (drag?.id === e.pointerId && drag.intent.move(e)) ||
      (!e.buttons && e.pointerType !== 'touch' && drag === null)
    )
      preview(at(e));
  });
  node.addEventListener('pointerleave', () => {
    if (drag === null) preview(null);
  });
  function cancel(e) {
    if (drag?.id !== e.pointerId) return;
    drag = null;
    preview(null);
  }
  node.addEventListener('pointercancel', cancel);
  node.addEventListener('lostpointercapture', cancel);
  node.addEventListener('pointerup', (e) => {
    if (drag?.id !== e.pointerId) return;
    if (!drag.intent.tap && !drag.intent.moved) return cancel(e);
    drag = null;
    const r = node.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) {
      preview(null);
      return;
    }
    const i = at(e);
    select(i, !held || i !== chosen);
  });
  node.addEventListener('keydown', (e) => {
    const i = hover ?? chosen;
    const keys = {
      ArrowRight: 1,
      ArrowUp: vertical ? -1 : 1,
      ArrowLeft: -1,
      ArrowDown: vertical ? 1 : -1,
      Home: -count,
      End: count,
    };
    if (Object.hasOwn(keys, e.key)) preview(clamp(i + keys[e.key], 0, count - 1));
    else if (e.key === 'Enter' || e.key === ' ') {
      if (!e.repeat) select(i, !held || i !== chosen);
    } else if (e.key === 'Escape') {
      if (held) select(chosen, false);
      else preview(null);
    } else return;
    e.preventDefault();
    e.stopPropagation();
  });
  node.addEventListener('blur', () => preview(null));
  draw();
  return {
    select,
    draw,
    get index() {
      return chosen;
    },
    get busy() {
      return held || hover !== null;
    },
  };
}
