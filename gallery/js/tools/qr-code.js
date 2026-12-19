import { encode } from '../gallery-codes.js';
import { h } from '../../pieces/core.js';
import { captionField } from '../preview-field.js';
import { choices, key, mark } from '../specimen.js';
import { studio, select, watchInk } from '../studio.js';
import { actionKey } from '../studio-action.js';

export const id = 'qr-code',
  name = 'QR code',
  about = 'Scan a link';
export const use =
  'Choose a destination or enter your own link. Tap the code to enlarge it, or save a scalable SVG for print.';
export const keys = [
  ['Enter', 'Enlarge a valid link from the editor.'],
  ['Escape', 'Close the enlarged code.'],
];
const modes = ['Gallery', 'Docs', 'Recent'];
const links = ['https://ui.xprmts.com', 'https://ui.xprmts.com/docs', 'https://ui.xprmts.com/recent'];
export const settings = (t) => [
  select(t, 'mode', 'Destination', 'gallery', modes, 'Choose the starting destination.'),
];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#qr-code');
mount(demo, [], { url: 'https://example.com/portfolio' });
demo.addEventListener('qrcodechange', e => {
  console.log(e.detail.url);
});`;

// Join neighboring modules, round exposed corners and keep the four-module margin clear.
function symbol(url) {
  const { data, size } = encode(url, { ecc: 'M', border: 4 });
  const far = size - 11;
  let path = '';
  for (let y = 4; y < size - 4; y++)
    for (let x = 4; x < size - 4; x++) {
      if (!data[y][x] || (y < 11 && (x < 11 || x >= far)) || (x < 11 && y >= far)) continue;
      if (size > 53) {
        path += 'M' + x + ' ' + y + 'h1v1h-1Z';
        continue;
      }
      const top = data[y - 1][x],
        right = data[y][x + 1],
        bottom = data[y + 1][x],
        left = data[y][x - 1];
      path +=
        'M' +
        (x + 0.5) +
        ' ' +
        y +
        (top || right ? 'h.5v.5' : 'q.5 0 .5 .5') +
        (right || bottom ? 'v.5h-.5' : 'q0 .5-.5 .5') +
        (bottom || left ? 'h-.5v-.5' : 'q-.5 0-.5-.5') +
        (left || top ? 'v-.5h.5' : 'q0-.5 .5-.5') +
        'Z';
    }
  const eyes = [
    [4, 4],
    [far, 4],
    [4, far],
  ]
    .map(
      ([x, y]) =>
        `<rect x="${x + 0.5}" y="${y + 0.5}" width="6" height="6" rx="1.45" fill="none" stroke-width="1"/>
     <rect x="${x + 2}" y="${y + 2}" width="3" height="3" rx=".85" stroke="none"/>`,
    )
    .join('');
  return ({ hue, saturation }) => {
    const ink = (light) => 'hsl(' + hue + ', ' + saturation + '%, ' + light + '%)';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="1024" height="1024" role="img" aria-label="QR code">
      <rect width="${size}" height="${size}" fill="${ink(98)}"/>
      <path fill="${ink(13)}" ${size > 53 ? 'shape-rendering="crispEdges"' : 'stroke="' + ink(13) + '" stroke-width=".035"'} d="${path}"/>
      <g fill="${ink(25)}" stroke="${ink(25)}">${eyes}</g></svg>`;
  };
}

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'qrcodechange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  let editing = typeof options.url === 'string',
    palette,
    render,
    url,
    frame;
  const field = captionField('Your link', false);
  const input = field.input;
  input.type = 'url';
  input.inputMode = 'url';
  input.placeholder = 'https://example.com';
  input.removeAttribute('maxlength');
  input.value = editing ? options.url : '';
  const presets = choices('Destination', modes, (i) => {
    index = i;
    presets.show(i);
    update(true);
  });
  const plate = h('span', { class: 'qr-print' });
  const enlarge = key('Enlarge QR code', plate, open, 'qr-stage');
  enlarge.setAttribute('aria-haspopup', 'dialog');
  const link = h('a', { target: '_blank', rel: 'noopener noreferrer', class: 'qr-link' });
  const error = h('span', { role: 'status', class: 'qr-message' });
  const dialog = h('dialog', { class: 'qr-dialog', 'aria-label': 'Scan this link' });
  const large = h('div', { class: 'qr-large' });
  const close = actionKey(null, 'Close', () => dialog.close(), { className: 'qr-close' });
  dialog.append(large, h('span', { class: 'qr-address' }), close);
  dialog.onclick = (e) => {
    if (e.target === dialog) dialog.close();
  };
  const edit = actionKey(
    null,
    'Your link',
    () => {
      editing = !editing;
      update(true);
      if (editing) input.focus();
    },
    { className: 'qr-edit', slice: 'none' },
  );
  const save = actionKey(
    'Save SVG',
    [mark('M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4'), 'Save SVG'],
    () => {
      const href = URL.createObjectURL(new Blob([render(palette)], { type: 'image/svg+xml' }));
      h('a', { href, download: 'qr-' + new URL(url).hostname + '.svg' }).click();
      save.motion.done();
      setTimeout(() => URL.revokeObjectURL(href), 30000);
    },
    { done: 'Saved' },
  );
  function open() {
    if (!url) return;
    large.innerHTML = render(palette);
    dialog.querySelector('.qr-address').textContent = url;
    dialog.showModal();
  }
  function paint() {
    if (!render) return;
    plate.innerHTML = render(palette);
    if (dialog.open) large.innerHTML = plate.innerHTML;
  }
  function update(send) {
    cancelAnimationFrame(frame);
    field.root.hidden = !editing;
    presets.row.hidden = editing;
    edit.say(editing ? 'Presets' : 'Your link');
    const raw = editing ? input.value.trim() : links[index];
    let next = '',
      message = '';
    try {
      const parsed = new URL(raw);
      if (!['https:', 'http:'].includes(parsed.protocol) || parsed.username || parsed.password) throw Error();
      next = raw === parsed.origin ? raw : parsed.href;
    } catch {
      message = raw ? 'Use a full http or https link.' : 'Enter a link to create a code.';
    }
    if (next.length > 256) {
      message = 'Use a shorter link (up to 256 bytes).';
      next = '';
    }
    input.setAttribute('aria-invalid', String(!!raw && !next));
    error.textContent = message;
    error.hidden = !!next;
    link.hidden = save.disabled = enlarge.disabled = !next;
    if (next === url) return;
    url = next;
    save.motion.reset();
    if (!url) {
      render = null;
      link.removeAttribute('href');
      link.textContent = '';
      plate.replaceChildren(mark('M9 15l6-6M7 11l-2 2a4 4 0 0 0 6 6l2-2M11 7l2-2a4 4 0 0 1 6 6l-2 2'));
      return;
    }
    link.href = link.textContent = link.title = url;
    render = symbol(url);
    paint();
    if (send) emit({ url });
  }
  input.oninput = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => update(true));
  };
  input.onkeydown = (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      update(true);
      open();
    }
  };
  host.replaceChildren(
    enlarge,
    presets.row,
    field.root,
    link,
    error,
    h('div', { class: 'qr-actions' }, edit, save),
    dialog,
  );
  onClose(
    watchInk(host, (value) => {
      palette = value;
      paint();
    }),
  );
  onClose(() => {
    cancelAnimationFrame(frame);
    if (dialog.open) dialog.close();
    for (const api of [field.api, edit, save, close]) api.destroy();
  });
  presets.show(index);
  update(false);
  return { destroy: dispose };
}
