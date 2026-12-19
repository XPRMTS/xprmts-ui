import { gesture } from '../gesture.js';
import { h, clamp } from '../../pieces/core.js';
import { counterKey, key, mark } from '../specimen.js';
import { counts } from '../charts/counts.js';
import { position, setting, span } from '../arc-geometry.js';

export const id = 'arc-picker',
  name = 'Arc picker',
  about = 'Dial in a photo';
export const use =
  'Drag the bright handle around the ring, tap a tick or swipe across the photo. Tap the photo or select Compare, then slide the divider. The original stays on the left. Tap the number to reset.';
export const keys = [
  ['Arrow keys', 'Adjust one step'],
  ['Page up or Page down', 'Adjust five steps'],
  ['Home or End', 'Go to the limit'],
  ['[ and ]', 'Move the comparison line'],
  ['0', 'Return to the original value'],
];
export const settings = (t) => [
  t.E(
    'adjust',
    'Adjust',
    'exposure',
    [
      ['exposure', 'Exposure'],
      ['color', 'Saturation'],
      ['contrast', 'Contrast'],
    ],
    'Which photo setting to change.',
  ),
  t.B('ticks', 'Show ticks', true, 'Mark individual steps around the arc.'),
];
export const variants = [
  ['Shadows', { adjust: 'exposure', level: -14, art: 1 }],
  ['Monochrome', { adjust: 'color', level: -20, art: 2, compare: true }],
  ['High contrast', { adjust: 'contrast', level: 16, art: 0, ticks: false }],
];
export const connect = `const dial = document.querySelector('#arc-picker');
mount(dial, pictures, dial.dataset);
dial.addEventListener('adjust', event => {
  image.style.filter = event.detail.filter;
});`;

