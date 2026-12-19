import { h } from '../../pieces/core.js';
import { choices } from '../specimen.js';
import { studio, select, plate, aim, row, head } from '../studio.js';

export const id = 'light-beams',
  name = 'Light beams',
  about = 'Aim the lights';
export const use =
  'Move the spotlight over the stage or pick a light cue. Arrow keys move the rig. Home brings it back to center.';
export const keys = [
  ['Arrow keys', 'Move across the field'],
  ['Home', 'Return to the center'],
];
export const settings = (t) => [
  select(t, 'mode', 'Cue', 'violet', ['Violet', 'Amber', 'Ice'], 'Choose the starting cue.'),
];
export const variants = [
  ['Violet', { mode: 'violet' }],
  ['Amber', { mode: 'amber' }],
  ['Ice', { mode: 'ice' }],
];
export const connect = `const demo = document.querySelector('#light-beams');
mount(demo, [], demo.dataset);
demo.addEventListener('lightbeamschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'lightbeamschange');
  let index = Math.max(0, ['violet', 'amber', 'ice'].indexOf(options.mode));
  const board = plate('Spotlights'),
    { el, ctx } = board;
  const names = ['Violet', 'Amber', 'Ice'],
    colors = ['155,125,255', '255,145,69', '88,207,255'];
  const group = choices('Light cue', names, (i) => {
    index = i;
    group.show(i);
    move();
  });
  const move = aim(board, 'Light rig', onClose, (x, y, send) => {
    ctx.fillStyle = '#0c0c16';
    ctx.fillRect(0, 0, 380, 228);
    const color = colors[index];
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = -2; i <= 2; i++) {
      const source = 190 + i * 68,
        end = x + i * (12 + y * 0.28);
      const beam = ctx.createLinearGradient(0, 0, 0, 228);
      beam.addColorStop(0, 'rgba(' + color + ',.9)');
      beam.addColorStop(0.6, 'rgba(' + color + ',.22)');
      beam.addColorStop(1, 'rgba(' + color + ',0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(source - 4, 0);
      ctx.lineTo(source + 4, 0);
      ctx.lineTo(end + 43, 228);
      ctx.lineTo(end - 43, 228);
      ctx.fill();
    }
    const pool = ctx.createRadialGradient(x, 209, 0, x, 209, 135);
    pool.addColorStop(0, 'rgba(' + color + ',.68)');
    pool.addColorStop(1, 'rgba(' + color + ',0)');
    ctx.translate(0, 167);
    ctx.scale(1, 0.2);
    ctx.fillStyle = pool;
    ctx.fillRect(0, 40, 380, 245);
    ctx.restore();
    if (send) emit({ x, y, cue: names[index] });
  });
  host.replaceChildren(h('div', { class: 'rig' }, el, head('Limen')), group.row);
  group.show(index);
  move(135, 100, false);
  return { destroy: dispose };
}
