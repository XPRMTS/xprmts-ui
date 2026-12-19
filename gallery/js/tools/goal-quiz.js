import { h } from '../../pieces/core.js';
import { key, mark } from '../specimen.js';
import { studio, photo, select, icons } from '../studio.js';

export const id = 'goal-quiz',
  name = 'Goal quiz',
  about = 'Find your print';
export const use = 'Make two visual choices to find a print. Go back to try another pairing or start again.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'step', 'Start', 'mood', ['Mood', 'Palette', 'Result'], 'Open the quiz on this step.'),
];
export const variants = [
  ['Warm or cool', { step: 'palette' }],
  ['Quiet blue', { step: 'result', answers: [1, 1] }],
  ['High energy', { step: 'result', answers: [0, 0] }],
];
export const connect = `const demo = document.querySelector('#goal-quiz');
mount(demo, pictures, demo.dataset);
demo.addEventListener('printmatch', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, pop, dispose } = studio(host, id, 'printmatch');
  const answers = options.answers?.slice() ?? [0, 1];
  let step = Math.max(0, ['mood', 'palette', 'result'].indexOf(options.step));
  const progress = h('span', { class: 'st-sub' }),
    heading = h('strong', { role: 'status' }),
    content = h('div', { class: 'quiz-space' });
  const back = key('Back', [mark(icons.undo), 'Back'], () => {
    step--;
    render(true);
  });
  const top = h('div', { class: 'xpui-tool-row' }, progress, back);
  host.replaceChildren(top, heading, content);
  function render(changed) {
    const match = pictures[answers[0] * 2 + answers[1]];
    progress.textContent = step === 2 ? 'Your match' : 'Question ' + (step + 1) + ' of 2';
    back.disabled = step === 0;
    heading.textContent = step === 2 ? match.name : ['How should it feel?', 'Which palette?'][step];
    if (step < 2) {
      const buttons = ['Electric', 'Quiet', 'Warm', 'Cool'].slice(step * 2, step * 2 + 2).map((s, i) => {
        const pic = pictures[step === 0 ? i * 2 + 1 : answers[0] * 2 + i];
        return key(
          s,
          [photo(pic), h('span', {}, s)],
          () => {
            answers[step++] = i;
            render(true);
          },
          'st-cut',
        );
      });
      content.replaceChildren(...buttons);
    } else {
      const reset = key(
        'Start again',
        [photo(match), h('span', {}, 'Start again')],
        () => {
          step = 0;
          render(true);
        },
        'st-cut',
      );
      content.replaceChildren(reset);
      if (changed)
        emit({
          mood: ['Electric', 'Quiet'][answers[0]],
          palette: ['Warm', 'Cool'][answers[1]],
          title: match.name,
        });
    }
    if (changed) {
      content.firstElementChild.focus({ preventScroll: true });
      pop(content, 0.96);
    }
  }
  render(false);
  return { destroy: dispose };
}
