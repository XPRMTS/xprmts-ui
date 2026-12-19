import { run, Spring } from '../../pieces/core.js';
import { key, choices } from '../specimen.js';
import { studio, select, row, drawing } from '../studio.js';

export const id = 'changing-icon',
  name = 'Changing icon',
  about = 'Morph';
export const use =
  'Press the icon to move between a plus, a check and a close mark. Switch directly between states to reverse the strokes midflight.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'mode', 'Symbol', 'add', ['Add', 'Done', 'Close'], 'Choose the starting symbol.'),
];
export const variants = [
  ['Add', { mode: 'add' }],
  ['Done', { mode: 'done' }],
  ['Close', { mode: 'close' }],
];
export const connect = `const demo = document.querySelector('#changing-icon');
mount(demo, [], demo.dataset);
demo.addEventListener('changingiconchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, pop, dispose, onClose } = studio(host, id, 'changingiconchange');
  const names = ['Add', 'Done', 'Close'];
  const forms = [
    [
      [20, 50, 80, 50],
      [50, 20, 50, 80],
    ],
    [
      [18, 51, 39, 72],
      [39, 72, 83, 28],
    ],
    [
      [24, 24, 76, 76],
      [76, 24, 24, 76],
    ],
  ];
  let index = Math.max(0, ['add', 'done', 'close'].indexOf(options.mode)),
    running = false,
    dead = false;
  const springs = forms[index].flat().map((x) => new Spring(x, 22));
  const icon = drawing('Current symbol', '<path/><path/>', 100);
  icon.firstChild.setAttribute('viewBox', '0 0 100 100');
  const button = key('Next symbol', icon, () => set((index + 1) % 3), 'morph');
  const group = choices('Symbol', names, set);
  function tick(dt) {
    if (dead) return false;
    running = springs.map((v) => v.step(dt)).some(Boolean);
    const x = springs.map((v) => v.x);
    icon
      .querySelectorAll('path')
      .forEach((el, i) => el.setAttribute('d', 'M' + x.slice(i * 4, i * 4 + 4).join(' ')));
    return running;
  }
  function set(i) {
    index = i;
    group.show(index);
    forms[i].flat().forEach((x, j) => (springs[j].to = x));
    if (!running) {
      running = true;
      run(tick);
    }
    pop(button, 0.9);
    emit({ symbol: names[index] });
  }
  host.replaceChildren(button, group.row);
  tick(0.01);
  group.show(index);
  onClose(() => (dead = true));
  return { destroy: dispose };
}
