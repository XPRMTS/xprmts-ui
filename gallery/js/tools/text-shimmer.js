import { accepts, text_shimmer as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { action as primary } from '../studio-action.js';
import { h } from '../../pieces/core.js';
import { studio, select, motion } from '../studio.js';

export const id = 'text-shimmer',
  name = 'Text shimmer',
  about = 'Light a status';
export const use = 'Step through a print render. The sweep stops when the proof is ready.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(
    t,
    'stage',
    'Render stage',
    'paper',
    ['Paper', 'Ink', 'Proof'],
    'Start with the paper, ink or finished proof.',
  ),
];
export const variants = [
  ['Paper', { stage: 'paper' }],
  ['Ink', { stage: 'ink' }],
  ['Ready', { stage: 'proof' }],
];
export const connect = `const demo = document.querySelector('#text-shimmer');
mount(demo, [], demo.dataset);
demo.addEventListener('renderstep', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(host, 'Check the input. Give three short stage labels ending with the completed state.');

  const { emit, dispose, onClose } = studio(host, id, 'renderstep');
  let step = ['paper', 'ink', 'proof'].indexOf(options.stage ?? 'paper'),
    phase = 0;
  const title = h('strong', { role: 'status' }),
    stamp = h(
      'div',
      { class: 'stamp', 'aria-hidden': true },
      Array.from({ length: 14 }, (_, i) => h('i', { style: '--i:' + i })),
    );
  const button = primary(onClose, ['Next step', 'Replay'], () => {
    step = (step + 1) % 3;
    render();
    emit({ step: step + 1, status: title.textContent });
  });
  const label = h('span', { class: 'st-sub' });
  host.replaceChildren(
    h('div', { class: 'st-surface' }, stamp, title),
    h('div', { class: 'xpui-tool-row' }, label, button),
  );
  const play = motion(title, onClose, (dt) => {
    phase = (phase + dt * 0.48) % 1;
    title.style.backgroundPositionX = 100 * (1 - phase) + '%';
  });
  function render() {
    title.textContent = input?.stages[step] ?? ['Sizing paper', 'Mixing ink', 'Proof ready'][step];
    label.textContent = 'Step ' + (step + 1) + ' of 3';
    button.say(step === 2 ? 'Replay' : 'Next step');
    title.classList.toggle('busy', step < 2);
    stamp.style.setProperty('--angle', [2, 6, 12][step] + 'deg');
    play(step < 2);
  }
  render();
  return { destroy: dispose };
}
