import { h, still } from '../../pieces/core.js';
import { key, mark, arrow } from '../specimen.js';
import { studio, photo, select, icons, motion } from '../studio.js';

export const id = 'moving-strip',
  name = 'Moving strip',
  about = 'Loop prints';
export const use = 'Pause the strip to study a print. Use the arrows to line up one print at a time.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'flow', 'Direction', 'left', ['Left', 'Right'], 'Set which way the prints move.'),
  t.B('pause', 'Hold still', false, 'Start with the first print in place.'),
];
export const variants = [
  ['First frame', { pause: true }],
  ['Reverse', { flow: 'right', index: 1 }],
  ['Contact sheet', { index: 2, pause: true }],
];
export const connect = `const demo = document.querySelector('#moving-strip');
mount(demo, pictures, demo.dataset);
demo.addEventListener('stripchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, pop, dispose, onClose } = studio(host, id, 'stripchange');
  const pics = pictures.slice(0, 4),
    direction = options.flow === 'right' ? -1 : 1;
  let offset = options.index ?? 0,
    paused = String(options.pause) === 'true',
    over = false;
  const track = h(
    'div',
    { class: 'track' },
    [...pics, ...pics].map((pic, i) =>
      h('div', { class: 'st-cut', 'aria-hidden': i >= 4 }, photo(pic), h('span', {}, '0' + ((i % 4) + 1))),
    ),
  );
  const frame = h('div', { class: 'reel' }, track);
  const button = key('Pause', 'Pause', () => {
    paused = !paused;
    update(true);
  });
  const label = h('span', { class: 'st-sub' });
  host.replaceChildren(
    frame,
    h(
      'div',
      { class: 'xpui-tool-row' },
      arrow('Previous print', -1, move),
      button,
      label,
      arrow('Next print', 1, move),
    ),
  );
  const play = motion(frame, onClose, (dt) => {
    offset = (offset + dt * direction * 0.32 + 4) % 4;
    track.style.transform = 'translateX(' + -offset * 25 + '%)';
  });
  function update(send = false) {
    const fixed = still.matches;
    button.hidden = fixed;
    button.style.display = fixed ? 'none' : '';
    button.replaceChildren(mark(paused ? icons.play : icons.pause), paused ? 'Play' : 'Pause');
    button.setAttribute('aria-label', paused ? 'Play' : 'Pause');
    label.textContent = direction === 1 ? '4 prints ←' : '4 prints →';
    play(!paused && !over);
    if (send) emit({ position: Math.round(offset) % 4, paused: paused || fixed });
  }
  function move(d) {
    paused = true;
    offset = (Math.round(offset) + d + 4) % 4;
    update(true);
    pop(frame, 0.98);
  }
  frame.onpointerenter = (e) => {
    if (e.pointerType === 'mouse') {
      over = true;
      play(false);
    }
  };
  frame.onpointerleave = () => {
    over = false;
    play(!paused);
  };
  const change = () => update();
  still.addEventListener('change', change);
  onClose(() => still.removeEventListener('change', change));
  update();
  return { destroy: dispose };
}
