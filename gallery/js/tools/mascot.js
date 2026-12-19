import { key } from '../specimen.js';
import { studio, select, row, code, state, drawing } from '../studio.js';

export const id = 'mascot',
  name = 'Mascot',
  about = 'Wake a friend';
export const use = 'Pet Pip to change its expression.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Calm', 'Happy', 'Sleepy'];
export const settings = (t) => [select(t, 'mode', 'Mood', 'calm', modes, 'Choose the starting mood.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#mascot');
mount(demo, [], demo.dataset);
demo.addEventListener('mascotchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, pop, dispose } = studio(host, id, 'mascotchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const states = ['Waiting', 'Complete', 'Idle'];
  const task = states.findIndex((v) => v.toLowerCase() === options.task);
  if (task >= 0) index = task;
  const face = drawing(
      'A little studio companion',
      '<g class="friend"><path fill="currentColor" d="M62 128Q32 94 52 54L59 14Q91 14 111 40Q150 25 189 40Q209 14 241 14L248 54Q268 94 238 128Q214 156 150 156Q86 156 62 128Z"/><g class="eyes" fill="var(--surface)"><ellipse cx="107" cy="83" rx="15" ry="24"/><ellipse cx="193" cy="83" rx="15" ry="24"/></g><path class="smile" d="M136 106Q150 121 164 106" stroke="var(--surface)" stroke-width="6" fill="none" stroke-linecap="round"/></g>',
    ),
    stage = key(
      'Pet companion',
      face,
      () => {
        pop(face, 0.86);
        show((index + 1) % 3);
      },
      'pet',
    ),
    note = state('');
  function show(i) {
    index = i;
    stage.dataset.mood = i;
    note.textContent = modes[i] + ' · ' + states[i];
    emit({ mood: modes[i], task: states[i].toLowerCase() });
  }
  host.replaceChildren(stage, row(code('Pip'), note));
  show(index);
  return { destroy: dispose };
}
