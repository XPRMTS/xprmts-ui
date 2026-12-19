import { watchInk } from '../studio.js';
import { actionKey } from '../studio-action.js';
import { gesture } from '../gesture.js';
import { h } from '../../pieces/core.js';
import { key, choices, mark, press } from '../specimen.js';
import { counts } from '../charts/counts.js';
import { mix, background, ink, percent } from '../wash-model.js';

export const id = 'color-wash-editor',
  name = 'Color wash editor',
  about = 'Blend three inks';
export const use =
  'Drag a ring or tap the canvas to move the selected ink. Change its hue below. Hide the rings to check your blend. Copy CSS keeps the colors and their positions.';
export const keys = [
  ['Arrows on a ring', 'Move the ink one percent'],
  ['Shift + arrows', 'Move ten percent'],
  ['1, 2, 3', 'Select an ink'],
  ['Home', 'Restore this ink'],
];
export const settings = (t) => [
  t.E(
    'spread',
    'Blend',
    'soft',
    [
      ['soft', 'Soft'],
      ['tight', 'Tight'],
    ],
    'Change how far each ink spreads.',
  ),
  t.B('pins', 'Show rings', true, 'Show where each ink starts.'),
];
export const variants = [
  ['Wide wash', { palette: 'pool' }],
  ['Tight spots', { palette: 'flare', spread: 'tight' }],
  ['Clean background', { pins: false, palette: 'dusk' }],
];
export const connect = `const editor = document.querySelector('#color-wash-editor');
mount(editor, [], editor.dataset);
editor.addEventListener('washchange', e => {
  hero.style.background = e.detail.background;
});`;

