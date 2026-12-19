import { choices } from '../specimen.js';
import { studio, select, stack, row, panel, state, reveal } from '../studio.js';
import { line, tile, heading, tabbed } from '../workshop.js';

export const id = 'team-members',
  name = 'Team members',
  about = 'Change access';
export const use =
  'Pick a teammate and change their role. The sample remembers each choice until the page closes.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Mina', 'Jae', 'Noa'];
export const settings = (t) => [select(t, 'mode', 'Person', 'mina', modes, 'Choose the starting person.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#team-members');
mount(demo, [], demo.dataset);
demo.addEventListener('teammemberschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'teammemberschange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const roles = ['Can edit', 'Can view', 'Removed'],
    people = [0, 1, 1],
    note = state(''),
    picker = tabbed('Member', modes, index, (i) => {
      index = i;
      draw();
    }),
    access = choices('Access', roles, (i) => {
      people[index] = i;
      draw();
      emit({ name: modes[index], access: roles[i] });
    });
  const who = panel();
  function draw() {
    access.show(people[index]);
    who.replaceChildren(
      line(tile(modes[index][0]), stack(modes[index], ['Press', 'Studio', 'Design'][index])),
    );
    note.textContent = modes[index] + ' · ' + roles[people[index]];
    reveal(who);
  }
  host.replaceChildren(heading('Team', '03'), picker, who, access.row, note);
  draw();
  return { destroy: dispose };
}
