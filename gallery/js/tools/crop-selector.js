import { actionKey } from '../studio-action.js';
import { gesture } from '../gesture.js';
import { counts } from '../charts/counts.js';
import { h } from '../../pieces/core.js';
import { choices, key, mark } from '../specimen.js';
import { frame, ratios, stretch, pixels } from '../crop-geometry.js';

export const id = 'crop-selector',
  name = 'Crop selector',
  about = 'Frame a detail';
export const use =
  'Drag the frame or tap a new center. Pull a corner to resize. Preview shows exactly what the crop keeps. Drag the preview to pan. Open your own photo to save a PNG. It stays on your device.';
export const keys = [
  ['Arrows', 'Move the frame'],
  ['Shift + arrows', 'Move faster'],
  ['+ or −', 'Resize from the center'],
  ['Enter', 'Preview or edit'],
  ['Home', 'Reset the frame'],
];
export const settings = (t) => [
  t.E(
    'shape',
    'Frame',
    'square',
    [
      ['square', 'Square'],
      ['portrait', 'Portrait'],
      ['wide', 'Wide'],
    ],
    'The starting shape.',
  ),
  t.B('grid', 'Show grid', false, 'Keep the guides visible while you compose.'),
];
export const variants = [
  ['Portrait with guides', { art: 2, shape: 'portrait', grid: true }],
  ['Wide crop', { art: 0, shape: 'wide', scale: 0.94 }],
  ['Square detail', { art: 3, shape: 'square', scale: 0.55, preview: true }],
];
export const connect = `// Supply the original width and height in pixels.
const image = {src:'print.webp', alt:'A blue doorway', width:800, height:1000};
const host = document.querySelector('#crop-selector');
const crop = mount(host, [image], host.dataset);
host.addEventListener('cropchange', e => {
  const {x, y, width, height} = e.detail;
  console.log(x, y, width, height);
});`;

