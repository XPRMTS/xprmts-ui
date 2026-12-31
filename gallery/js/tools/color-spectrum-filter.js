import { h } from '../../pieces/core.js';
import { key, press, mark } from '../specimen.js';
import { hues, band, isolate } from '../hue-match.js';

export const id = 'color-spectrum-filter',
  name = 'Color spectrum filter',
  about = 'By hue';
export const use =
  'Drag across the spectrum to find a color in the prints. Each percentage measures the area in that hue range. Tap a print to sample its strongest color.';
export const keys = [
  ['Arrows', 'Move one degree'],
  ['Home or End', 'Move to either end of the spectrum'],
  ['Enter or Space', 'Sample a print or toggle the color filter'],
];
export const settings = (t) => [
  t.E(
    'color',
    'Start on',
    '20',
    [
      ['20', 'Orange'],
      ['220', 'Blue'],
      ['350', 'Red'],
    ],
    'Choose a hue on the spectrum.',
  ),
  t.E(
    'width',
    'Hue range',
    '25',
    [
      ['10', 'Narrow'],
      ['25', 'Medium'],
      ['45', 'Wide'],
    ],
    'Match colors to either side of the slider.',
  ),
  t.B('original', 'Full color', false, 'Show the original prints while comparing coverage.'),
];
export const variants = [
  ['Violet', { color: 260, width: 45 }],
  ['Deep blue', { color: 230, width: 10 }],
  ['Originals', { color: 345, original: true }],
];
export const connect = `const filter = document.querySelector('#color-spectrum-filter');
mount(filter, pictures, filter.dataset);
filter.addEventListener('huechange', e => {
  showMatches(e.detail.matches);
});`;
const names = [
  'Red',
  'Orange',
  'Yellow',
  'Lime',
  'Green',
  'Mint',
  'Cyan',
  'Sky blue',
  'Blue',
  'Violet',
  'Magenta',
  'Pink',
];
const W = 160,
  H = 352;
export function mount(host, pictures, options = {}) {
  host.classList.add('xpui-spectrum');
  let filtered = String(options.original) !== 'true',
    dead = false,
    frame = 0;
  const width = [10, 25, 45].includes(+options.width) ? +options.width : 25;
  const label = h('strong'),
    value = h('span');
  const compare = key(
    'Isolate color',
    [mark('M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18m0 0v18M9 4v16M6 6v12'), 'Isolate'],
    () => {
      filtered = !filtered;
      paint(true);
    },
  );
  const slider = h('input', {
    type: 'range',
    min: 0,
    max: 359,
    step: 1,
    value: options.color ?? 20,
    'aria-label': 'Hue',
  });
  const level = h('span', { class: 'xpui-spectrum-level' });
  const rail = h(
    'label',
    { class: 'xpui-spectrum-rail' },
    h('span', { class: 'xpui-spectrum-track' }, level),
    slider,
  );
  const slots = pictures.map((pic) => {
    const canvas = h('canvas', { width: W, height: H, 'aria-hidden': true });
    const text = h('span', { class: 'xpui-spectrum-share' }, '…');
    const button = key(
      'Sample ' + pic.name,
      [canvas, text],
      () => {
        slider.value = String(item.peak);
        paint(true);
      },
      'xpui-spectrum-item',
    );
    button.disabled = true;
    const item = { button, canvas, text, pic };
    return item;
  });
  const result = h('span', { class: 'ec-sr', role: 'status' });
  const title = h('div', { class: 'xpui-spectrum-hue' }, label, value);
  host.replaceChildren(
    h('div', { class: 'xpui-tool-row' }, title, compare),
    h(
      'div',
      { class: 'xpui-spectrum-prints' },
      slots.map((s) => s.button),
    ),
    rail,
    result,
  );

  function paint(emit = false) {
    if (dead) return;
    const hue = +slider.value,
      name = names[Math.round(hue / 30) % 12];
    host.style.setProperty('--hue', hue);
    level.style.left = (hue / 359) * 100 + '%';
    label.textContent = name;
    value.textContent = hue + '°';
    slider.setAttribute('aria-valuetext', name + ' ' + hue + ' degrees');
    press(compare, filtered);
    const matches = [];
    for (const item of slots) {
      if (!item.sample) continue;
      const { sample, bins, source, output, ctx, button, pic, text } = item;
      const portion = bins[hue] / sample.values.length;
      const share = portion > 0 && portion < 0.005 ? '<1%' : Math.round(portion * 100) + '%';
      if (filtered) isolate(sample, source.data, output.data, hue, width);
      ctx.putImageData(filtered ? output : source, 0, 0);
      if (portion >= 0.01) matches.push({ title: pic.title, portion });
      text.textContent = share;
      text.style.setProperty('--share', portion);
      button.toggleAttribute('data-match', portion >= 0.01);
      button.setAttribute('aria-label', 'Sample ' + pic.name + ', ' + share + ' ' + name);
    }
    if (emit) {
      result.textContent = matches.length + ' prints with at least 1% ' + name;
      host.dispatchEvent(
        new CustomEvent('huechange', { bubbles: true, detail: { hue, width, filtered, matches } }),
      );
    }
  }
  slider.addEventListener('input', () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      frame = 0;
      paint(true);
    });
  });
  for (const item of slots) {
    const image = new Image();
    function failed() {
      if (!dead) {
        item.text.textContent = 'N/A';
        result.textContent = 'Cannot sample ' + item.pic.name;
      }
    }
    image.onerror = failed;
    image.onload = () => {
      if (dead) return;
      const ctx = item.canvas.getContext('2d', { willReadFrequently: true });
      const sw = (image.naturalHeight * W) / H;
      ctx.drawImage(image, (image.naturalWidth - sw) / 2, 0, sw, image.naturalHeight, 0, 0, W, H);
      let source;
      try {
        source = ctx.getImageData(0, 0, W, H);
      } catch {
        failed();
        return;
      }
      const sample = hues(source.data),
        bins = band(sample.counts, width);
      const peak = bins.indexOf(Math.max(...bins));
      Object.assign(item, { ctx, source, output: ctx.createImageData(W, H), sample, bins, peak });
      item.button.disabled = !bins[peak];
      if (!frame)
        frame = requestAnimationFrame(() => {
          frame = 0;
          paint();
        });
    };
    image.src = item.pic.src;
  }
  paint();
  return {
    destroy() {
      dead = true;
      cancelAnimationFrame(frame);
    },
  };
}
