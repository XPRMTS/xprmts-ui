import { h } from '../../pieces/core.js';
import { key, mark, press, choices } from '../specimen.js';
import { studio, stack, select, icons, row, pile, head, state } from '../studio.js';

export const id = 'share-with-people',
  name = 'Share with people',
  about = 'Set access';
export const use =
  'Select a collaborator and change their access to a proof. These permissions stay in the demo.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'mode', 'Access', 'view', ['View', 'Edit', 'None'], 'Choose the starting access.'),
];
export const variants = [
  ['View', { mode: 'view' }],
  ['Edit', { mode: 'edit' }],
  ['None', { mode: 'none' }],
];
export const connect = `const demo = document.querySelector('#share-with-people');
mount(demo, [], demo.dataset);
demo.addEventListener('sharewithpeoplechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, pop, dispose } = studio(host, id, 'sharewithpeoplechange');
  const names = ['Alex', 'Noa', 'Kai'],
    roles = ['View', 'Edit', 'None'],
    access = [Math.max(0, ['view', 'edit', 'none'].indexOf(options.mode)), 1, 0];
  let selected = 0;
  const title = state('');
  const people = names.map((s, i) =>
    key(
      null,
      [h('span', { class: 'st-tile', 'aria-hidden': true }, s[0]), stack(s, ''), mark(icons.check)],
      () => {
        selected = i;
        show();
      },
      'st-wide',
    ),
  );
  const group = choices('Access', roles, (i) => {
    access[selected] = i;
    show();
    pop(people[selected].firstChild);
    emit({ person: names[selected], role: roles[i] });
  });
  function show() {
    group.show(access[selected]);
    title.textContent = 'Access for ' + names[selected];
    people.forEach((b, i) => {
      press(b, i === selected);
      b.querySelector('.st-stack span').textContent = ['Can view', 'Can edit', 'No access'][access[i]];
    });
  }
  host.replaceChildren(head('Share color proof'), pile(...people), pile(title, group.row));
  show();
  return { destroy: dispose };
}
