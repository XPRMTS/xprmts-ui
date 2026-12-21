import { accessSession } from '../board-session.js';
import { h } from '../../pieces/core.js';
import { choices, mark, key, press } from '../specimen.js';
import { studio, select, stack, row, panel, state, reveal, head } from '../studio.js';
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
  const { emit, dispose, onClose } = studio(host, id, 'teammemberschange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const roles = ['Can edit', 'Can view', 'Removed'], people = [0, 1, 1];
  const teams = ['Press', 'Studio', 'Design'];
  const session = accessSession(host, onClose);
  if (session) {
    directory(host, session, roles, emit);
    return { destroy:dispose };
  }
  const note = state(''),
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
    who.replaceChildren(line(tile(modes[index][0]), stack(modes[index], teams[index])));
    note.textContent = modes[index] + ' · ' + roles[people[index]];
    reveal(who);
  }
  host.replaceChildren(heading('Team', '03'), picker, who, access.row, note);
  draw();
  return { destroy: dispose };
}

function directory(host, {data, watch, update}, roles, emit) {
  const count = state('');
  const list = h('div',{class:'access-list'});
  const cards = ['Proof gallery','Source files','Release notes'].map((name,i) => {
    const people = h('span', {class:'space-names'});
    const art = h('span', {class:'space-art','aria-hidden':true});
    const mode = h('span',{class:'space-rule'});
    const root = key(name + ' · Editors only', [art, h('strong',{},name), people], () => {
      card.restricted = !card.restricted;
      update();
      emit({space:name,editorsOnly:card.restricted});
    }, 'space-card');
    art.append(mode);
    const card = {root, people, mode, restricted:i === 1};
    return card;
  });
  const room = h('div',{class:'access-spaces'},cards.map(c => c.root));
  host.classList.add('access-roster');
  host.replaceChildren(row(head('Studio members'),count),list,head('Shared spaces'),room, h('span',{class:'st-sub'},'Select a space to switch between all members and editors only.'));
  function member(m) {
    const picker = choices(m.name + ' access', roles, next => {
      m.role = next;
      picker.show(next);
      person.toggleAttribute('data-removed', next === 2);
      update();
      emit({name:m.name,access:roles[next]});
    });
    picker.show(m.role);
    const badge = h('span',{class:'pass-avatar','aria-hidden':true},m.name[0].toUpperCase());
    const person = row(line(badge,stack(m.name,m.team)),picker.row);
    person.classList.add('access-member');
    return person;
  }
  watch(() => {
    const members = data.members;
    while (list.children.length < members.length) {
      const el = member(members[list.children.length]);
      list.append(el);
      if (list.children.length > 3) reveal(el);
    }
    count.textContent = members.filter(m => m.role !== 2).length + ' active';
    cards.forEach(({root,people,mode,restricted}) => {
      const names = members.filter(m => m.role === 0 || (!restricted && m.role === 1)).map(m => m.name);
      press(root,restricted);
      const lock = 'M5 10h14v11H5z M12 14v3 M8 10V7a4 4 0 0 1 8 0' + (restricted ? 'v3' : '');
      mode.replaceChildren(mark(lock),restricted ? 'Editors only' : 'All members');
      const summary = names.join(', ') || 'Nobody';
      root.setAttribute('aria-description',summary);
      if (people.textContent !== summary) {
        people.textContent = summary;
        reveal(people);
      }
    });
  });
}
