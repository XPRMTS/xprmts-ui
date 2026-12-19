import { key, press } from '../specimen.js';
import { studio, select, stack, row, pile, code, state, reveal } from '../studio.js';
import { captionField } from '../preview-field.js';
import { label } from '../workshop.js';

export const id = 'team-directory-page',
  name = 'Team directory page',
  about = 'Look up a teammate';
export const use = 'Find a colleague by name, team or role. Select a person for the studio and extension.';
export const keys = [['Keyboard', 'Type to filter. Tab to a match and press Enter.']];
const modes = ['All', 'Print', 'Design'];
export const settings = (t) => [select(t, 'mode', 'Team', 'all', modes, 'Choose the starting team.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#team-directory-page');
mount(demo, [], demo.dataset);
demo.addEventListener('teamdirectorypagechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'teamdirectorypagechange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const field = captionField('Search'),
    input = field.input;
  onClose(() => field.api.destroy());
  const data = [
      ['Mae Ellis', 'Print · Press', 'Mae · Studio 1 · Ext 21'],
      ['Lou Park', 'Design · Type', 'Lou · Studio 4 · Ext 35'],
      ['Kit Neri', 'Print · Proofs', 'Kit · Studio 2 · Ext 18'],
      ['Ari Fox', 'Design · Layout', 'Ari · Studio 4 · Ext 29'],
    ],
    results = pile(),
    info = state(''),
    count = code('');
  results.classList.add('directory');
  const team = key(
    'Show studio colleagues',
    'Same studio',
    () => {
      input.value = studioName;
      input.dispatchEvent(new Event('input'));
      input.focus();
    },
    'ai-command',
  );
  let studioName;
  function search() {
    const term = input.value.trim().toLowerCase(),
      filtered = data.filter((r) => r.join(' ').toLowerCase().includes(term));
    team.hidden = true;
    count.textContent = filtered.length + ' found';
    info.textContent = filtered.length ? 'Choose a result' : 'No matches';
    results.replaceChildren(
      ...filtered.map(([name, detail, description]) => {
        const initials = code(
          name
            .split(' ')
            .map((word) => word[0])
            .join(''),
        );
        initials.setAttribute('aria-hidden', 'true');
        const b = key(
          null,
          [initials, stack(name, detail)],
          () => {
            studioName = description.split(' · ')[1];
            team.hidden = false;
            for (const person of results.children) press(person, person === b);
            info.textContent = description;
            reveal(info);
            emit({ name });
          },
          'person',
        );
        press(b, false);
        return b;
      }),
    );
    results.hidden = !filtered.length;
  }
  input.oninput = search;
  input.value = ['', 'print', 'design'][index];
  host.replaceChildren(row(label('Directory'), count), field.root, results, info, team);
  input.dispatchEvent(new Event('input'));
  return { destroy: dispose };
}
