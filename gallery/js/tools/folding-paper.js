import { key } from '../specimen.js';
import { clamp } from '../../pieces/core.js';
import { studio, select, plate, row, code, rail } from '../studio.js';
import { label, slide } from '../workshop.js';

export const id = 'folding-paper',
  name = 'Folding paper',
  about = 'Fold a sheet';
export const use =
  'Explore how the reverse side and shadow change. Drag across the drawing or use the slider.';
export const keys = [['Keyboard', 'Arrow keys adjust the slider.']];
const modes = ['Quarter', 'Half', 'Deep'];
export const settings = (t) => [select(t, 'mode', 'Fold', 'quarter', modes, 'Choose the starting fold.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#folding-paper');
mount(demo, [], demo.dataset);
demo.addEventListener('foldingpaperchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'foldingpaperchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const board = plate('Fold'),
    { el, ctx } = board;

  const value = code(''),
    control = rail('Fold', [25, 50, 80][index], 100, (v) => show(v, true));
  function show(v, send) {
    const f = v / 100;
    ctx.clearRect(0, 0, 380, 228);
    ctx.save();
    ctx.fillStyle = '#101018';
    ctx.fillRect(0, 0, 380, 228);
    ctx.translate(190, 110);
    ctx.rotate(-0.13);
    const fold = 67 - f * 122;
    ctx.fillStyle = '#eee2c7';
    ctx.fillRect(-87, -67, 174, 134);
    ctx.fillStyle = '#b1a0ff';
    ctx.beginPath();
    ctx.moveTo(-87, -67);
    ctx.lineTo(87, -67);
    ctx.lineTo(87, fold);
    ctx.lineTo(-87, fold);
    ctx.fill();
    ctx.fillStyle = '#0e0e16';
    ctx.fillRect(-87, fold, 175, 69 - fold);
    ctx.shadowColor = '#19094099';
    ctx.shadowBlur = 15;
    ctx.fillStyle = '#fbf2d7';
    ctx.beginPath();
    ctx.moveTo(-87, fold);
    ctx.lineTo(87, fold);
    ctx.lineTo(77, fold - 112 * f * (1 - f));
    ctx.lineTo(-76, fold - 112 * f * (1 - f));
    ctx.fill();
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
  const crease = key('Fold in half', 'Fold in half', () => show(50, true), 'ai-command');
  const flat = key('Flatten', 'Flatten', () => show(0, true), 'ai-command');
  host.replaceChildren(row(label('Fold'), value), el, control, row(flat, crease));
  show(current, false);
  return { destroy: dispose };
}
