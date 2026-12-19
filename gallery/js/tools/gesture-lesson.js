import { clamp } from '../../pieces/core.js';
import { mark, key } from '../specimen.js';
import { studio, select, icons, row, state } from '../studio.js';
import { slide } from '../workshop.js';

export const id = 'gesture-lesson',
  name = 'Gesture lesson',
  about = 'Practice a swipe';
export const use =
  'Swipe a quarter of the pad in the indicated direction. The meter shows your distance. Tapping or pressing Enter completes the accessible alternative.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Left', 'Right', 'Down'];
export const settings = (t) => [select(t, 'mode', 'Gesture', 'left', modes, 'Choose the starting gesture.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#gesture-lesson');
mount(demo, [], demo.dataset);
demo.addEventListener('gesturelessonchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'gesturelessonchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const prompt = state('Swipe ' + modes[index].toLowerCase()),
    pad = key('Complete gesture', mark(icons.arrow), complete, 'lesson');
  let progress = 0;
  function meter(value) {
    pad.style.setProperty('--distance', Math.min(100, Math.max(0, value * 100)) + '%');
  }
  function complete() {
    meter(1);
    prompt.textContent = 'Gesture complete';
    pad.classList.add('success');
    emit({ gesture: modes[index] });
  }
  pad.dataset.axis = index;
  slide(
    pad,
    index === 2 ? 'y' : 'x',
    (d) => {
      progress = d * (index === 0 ? -1 : 1);
      pad.classList.remove('success');
      meter(progress * 4);
      prompt.textContent =
        progress < 0
          ? 'Swipe ' + modes[index].toLowerCase() + ' instead'
          : progress >= 0.25
            ? 'Release to finish'
            : Math.floor(progress * 400) + '% of the swipe';
      pad.style.setProperty('--shift', clamp(progress, -0.25, 0.25) * 84 + 'px');
    },
    (cancel) => {
      if (progress >= 0.25 && !cancel) complete();
      else {
        meter(0);
        prompt.textContent = cancel
          ? 'Swipe cancelled'
          : progress < 0
            ? 'Swipe ' + modes[index].toLowerCase() + ' instead'
            : 'Try a longer swipe';
      }
      pad.style.setProperty('--shift', '0px');
    },
  );
  const reset = key('Reset', 'Reset', () => {
    meter(0);
    prompt.textContent = 'Swipe ' + modes[index].toLowerCase();
    pad.classList.remove('success');
  });
  host.replaceChildren(pad, row(prompt, reset));
  return { destroy: dispose };
}
