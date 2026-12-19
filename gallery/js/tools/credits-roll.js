import { still } from '../../pieces/core.js';
import { studio, select, motion, pile, code, head, rail } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { div, heading } from '../workshop.js';

export const id = 'credits-roll',
  name = 'Credits roll',
  about = 'Play end credits';
export const use =
  'Play or pause the credits. Scrub to a name or move one entry at a time with reduced motion.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Film', 'Album', 'Book'];
export const settings = (t) => [
  select(t, 'mode', 'Production', 'film', modes, 'Choose the starting production.'),
];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#credits-roll');
mount(demo, [], demo.dataset);
demo.addEventListener('creditsrollchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'creditsrollchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const names = [
      ['Director', 'Camera', 'Sound', 'Edit'],
      ['Voice', 'Piano', 'Drums', 'Mix'],
      ['Words', 'Design', 'Art', 'Type'],
    ][index],
    board = pile(
      ...names.map((name, i) => pile(code(name), head(['Lou Park', 'Mae Ellis', 'Ari Fox', 'Kit Neri'][i]))),
      head('Thank you'),
    ),
    stage = div('st-cut cinema', board);
  let progress = 0,
    playing = false;
  const slider = rail('Position', 0, 100, (v) => {
    progress = v;
    set(false);
  });
  const action = primary(onClose, ['Roll credits', 'Pause', 'Continue', 'Replay', 'Next credit'], () => {
    if (progress >= 100) progress = 0;
    if (still.matches) {
      progress += 25;
      set(false);
    } else set(!playing);
  });
  function draw() {
    slider.value = progress;
    board.style.transform = 'translateY(' + -progress * 0.8 + '%)';
  }
  function set(v) {
    playing = v;
    draw();
    action.say(
      progress >= 100
        ? 'Replay'
        : playing
          ? 'Pause'
          : still.matches
            ? 'Next credit'
            : progress
              ? 'Continue'
              : 'Roll credits',
    );
    animate(v);
    emit({ progress, playing });
  }
  const animate = motion(stage, onClose, (dt) => {
    if (playing && dt) {
      progress = Math.min(100, progress + dt * 9);
      draw();
      if (progress >= 100) set(false);
    }
  });
  const reset = () => set(false);
  still.addEventListener('change', reset);
  onClose(() => still.removeEventListener('change', reset));
  host.replaceChildren(heading(modes[index], 'CREDITS'), stage, slider, action);
  set(false);
  return { destroy: dispose };
}
