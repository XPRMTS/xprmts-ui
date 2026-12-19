import { captionField } from '../preview-field.js';
import { clamp } from '../../pieces/core.js';
import { studio, select, plate, noise, row, code, rail } from '../studio.js';
import { label, slide } from '../workshop.js';

export const id = 'word-of-ash',
  name = 'Word of ash',
  about = 'Scatter letters';
export const use =
  'Type a word. Break it into drifting particles and reassemble it. Drag across the drawing or use the slider.';
export const keys = [['Keyboard', 'Arrow keys adjust the slider.']];
const modes = ['Early', 'Half', 'Late'];
export const settings = (t) => [select(t, 'mode', 'Decay', 'early', modes, 'Choose the starting decay.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#word-of-ash');
mount(demo, [], demo.dataset);
demo.addEventListener('wordofashchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'wordofashchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const board = plate('Erosion'),
    { el, ctx } = board;

  const value = code(''),
    control = rail('Erosion', [25, 50, 80][index], 100, (v) => show(v, true));
  const word = captionField('Word to scatter');
  word.input.value = 'ASH';
  word.input.maxLength = 8;
  word.input.oninput = () => show(+control.value, true);
  onClose(() => word.api.destroy());
  function show(v, send) {
    const f = v / 100;
    ctx.clearRect(0, 0, 380, 228);
    ctx.save();
    ctx.fillStyle = '#101018';
    ctx.fillRect(0, 0, 380, 228);
    ctx.fillStyle = '#ffb189';
    ctx.font = 'bold 122px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(word.input.value.trim() || 'ASH', 190, 154, 340);
    const rand = noise(987);
    const img = ctx.getImageData(0, 0, 760, 456);
    for (let u = 0; u < 380; u += 2)
      for (let v = 0; v < 200; v += 2) {
        if (img.data[(v * 760 + u) * 8] < 60) continue;
        const dist = f * 423 - u + rand() * 40;
        if (dist < 0) continue;
        ctx.fillStyle = '#101018';
        ctx.fillRect(u, v, 2, 2);
        ctx.globalAlpha = Math.max(0, 1 - dist / 380);
        ctx.fillStyle = rand() > 0.4 ? '#ffa976' : '#f8ddcc';
        ctx.fillRect(u + rand() * dist * 0.46, v - rand() * dist * 0.54, 1.6, 1.6);
        ctx.globalAlpha = 1;
      }
    ctx.restore();
    value.textContent = v + '%';
    control.value = v;
    if (send) emit({ value: v });
  }
  let current = +control.value;
  slide(
    el,
    'x',
    (f) => show(Math.round(clamp(f, 0, 1) * 100), true),
    () => {},
    true,
  );
  host.replaceChildren(word.root, el, row(label('Erosion'), value), control);
  show(current, false);
  return { destroy: dispose };
}
