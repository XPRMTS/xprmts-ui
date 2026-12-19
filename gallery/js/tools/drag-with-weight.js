import { Spring, run, clamp, h } from '../../pieces/core.js';
import { studio, select, row, code, rail } from '../studio.js';
import { key } from '../specimen.js';
import { slide, label } from '../workshop.js';

export const id = 'drag-with-weight',
  name = 'Drag with weight',
  about = 'Feel inertia';
export const use = 'Drag the target across the tracks. Compare how quickly iron, stone and cork catch up.';
export const keys = [['Keyboard', 'Use Enter to move or the arrow keys on the slider.']];
const modes = ['Iron', 'Stone', 'Cork'];
export const settings = (t) => [select(t, 'mode', 'Mass', 'iron', modes, 'Choose the starting mass.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#drag-with-weight');
mount(demo, [], demo.dataset);
demo.addEventListener('dragwithweightchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'dragwithweightchange');
  const index = Math.max(
    0,
    modes.findIndex((m) => m.toLowerCase() === options.mode),
  );
  const masses = [4, 8, 16].map((speed) => new Spring(0.5, speed));
  const readout = code('50%');
  const beads = masses.map(() => h('span', { class: 'bead' }));
  const tracks = modes.map((name, i) => h('span', { class: 'lane' }, code(name + ' '), beads[i]));
  tracks[index].classList.add('chosen');
  const board = key(
    'Move ' + modes.join(' '),
    tracks,
    () => move(masses[0].to > 0.5 ? 0.13 : 0.87),
    'inertia',
  );
  const control = rail('Position', 50, 100, (v) => move(v / 100));
  let active = false,
    dead = false;
  function paint() {
    beads.forEach((el, i) => (el.style.left = masses[i].x * 100 + '%'));
    board.style.setProperty('--target', masses[0].to * 100 + '%');
  }
  function move(x) {
    const target = clamp(x, 0, 1);
    masses.forEach((m) => (m.to = target));
    control.value = Math.round(target * 100);
    readout.textContent = control.value + '%';
    emit({ position: target });
    if (active) return;
    active = true;
    run((dt) => {
      if (dead) return false;
      active = false;
      for (const m of masses) if (m.step(dt)) active = true;
      paint();
      return active;
    });
  }
  slide(
    board,
    'x',
    (v) => {
      const width = board.getBoundingClientRect().width;
      move((v * width - 24) / (width - 48));
    },
    () => {},
    true,
  );
  host.replaceChildren(row(label('Drag the weights'), readout), board, control);
  paint();
  onClose(() => (dead = true));
  return { destroy: dispose };
}