const settingsMap = {
  exposure: {
    label: 'Exposure',
    value: (n) => n / 10,
    format: (n) => (n > 0 ? '+' : '') + (n / 10).toFixed(1) + ' EV',
    filter: (n) => 'brightness(' + 2 ** (n / 10) + ')',
  },
  color: {
    label: 'Saturation',
    value: (n) => 100 + n * 5,
    format: (n) => 100 + n * 5 + '%',
    filter: (n) => 'saturate(' + (100 + n * 5) + '%)',
  },
  contrast: {
    label: 'Contrast',
    value: (n) => 100 + n * 5,
    format: (n) => 100 + n * 5 + '%',
    filter: (n) => 'contrast(' + (100 + n * 5) + '%)',
  },
};
const limit = 20;
function arcMarks() {
  const marks = Array.from({ length: 81 }, (_, i) => {
    const a = ((i - 40) * span) / 40;
    return (
      '<path transform="rotate(' +
      a +
      ' 160 160)" d="M160 46v-' +
      (i % 10 === 0 ? 28 : i % 2 ? 10 : 16) +
      '"/>'
    );
  });
  return (
    '<svg aria-hidden="true" viewBox="0 0 320 282" fill="none" stroke="currentColor" stroke-linecap="round"><g stroke-width="2.5">' +
    marks.join('') +
    '</g></svg>'
  );
}
export function mount(host, pictures, options = {}) {
  const kind = Object.hasOwn(settingsMap, options.adjust) ? options.adjust : 'exposure';
  const control = settingsMap[kind];
  const photo = pictures[options.art ?? 3] || pictures[0];
  const counter = counts();
  let level = clamp(Math.round(Number(options.level ?? 3)) || 0, -limit, limit);
  let comparing = String(options.compare) === 'true',
    split = 0.5,
    drag;
  host.classList.add('xpui-arc');
  const title = h('strong', {}, control.label);
  const compare = key(
    'Compare',
    [mark('M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 3v18'), h('span', {}, 'Compare')],
    () => {
      comparing = !comparing;
      update(false);
    },
    'xpui-arc-compare xpui-choices',
  );
  const ticks = h('div', { class: 'xpui-arc-ticks', html: arcMarks() });
  const grip = h('span', { class: 'xpui-arc-grip' });
  // A fast turn can register as a fling and swallow the next button tap.
  // Only the two-axis handle owns its touch. Leave the rest of the dial scrollable.
  grip.addEventListener(
    'touchstart',
    (e) => {
      if (e.cancelable && e.touches.length === 1) e.preventDefault();
    },
    { passive: false },
  );
  const hand = h('i', { class: 'xpui-arc-hand', 'aria-hidden': true }, grip);
  const cursor = h('i', { class: 'xpui-arc-cursor', 'aria-hidden': true, hidden: true });
  const preview = h('span', { class: 'xpui-arc-preview', 'aria-hidden': true });
  const scale = h(
    'span',
    { class: 'xpui-arc-scale', 'aria-hidden': true },
    h('span', {}, control.format(-limit)),
    preview,
    h('span', {}, control.format(limit)),
  );
  const smooth = h('span', {
    class: 'xpui-arc-smooth',
    html:
      '<svg viewBox="0 0 320 282" fill="none" stroke-linecap="round" stroke-width="8" aria-hidden="true">' +
      '<path stroke="var(--soft)" d="M61.946 242.277 A128 128 0 1 1 258.054 242.277"/>' +
      '<path stroke="var(--accent)"/></svg>',
  });
  const progress = smooth.querySelector('path:last-child');
  const showTicks = String(options.ticks) !== 'false';
  const paths = [...ticks.querySelectorAll('path')];
  const img = h('img', { src: photo.src, draggable: 'false', alt: photo.alt });
  const original = img.cloneNode();
  original.alt = '';
  const line = h('i', { class: 'xpui-arc-split', 'aria-hidden': true }, mark('M8 7l-5 5 5 5M16 7l5 5-5 5'));
  const hint = h(
    'span',
    { class: 'xpui-arc-hint', 'aria-hidden': true },
    mark('M8 8l-4 4 4 4M16 8l4 4-4 4M4 12h16'),
  );
  const live = h('span', { class: 'xpui-arc-live', 'aria-hidden': true });
  const photoWindow = h('span', { class: 'xpui-arc-photo' }, img, original, line, hint, live);
  function divide(at) {
    split = Math.max(0.04, Math.min(0.96, at));
    photoWindow.style.setProperty('--divider', split * 100 + '%');
  }
  const minus = key(
    'Decrease ' + control.label.toLowerCase(),
    mark('M5 12h14'),
    () => adjust(level - 1),
    'sample-arrow',
  );
  const plus = key(
    'Increase ' + control.label.toLowerCase(),
    mark('M5 12h14M12 5v14'),
    () => adjust(level + 1),
    'sample-arrow',
  );
  const amount = h('span', { class: 'xpui-arc-reading' });
  const reset = counterKey(
    'Reset ' + control.label.toLowerCase(),
    [amount, mark('M3 4v6h6M3.22 10A9 9 0 1 1 5 17.65')],
    () => adjust(0),
    'xpui-arc-reset',
  );
  reset.title = 'Reset ' + control.label.toLowerCase();
  const dial = h(
    'div',
    {
      class: 'xpui-arc-dial',
      role: 'slider',
      tabindex: 0,
      'aria-label': control.label,
      'aria-valuemin': control.value(-limit),
      'aria-valuemax': control.value(limit),
      'aria-description': photo.alt + ' Drag or use arrow keys to adjust.',
    },
    showTicks ? ticks : smooth,
    photoWindow,
    hand,
    cursor,
    scale,
  );
  host.toggleAttribute('data-smooth', String(options.ticks) === 'false');
  host.replaceChildren(
    h('div', { class: 'xpui-tool-row' }, title, compare),
    dial,
    h('div', { class: 'xpui-tool-row' }, minus, reset, plus),
  );
  function update(emit = true) {
    const angle = (level * span) / limit;
    const filter = control.filter(level);
    host.toggleAttribute('data-before', comparing);
    dial.setAttribute(
      'aria-description',
      photo.alt +
        (comparing
          ? ' Original on the left. Use brackets to move the divider.'
          : ' Drag or use arrow keys to adjust.'),
    );
    compare.setAttribute('aria-pressed', String(comparing));
    dial.setAttribute('aria-valuenow', control.value(level));
    dial.setAttribute('aria-valuetext', control.format(level));
    dial.style.setProperty('--angle', angle + 'deg');
    if (!showTicks) {
      const a = (angle * Math.PI) / 180;
      progress.setAttribute(
        'd',
        angle
          ? 'M160 32 A128 128 0 0 ' +
              (angle > 0 ? 1 : 0) +
              ' ' +
              (160 + 128 * Math.sin(a)) +
              ' ' +
              (160 - 128 * Math.cos(a))
          : '',
      );
    }
    cursor.hidden = true;
    preview.textContent = comparing ? 'Before / After' : '';
    img.style.filter = filter;
    divide(split);
    minus.disabled = level <= -limit;
    plus.disabled = level >= limit;
    live.textContent = control.format(level);
    counter.set(amount, live.textContent);
    paths.forEach((el, i) => {
      el.toggleAttribute('data-on', i >= 40 + Math.min(0, level * 2) && i <= 40 + Math.max(0, level * 2));
    });
    if (emit)
      host.dispatchEvent(
        new CustomEvent('adjust', { bubbles: true, detail: { kind, value: control.value(level), filter } }),
      );
  }
  function adjust(n) {
    const next = Math.min(limit, Math.max(-limit, n));
    if (next === level) return;
    level = next;
    update();
  }
  dial.onkeydown = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (comparing && ['[', ']'].includes(e.key)) {
      divide(split + (e.key === '[' ? -0.1 : 0.1));
      e.preventDefault();
      return;
    }
    const step = e.shiftKey ? 5 : 1;
    const keys = {
      ArrowRight: level + step,
      ArrowLeft: level - step,
      ArrowUp: level + step,
      ArrowDown: level - step,
      PageUp: level + 5,
      PageDown: level - 5,
      Home: -limit,
      End: limit,
      0: 0,
    };
    if (Object.hasOwn(keys, e.key)) {
      e.preventDefault();
      adjust(keys[e.key]);
    }
  };
  function point(e, r) {
    return [((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.width) * 2 - 1];
  }
  dial.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0 || drag) return;
    const rect = dial.getBoundingClientRect();
    const [x, y] = point(e, rect);
    const distance = Math.hypot(x, y);
    const handle = e.target === grip;
    if (
      !handle &&
      (distance > 1 ||
        (distance > 0.625 && y > 0 && (Math.abs(Math.atan2(x, -y)) * 180) / Math.PI > span + 5))
    )
      return;
    const across = !handle && distance <= 0.625;
    const angle = position(x, y);
    hidePreview();
    drag = {
      id: e.pointerId,
      rect,
      x,
      across,
      start: level,
      split,
      angle,
      intent: gesture(e, handle ? grip : dial),
      offset: handle ? (level * span) / limit - angle : 0,
    };
    dial.setPointerCapture(e.pointerId);
  };
  function hidePreview() {
    cursor.hidden = true;
    preview.textContent = comparing ? 'Before / After' : '';
  }
  dial.onpointerleave = hidePreview;
  dial.onpointermove = (e) => {
    const [x, y] = point(e, drag?.rect || dial.getBoundingClientRect());
    if (!drag) {
      const distance = Math.hypot(x, y);
      if (
        e.pointerType !== 'mouse' ||
        distance < 0.65 ||
        distance > 1 ||
        (Math.abs(Math.atan2(x, -y)) * 180) / Math.PI > span + 5
      ) {
        hidePreview();
        return;
      }
      const step = setting(position(x, y), limit);
      cursor.hidden = false;
      cursor.style.transform = 'rotate(' + (step * span) / limit + 'deg)';
      preview.textContent = control.format(step);
      return;
    }
    if (drag.id !== e.pointerId || !drag.intent.move(e)) return;
    dial.toggleAttribute('data-turn', true);
    if (drag.across && comparing) {
      const near = (Math.abs((drag.split - 0.5) * 1.25 - drag.x) * drag.rect.width) / 2 < 22;
      divide(near ? drag.split + (x - drag.x) / 1.25 : 0.5 + x / 1.25);
      return;
    }
    if (!drag.across) drag.angle = position(x, y, drag.angle);
    const angle = drag.across ? (drag.start / limit + (x - drag.x) / 0.8) * span : drag.angle + drag.offset;
    hand.style.transform = 'rotate(' + clamp(angle, -span, span) + 'deg)';
    adjust(setting(angle, limit));
  };
  dial.onpointerup =
    dial.onpointercancel =
    dial.onlostpointercapture =
      (e) => {
        if (drag?.id !== e.pointerId) return;
        const { intent, start, split: before, across, angle } = drag;
        drag = null;
        dial.removeAttribute('data-turn');
        hand.style.removeProperty('transform');
        if (e.type !== 'pointerup') {
          if (intent.moved) {
            adjust(start);
            divide(before);
          }
        } else if (intent.tap) {
          if (!across) adjust(setting(angle, limit));
          else compare.click();
        }
      };
  update(false);
  return {
    get value() {
      return control.value(level);
    },
    destroy: counter.destroy,
  };
}
