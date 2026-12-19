import { choices } from '../specimen.js';
import { studio, select, row, head, reveal } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { meter } from '../workshop.js';

export const id = 'onboarding-questions',
  name = 'Onboarding questions',
  about = 'Tailor a setup';
export const use = 'Choose a medium and your experience level. The last step summarizes both choices.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Print', 'Web', 'Both'];
export const settings = (t) => [select(t, 'mode', 'Use', 'print', modes, 'Choose the starting use.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#onboarding-questions');
mount(demo, [], demo.dataset);
demo.addEventListener('onboardingquestionschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'onboardingquestionschange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const prompt = head('What do you make?'),
    picks = choices('Use', modes, (i) => {
      answer = i;
      picks.show(i);
    }),
    level = choices('Experience', ['New', 'Regular'], (i) => {
      skill = i;
      level.show(i);
    }),
    track = meter(33);
  let stage = 0,
    answer = index,
    skill = 0;
  const action = primary(onClose, ['Next', 'Finish', 'Restart'], () => {
    stage = (stage + 1) % 3;
    draw();
    if (stage === 2) emit({ use: modes[answer], skill });
  });
  function draw() {
    prompt.textContent = [
      'What do you make?',
      'How often?',
      modes[answer] + ' · ' + (skill ? 'Regular' : 'New'),
    ][stage];
    track.set(((stage + 1) * 100) / 3);
    picks.row.hidden = stage !== 0;
    level.row.hidden = stage !== 1;
    picks.show(answer);
    level.show(skill);
    action.say(['Next', 'Finish', 'Restart'][stage]);
    reveal(prompt);
  }
  host.replaceChildren(track, prompt, picks.row, level.row, action);
  draw();
  return { destroy: dispose };
}