export function mount(host, pictures, options = {}) {
  let image = pictures[options.art ?? 1] || pictures[0];
  let { width: W, height: H } = image;
  const numbers = counts();
  const formats = Object.keys(ratios);
  const initial = Object.hasOwn(ratios, options.shape) ? options.shape : 'square';
  let shape = initial,
    preview = options.preview === true,
    drag;
  const start = () => frame(image, ratios[initial], options.scale ?? 0.76);
  let box = start();
  if (options.cut) {
    const [format, zoom, x, y] = options.cut.split(',');
    if (formats.includes(format) && [zoom, x, y].every((n) => n >= 0 && n <= 1e6)) {
      shape = format;
      box = frame(image, ratios[shape], zoom / 1e6, (x * W) / 1e6, (y * H) / 1e6);
    }
  }
  host.classList.add('xpui-crop');
  const artwork = h('img', { src: image.src, alt: image.alt, draggable: 'false', width: W, height: H });
  const border = h(
    'div',
    { class: 'xpui-crop-border', 'aria-hidden': true },
    h('i', { class: 'xpui-crop-guide' }),
    ['nw', 'ne', 'sw', 'se'].map((c) => h('i', { 'data-corner': c })),
    h(
      'span',
      { class: 'xpui-crop-grip' },
      mark('M2 12h20M12 2v20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3'),
    ),
  );
  const stamp = h('span', { class: 'xpui-crop-stamp', 'aria-hidden': true });
  const surface = h(
    'div',
    {
      class: 'xpui-crop-plate',
      role: 'group',
      tabindex: 0,
      'aria-label': 'Crop frame. Arrow keys move, plus or minus resize. Enter previews.',
    },
    h('div', { class: 'xpui-crop-photo' }, artwork, border),
    stamp,
  );
  surface.style.aspectRatio = W + '/' + H;
  const sizes = choices('Aspect ratio', ['1:1', '4:5', '16:9'], (i) => {
    if (shape === formats[i]) return;
    const scale = box.w / frame(image, ratios[shape], 1).w;
    shape = formats[i];
    recenter(scale);
  });
  const info = h('span', { class: 'sample-label' });
  const reset = key('Reset crop', mark('M4 4v6h6M4 10a8 8 0 1 1 1 7'), restore, 'sample-arrow');
  reset.title = 'Reset crop';
  const view = actionKey('Preview crop', 'Preview', toggle);
  let url,
    request = 0;
  const file = h('input', {
    type: 'file',
    hidden: true,
    accept: 'image/jpeg,image/webp,image/png',
    'aria-label': 'Photo file',
  });
  const select = key(
    'Open your photo',
    mark('M20 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h7M3 17l6-6 5 5 2-2 4 4M18 3v6M15 6h6'),
    () => file.click(),
    'sample-arrow',
  );
  select.title = 'Open your photo';
  const error = h('span', { role: 'alert', hidden: true });
  function fail(message) {
    error.textContent = message;
    error.hidden = !message;
  }
  file.onchange = async () => {
    const photo = file.files[0];
    if (!photo) return;
    file.value = '';
    const current = ++request;
    fail('');
    if (!['image/jpeg', 'image/webp', 'image/png'].includes(photo.type))
      return fail('Choose a JPEG, WebP or PNG.');
    const src = URL.createObjectURL(photo);
    const next = new Image();
    next.src = src;
    try {
      await next.decode();
      if (request !== current) return;
      const width = next.naturalWidth,
        height = next.naturalHeight;
      if (width * height > 40000000 || Math.max(width, height) > 12000)
        return fail('Choose a smaller photo, up to 40 megapixels and 12,000 pixels per side.');
      if (Math.min(width, height) < 64) return fail('Choose a photo at least 64 pixels on each side.');
      if (url) URL.revokeObjectURL(url);
      url = src;
      image = { width, height };
      W = width;
      H = height;
      artwork.width = W;
      artwork.height = H;
      artwork.src = src;
      artwork.alt = photo.name;
      surface.style.aspectRatio = W + '/' + H;
      surface.style.width = 'min(100%,' + Math.max(1, (400 * W) / H) + 'px)';
      restore();
    } catch {
      if (request === current) fail('This image could not open. Try another photo.');
    } finally {
      if (src !== url) URL.revokeObjectURL(src);
    }
  };
  const save = actionKey(
    'Save PNG',
    'Save PNG',
    () => {
      if (!url || !artwork.naturalWidth) return;
      const { x, y, width, height } = pixels(box);
      const canvas = h('canvas', { width, height });
      const ctx = canvas.getContext('2d');
      if (!ctx) return fail('Try a smaller crop.');
      ctx.drawImage(artwork, x, y, width, height, 0, 0, width, height);
      canvas.toBlob((blob) => {
        if (!blob) return fail('Try a smaller crop.');
        const href = URL.createObjectURL(blob);
        h('a', { href, download: 'crop-' + width + 'x' + height + '.png' }).click();
        save.motion.done();
        setTimeout(() => URL.revokeObjectURL(href), 30000);
      });
    },
    { done: 'Saved' },
  );
  const row = h('div', { class: 'xpui-tool-row' }, select, info, view, save);
  const formatsRow = h('div', { class: 'xpui-tool-row' }, sizes.row, reset);
  host.replaceChildren(surface, formatsRow, row, file, error);
  if (options.onCrop) {
    select.className = 'sample-key';
    select.append('Open your photo');
    host.prepend(select);
  }
  host.toggleAttribute('data-grid', options.grid === true || options.grid === 'true');
  function paint(emit = true) {
    const rect = pixels(box);
    const style = surface.style;
    style.setProperty('--cx', (100 * box.x) / W + '%');
    style.setProperty('--cy', (100 * box.y) / H + '%');
    style.setProperty('--cw', (100 * box.w) / W + '%');
    style.setProperty('--ch', (100 * box.h) / H + '%');
    style.setProperty('--dx', 100 * (0.5 - (box.x + box.w / 2) / W) + '%');
    style.setProperty('--dy', 100 * (0.5 - (box.y + box.h / 2) / H) + '%');
    style.setProperty('--zoom', Math.min(W / box.w, H / box.h));
    stamp.hidden = (preview && W / box.w / (H / box.h) > 0.82) || (!preview && box.y + box.h > H * 0.88);
    numbers.set(info, rect.width + ' × ' + rect.height + ' px');
    save.hidden = !(url && preview);
    info.hidden = !save.hidden;
    if (save.hidden) view.removeAttribute('data-xpui-kind');
    else view.dataset.xpuiKind = 'quiet';
    stamp.textContent = preview ? 'Drag to pan' : 'Drag to crop';
    surface.setAttribute('aria-description', numbers.text(info) + ' at ' + rect.x + ', ' + rect.y);
    host.toggleAttribute('data-preview', preview);
    view.say(preview ? 'Edit crop' : 'Preview');
    view.setAttribute('aria-label', preview ? 'Edit crop' : 'Preview crop');
    sizes.show(formats.indexOf(shape));
    if (options.onCrop) {
      const position = [
        box.w / frame(image, ratios[shape], 1).w,
        (box.x + box.w / 2) / W,
        (box.y + box.h / 2) / H,
      ];
      const cut = url ? '' : [shape, ...position.map((n) => Math.round(n * 1e6))].join(',');
      options.onCrop(artwork, rect, url ? 'Your photo' : image.title, cut, emit);
    }
    if (emit) host.dispatchEvent(new CustomEvent('cropchange', { bubbles: true, detail: rect }));
  }
  function recenter(scale, dx = 0, dy = 0) {
    box = frame(image, ratios[shape], scale, box.x + box.w / 2 + dx, box.y + box.h / 2 + dy);
    paint();
  }
  function toggle() {
    preview = !preview;
    paint(false);
  }
  function restore() {
    preview = false;
    shape = initial;
    box = start();
    paint();
  }
  surface.onkeydown = (e) => {
    if (drag || e.ctrlKey || e.metaKey || e.altKey) return;
    const d = e.shiftKey ? 20 : 1;
    const arrows = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] };
    const scale = box.w / frame(image, ratios[shape], 1).w;
    if (e.key === 'Home') restore();
    else if (e.key === 'Enter' || e.key === ' ') toggle();
    else if (e.key === 'Escape' && preview) toggle();
    else if (Object.hasOwn(arrows, e.key)) recenter(scale, ...arrows[e.key]);
    else if (['+', '=', '-', '_'].includes(e.key))
      recenter(scale + (['+', '='].includes(e.key) ? 0.05 : -0.05));
    else return;
    e.preventDefault();
  };
  // Normalize to the artwork instead of screen pixels, even in a scaled preview.
  function point(e) {
    const r = surface.getBoundingClientRect();
    return [((e.clientX - r.left) * W) / r.width, ((e.clientY - r.top) * H) / r.height];
  }
  surface.onpointerdown = (e) => {
    if (drag || !e.isPrimary || e.button !== 0) return;
    const [x, y] = point(e);
    surface.setPointerCapture(e.pointerId);
    const corner = e.target.closest('[data-corner]')?.dataset.corner;
    const grip = e.target.closest('[data-corner],.xpui-crop-grip');
    drag = { x, y, corner, original: box, box, id: e.pointerId, intent: gesture(e, grip || surface) };
    if (preview) return;
    if (!border.contains(e.target)) {
      drag.box = frame(image, ratios[shape], box.w / frame(image, ratios[shape], 1).w, x, y);
    }
  };
  surface.onpointermove = (e) => {
    if (drag?.id !== e.pointerId) return;
    const [x, y] = point(e),
      dx = x - drag.x,
      dy = y - drag.y;
    if (!drag.intent.move(e)) return;
    surface.toggleAttribute('data-drag', true);
    if (preview) {
      const b = drag.original;
      const zoom = Math.min(W / b.w, H / b.h);
      box = frame(
        image,
        ratios[shape],
        b.w / frame(image, ratios[shape], 1).w,
        b.x + b.w / 2 - dx / zoom,
        b.y + b.h / 2 - dy / zoom,
      );
      paint();
      return;
    }
    const b = drag.box;
    if (drag.corner) box = stretch(image, b, drag.corner, dx, dy);
    else
      box = frame(
        image,
        ratios[shape],
        b.w / frame(image, ratios[shape], 1).w,
        b.x + b.w / 2 + dx,
        b.y + b.h / 2 + dy,
      );
    paint();
  };
  surface.onpointerup =
    surface.onlostpointercapture =
    surface.onpointercancel =
      (e) => {
        if (drag?.id !== e.pointerId) return;
        surface.removeAttribute('data-drag');
        if (e.type !== 'pointerup') {
          if (drag.intent.moved) {
            box = drag.original;
            paint();
          }
        } else if (drag.intent.tap) {
          if (preview) toggle();
          else if (box !== drag.box) {
            box = drag.box;
            paint();
          }
        }
        drag = null;
      };
  paint(false);
  return {
    get value() {
      return pixels(box);
    },
    reset: restore,
    destroy() {
      view.destroy();
      save.destroy();
      ++request;
      if (url) URL.revokeObjectURL(url);
      numbers.destroy();
    },
  };
}
