import { accepts, team_introduction as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { studio, select, row, hint, head, stack, panel } from '../studio.js';
import { inspector, badge, tile } from '../workshop.js';

export const id = 'team-introduction',
  name = 'Team introduction',
  about = 'Meet the team';
export const use = 'Choose a teammate to meet the person behind each stage.';
export const keys = [
  ['Arrow keys', 'Change the selection.'],
  ['Space or Enter', 'Choose the focused item.'],
];
const defaultModes = ['Jae', 'Lou', 'Mina'];
export const settings = (t) => [
  select(t, 'mode', 'Member', 'jae', defaultModes, 'Choose the starting member.'),
];
export const variants = defaultModes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#team-introduction');
mount(demo, [], demo.dataset);
demo.addEventListener('teamintroductionchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Give three names. Match each to a role, short bio and specialty.',
    );
  const modes = input ? input.labels : defaultModes;
  const { emit, dispose } = studio(host, id, 'teamintroductionchange');
  const index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const records = input?.records ?? [
    ['Artist', 'I draw the first studies.', 'Sketches'],
    ['Printer', 'I pull the proofs.', 'Press'],
    ['Editor', 'I write the captions.', 'Words'],
  ];
  const { group, result } = inspector(
    'Studio team',
    modes,
    index,
    (i) => [tile(modes[i][0], true), stack(modes[i], records[i][0])],
    (i) => {
      const [, detail, extra] = records[i];
      return panel(row(head(modes[i]), badge(extra)), hint(detail));
    },
    emit,
    'people',
  );
  host.replaceChildren(result, group);
  return { destroy: dispose };
}
