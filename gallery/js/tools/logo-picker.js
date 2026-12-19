import { action as primary } from '../studio-action.js';
import { h } from '../../pieces/core.js';
import { key, choices } from '../specimen.js';
import { studio, select, row } from '../studio.js';

export const id = 'logo-picker',
  name = 'Logo picker',
  about = 'Choose a mark';
export const use =
  'Pick a studio mark or open a transparent PNG. Reverse the ink and save the sleeve as a PNG.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'mode', 'Mark', 'orbit', ['Orbit', 'Fold', 'Pulse'], 'Choose the starting mark.'),
];
export const variants = [
  ['Orbit', { mode: 'orbit' }],
  ['Fold', { mode: 'fold' }],
  ['Pulse', { mode: 'pulse' }],
];
export const connect = `const demo = document.querySelector('#logo-picker');
mount(demo, [], demo.dataset);
demo.addEventListener('logopickerchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'logopickerchange');
  let index = Math.max(0, ['orbit', 'fold', 'pulse'].indexOf(options.mode)),
    reversed = false;
  const ring = h(
    'div',
    { class: 'monogram', 'aria-hidden': true },
    Array.from({ length: 16 }, (_, i) => h('i', { style: '--i:' + i })),
  );
  const sleeve = h('div', { class: 'sleeve' }, ring, h('strong', {}, 'XPRMTS'));
  const labels = ['Orbit', 'Fold', 'Pulse'];
  const group = choices('Mark', labels, (i) => {
    revision++;
    custom = false;
    message.textContent = '';
    index = i;
    paint(true);
  });
  const flip = primary(onClose, ['Reverse ink', 'Restore ink'], () => {
    reversed = !reversed;
    paint(true);
  });
  const file = h('input', { type: 'file', accept: 'image/png', hidden: true });
  const message = h('span', { role: 'status' });
  const canvas = h('canvas', { width: 800, height: 800, hidden: true, 'aria-hidden': true });
  const source = h('canvas', { width: 400, height: 400 });
  const open = key('Open PNG', 'Open PNG', () => file.click());
  let revision = 0,
    custom = false;
  onClose(() => revision++);
  file.onchange = async () => {
    const input = file.files[0];
    if (!input) return;
    file.value = '';
    const token = ++revision;
    try {
      if (input.type !== 'image/png' || input.size > 5 * 1024 * 1024) throw Error();
      const bitmap = await createImageBitmap(input);
      if (token !== revision) {
        bitmap.close();
        return;
      }
      const scale = 400 / Math.max(bitmap.width, bitmap.height),
        w = scale * bitmap.width,
        h = scale * bitmap.height;
      const ctx = source.getContext('2d');
      ctx.clearRect(0, 0, 400, 400);
      ctx.drawImage(bitmap, (400 - w) / 2, (400 - h) / 2, w, h);
      bitmap.close();
      custom = true;
      message.textContent = input.name;
      paint(true);
    } catch {
      if (token === revision) message.textContent = 'Choose a transparent PNG under 5 MB.';
    }
  };
  function tinted() {
    const ctx = source.getContext('2d');
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = getComputedStyle(sleeve).color;
    ctx.fillRect(0, 0, 400, 400);
    ctx.globalCompositeOperation = 'source-over';
    return source;
  }
  const save = key('Save PNG', 'Save PNG', () => {
    const ctx = canvas.getContext('2d'),
      style = getComputedStyle(sleeve);
    ctx.fillStyle = style.backgroundColor;
    ctx.fillRect(0, 0, 800, 800);
    ctx.fillStyle = ctx.strokeStyle = style.color;
    const { width, left, top } = sleeve.getBoundingClientRect(),
      ratio = 800 / width;
    const box = (custom ? source : ring).getBoundingClientRect();
    const size = box.width * ratio;
    ctx.save();
    ctx.translate((box.left - left) * ratio + size / 2, (box.top - top) * ratio + size / 2);
    if (custom) ctx.drawImage(tinted(), -size / 2, -size / 2, size, size);
    else
      for (let i = 0; i < 16; i++) {
        ctx.save();
        ctx.rotate((i * [11.25, 5, 22.5][index] * Math.PI) / 180);
        if (index === 2) ctx.translate(0, -0.304 * size);
        const scale = index === 1 ? 0.45 + 0.035 * i : index === 2 ? 0.52 : 1;
        ctx.scale(scale, scale);
        ctx.lineWidth = 1.6 * ratio;
        ctx.beginPath();
        if (index === 1) ctx.roundRect(-size * 0.24, -size * 0.475, size * 0.48, size * 0.95, size * 0.06);
        else ctx.ellipse(0, 0, size * 0.24, size * 0.475, 0, 0, 2 * Math.PI);
        ctx.stroke();
        ctx.restore();
      }
    ctx.restore();
    const label = sleeve.querySelector('strong').getBoundingClientRect();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 56px sans-serif';
    ctx.fillText('XPRMTS', 400, (label.top - top + label.height / 2) * ratio);
    const link = h('a', { download: 'sleeve.png', href: canvas.toDataURL() });
    link.click();
  });
  host.replaceChildren(sleeve, group.row, flip, row(open, save), file, message);
  function paint(send) {
    sleeve.dataset.xpuiMark = labels[index];
    sleeve.classList.toggle('negative', reversed);
    sleeve.firstElementChild.replaceWith(custom ? tinted() : ring);
    group.show(custom ? -1 : index);
    flip.say(reversed ? 'Restore ink' : 'Reverse ink');
    if (send) emit({ mark: custom ? 'Custom' : labels[index], reversed });
  }
  paint(false);
  return { destroy: dispose };
}
