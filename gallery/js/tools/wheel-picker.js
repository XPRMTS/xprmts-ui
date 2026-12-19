import { h, still, clamp } from '../../pieces/core.js';
import { focusFrame, key, mark, choices } from '../specimen.js';
import { sizes, formatSize, stepFor } from '../print-sizes.js';

export const id = 'wheel-picker',
  name = 'Wheel picker',
  about = 'Size a print';
export const use =
  'Roll the sizes or tap one to see it on the wall. The cabinet is 60 inches wide. Switching units keeps the print at the same scale.';
export const keys = [
  ['Up and Down', 'Move one size'],
  ['Home and End', 'See the smallest or largest print'],
];
export const settings = (t) => [
  t.E(
    'finish',
    'Frame',
    'ink',
    [
      ['ink', 'Black'],
      ['oak', 'Oak'],
      ['chalk', 'White'],
    ],
    'See how the frame looks against the wall.',
  ),
  t.E(
    'light',
    'Light',
    'day',
    [
      ['day', 'Day'],
      ['night', 'Evening'],
    ],
    'Check the same print in warmer light.',
  ),
];
export const variants = [
  ['Small in oak', { index: 0, finish: 'oak', art: 1 }],
  ['Medium in white', { index: 3, finish: 'chalk', art: 3, unit: 'cm' }],
  ['Large at night', { index: 6, light: 'night', art: 2 }],
];
export const connect = `const picker = document.querySelector('#wheel-picker');
mount(picker, pictures, picker.dataset);
picker.addEventListener('sizechange', e => {
  const {width, height, unit} = e.detail;
  selectPrint(width, height, unit);
});`;

let serial = 0;
export function mount(host, pictures, options = {}) {
  host.classList.add('xpui-wheel');
  const art = pictures[options.art ?? 0] ?? pictures[0];
  let index = options.index ?? 3,
    unit = options.unit ?? 'in';
  const units = choices('Dimensions', ['in', 'cm'], (i) => {
    unit = i ? 'cm' : 'in';
    show();
  });
  const header = h('div', { class: 'xpui-tool-row' }, h('strong', {}, 'Print size'), units.row);
  const image = h('img', { src: art.src, alt: art.alt, draggable: false });
  const frame = h('div', { class: 'xpui-wheel-frame' }, image);
  const room = h(
    'div',
    {
      class: 'xpui-wheel-room',
      'data-finish': options.finish ?? 'ink',
      'data-light': options.light ?? 'day',
    },
    h('i', { class: 'xpui-wheel-window' }),
    frame,
    h(
      'div',
      { class: 'xpui-wheel-cabinet', 'aria-hidden': true },
      h('i', { class: 'xpui-wheel-vase' }),
      h('i', { class: 'xpui-wheel-books' }),
    ),
  );
  const line = 44;
  const prefix = 'print-size-' + ++serial + '-';
  const rows = sizes.map((_, i) =>
    h(
      'div',
      {
        class: 'xpui-wheel-size',
        role: 'option',
        id: prefix + i,
        onclick: () => {
          wheel.focus({ preventScroll: true });
          choose(i);
        },
      },
      h('span'),
    ),
  );
  const wheel = h(
    'div',
    {
      class: 'xpui-wheel-drum',
      role: 'listbox',
      tabindex: 0,
      'aria-label': 'Print size',
      'aria-orientation': 'vertical',
    },
    rows,
  );
  const up = key('Smaller print', mark('M5 15l7-7 7 7'), () => choose(index - 1), 'sample-arrow');
  const down = key('Larger print', mark('M5 9l7 7 7-7'), () => choose(index + 1), 'sample-arrow');
  const control = h(
    'div',
    { class: 'xpui-tool-row' },
    up,
    h('div', { class: 'xpui-wheel-mask xpui-choices' }, wheel),
    down,
  );
  focusFrame(wheel, wheel.parentElement);
  host.replaceChildren(header, room, control);
  let pending,
    grab,
    ignoreClick = false;
  function show(emit = true) {
    units.show(unit === 'in' ? 0 : 1);
    const { width, height } = sizes[index];
    frame.style.setProperty('--print', (width / 80) * 100 + '%');
    wheel.setAttribute('aria-activedescendant', rows[index].id);
    up.disabled = index === 0;
    down.disabled = index === sizes.length - 1;
    rows.forEach((row, i) => {
      const text = formatSize(i, unit);
      if (row.textContent !== text) row.firstChild.textContent = text;
      row.setAttribute('aria-selected', String(i === index));
      row.setAttribute('aria-label', text + ' ' + unit);
    });
    if (emit)
      host.dispatchEvent(
        new CustomEvent('sizechange', { bubbles: true, detail: { width, height, unit: 'in' } }),
      );
  }
  function choose(i, animate = true) {
    const next = clamp(i, 0, sizes.length - 1);
    if (next !== index) {
      index = next;
      show();
    }
    pending = next;
    wheel.scrollTo({ top: index * line, behavior: animate && !still.matches ? 'smooth' : 'instant' });
    if (Math.abs(wheel.scrollTop - index * line) < 1) pending = null;
  }
  function paint() {
    const position = wheel.scrollTop / line;
    const nearest = Math.round(clamp(position, 0, sizes.length - 1));
    rows.forEach((row, i) => {
      const d = clamp(position - i, -2, 2);
      row.style.setProperty('--tilt', d * 26 + 'deg');
    });
    if (pending != null) {
      if (Math.abs(position - pending) < 0.04) pending = null;
    } else if (nearest !== index) {
      index = nearest;
      show();
    }
  }
  wheel.onscroll = paint;
  wheel.onwheel = () => {
    pending = null;
  };
  wheel.onkeydown = (e) => {
    const next = stepFor(index, e.key);
    if (next == null) return;
    e.preventDefault();
    choose(next);
  };
  wheel.onpointerdown = (e) => {
    pending = null;
    ignoreClick = false;
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    grab = { start: e.clientY, y: wheel.scrollTop };
  };
  wheel.onpointermove = (e) => {
    if (!grab || !e.buttons) return;
    const distance = grab.start - e.clientY;
    if (!ignoreClick && Math.abs(distance) < 4) return;
    wheel.setPointerCapture(e.pointerId);
    ignoreClick = true;
    wheel.toggleAttribute('data-drag', true);
    wheel.scrollTop = grab.y + distance;
  };
  wheel.onpointerup =
    wheel.onpointercancel =
    wheel.onlostpointercapture =
      () => {
        if (!grab) return;
        grab = null;
        if (ignoreClick) {
          wheel.removeAttribute('data-drag');
          choose(Math.round(wheel.scrollTop / line));
        }
      };
  wheel.addEventListener(
    'click',
    (e) => {
      if (ignoreClick) e.stopPropagation();
    },
    true,
  );
  show(false);
  // The stage is detached while it is built. Position the wheel on its first layout.
  const size = new ResizeObserver(() => {
    if (wheel.clientHeight) {
      choose(index, false);
      paint();
      size.disconnect();
    }
  });
  size.observe(wheel);
  return { destroy: () => size.disconnect() };
}