export function mount(host, _pictures, options = {}) {
  host.classList.add('xpui-wash');
  const presets = ['theme', 'dusk', 'pool', 'flare'];
  let accent;
  const selected = presets.indexOf(options.palette);
  let palette = Math.max(0, selected),
    colors = mix(presets[palette], accent),
    active = 0;
  let pins = String(options.pins) !== 'false',
    drag,
    css,
    version = 0;
  const numbers = counts();
  const preset = choices('Palette', ['Theme', 'Dusk', 'Pool', 'Flare'], (i) => {
    if (i !== palette) {
      palette = i;
      reset();
    }
  });
  const rings = colors.points.map((_, i) => {
    const ring = key('Ink ' + (i + 1), h('i'), () => select(i), 'xpui-wash-ring');
    ring.onkeydown = (e) => {
      if (['1', '2', '3'].includes(e.key)) {
        const j = Number(e.key) - 1;
        select(j);
        rings[j].focus({ preventScroll: true });
        return;
      }
      const d = e.shiftKey ? 10 : 1;
      const delta = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] }[e.key];
      if (!delta && e.key !== 'Home') return;
      e.preventDefault();
      select(i);
      if (e.key === 'Home') colors.points[i] = mix(presets[palette], accent).points[i];
      else move(colors.points[i].x + delta[0], colors.points[i].y + delta[1]);
      paint();
    };
    return ring;
  });
  const art = h('div', { class: 'xpui-wash-art', role: 'group', 'aria-label': 'Ink positions' }, rings);
  const swatches = rings.map((_, i) =>
    key('Select ink ' + (i + 1), h('i'), () => select(i), 'xpui-wash-ink'),
  );
  const hue = h('input', { type: 'range', min: 0, max: 359, step: 1, 'aria-label': 'Hue' });
  const reading = h('span', { class: 'xpui-wash-deg', 'aria-hidden': true });
  hue.oninput = () => {
    colors.points[active].h = Number(hue.value);
    colors.points[active].edited = true;
    paint();
  };
  const color = h(
    'div',
    { class: 'xpui-tool-row xpui-wash-color' },
    h('div', { class: 'xpui-wash-swatches' }, swatches),
    hue,
    reading,
  );
  const toggle = key(
    'Hide rings',
    mark('M2 12Q12 -4 22 12 12 28 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0'),
    () => {
      pins = !pins;
      showPins();
    },
    'sample-arrow',
  );
  const undo = key('Reset colors', mark('M4 4v6h6M4 10a8 8 0 1 1 1 7'), reset, 'sample-arrow');
  undo.title = 'Reset colors';
  const result = h('pre', { tabindex: 0, hidden: true });
  const notice = h('span', { class: 'ec-sr', role: 'status' });
  const copy = actionKey(
    'Copy CSS',
    [mark('M9 9h11v12H9zM15 6V3H4v12h2'), h('span', {}, 'Copy CSS')],
    async () => {
      const text = 'background: ' + css + ';',
        request = ++version;
      try {
        await navigator.clipboard.writeText(text);
        if (request !== version) return;
        copy.motion.done();
        notice.textContent = 'CSS copied';
      } catch {
        if (request !== version) return;
        result.textContent = text;
        result.hidden = false;
        result.focus();
        const selection = getSelection();
        selection.selectAllChildren(result);
        notice.textContent = 'CSS selected. Use your device to copy.';
      }
    },
    { done: 'Copied' },
  );
  function feedback() {
    result.hidden = true;
    notice.textContent = '';
    if (copy.dataset.xpuiState) copy.motion.reset();
  }
  function showPins() {
    const label = pins ? 'Hide rings' : 'Show rings';
    toggle.title = label;
    toggle.setAttribute('aria-label', label);
    press(toggle, pins);
    art.toggleAttribute('data-hide', !pins);
    rings.forEach((b) => (b.inert = !pins));
  }
  art.onanimationend = () => art.removeAttribute('data-fade');
  function reset() {
    art.style.setProperty('--previous', css);
    art.toggleAttribute('data-fade', true);
    colors = mix(presets[palette], accent);
    preset.show(palette);
    active = 0;
    paint();
  }
  function select(i) {
    active = i;
    colors.points.forEach((p, k) => {
      press(rings[k], active === k);
      press(swatches[k], active === k);
    });
    const { h } = colors.points[active];
    hue.value = h;
    hue.setAttribute('aria-valuetext', h + ' degrees');
    numbers.set(reading, h + '°');
  }
  function move(x, y) {
    const p = colors.points[active];
    p.x = percent(x);
    p.y = percent(y);
  }
  function paint(emit = true) {
    ++version;
    feedback();
    css = background(colors, options.spread);
    art.style.background = css;
    colors.points.forEach((p, i) => {
      const ring = rings[i];
      ring.style.setProperty('--x', p.x + '%');
      ring.style.setProperty('--y', p.y + '%');
      ring.style.setProperty('--ink', ink(p));
      ring.setAttribute('aria-description', p.x + '% across, ' + p.y + '% down, hue ' + p.h + '°');
      swatches[i].style.setProperty('--ink', ink(p));
    });
    select(active);
    if (emit)
      host.dispatchEvent(new CustomEvent('washchange', { bubbles: true, detail: { background: css } }));
  }
  function track(e) {
    const { rect, dx, dy } = drag;
    move(
      ((e.clientX - rect.left) / rect.width) * 100 + dx,
      ((e.clientY - rect.top) / rect.height) * 100 + dy,
    );
    paint();
  }
  art.onpointerdown = (e) => {
    if (drag || !pins || !e.isPrimary || e.button !== 0) return;
    const i = rings.indexOf(e.target.closest('button'));
    const rect = art.getBoundingClientRect();
    const previous = active;
    if (i >= 0) select(i);
    const p = colors.points[active];
    drag = {
      rect,
      id: e.pointerId,
      previous,
      pin: i >= 0,
      intent: gesture(e, rings[i] || art),
      dx: i < 0 ? 0 : p.x - ((e.clientX - rect.left) * 100) / rect.width,
      dy: i < 0 ? 0 : p.y - ((e.clientY - rect.top) * 100) / rect.height,
      old: { ...p },
    };
    art.setPointerCapture(e.pointerId);
  };
  art.onpointermove = (e) => {
    if (drag?.id !== e.pointerId || !drag.intent.move(e)) return;
    art.toggleAttribute('data-moving', true);
    track(e);
  };
  art.onpointercancel =
    art.onlostpointercapture =
    art.onpointerup =
      (e) => {
        if (drag?.id !== e.pointerId) return;
        if (e.type !== 'pointerup') {
          colors.points[active] = drag.old;
          select(drag.previous);
          if (drag.intent.moved) paint();
        } else if (drag.intent.tap && !drag.pin) track(e);
        drag = null;
        art.removeAttribute('data-moving');
      };
  host.replaceChildren(
    preset.row,
    art,
    color,
    h('div', { class: 'xpui-tool-row' }, toggle, undo, copy),
    result,
    notice,
  );
  const stopInk = watchInk(host, (value) => {
    accent = value;
    if (palette !== 0) return;
    const next = mix('theme', accent);
    colors.base = next.base;
    colors.points.forEach((point, i) => {
      if (!point.edited) Object.assign(point, next.points[i], { x: point.x, y: point.y });
    });
    paint(false);
  });
  preset.show(palette);
  if (palette !== 0) paint(false);
  showPins();
  return {
    destroy() {
      stopInk();
      copy.destroy();
      version++;
      numbers.destroy();
    },
  };
}
