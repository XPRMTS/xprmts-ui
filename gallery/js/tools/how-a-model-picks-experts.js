import { accepts, how_a_model_picks_experts as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { h } from '../../pieces/core.js';
import { key, press } from '../specimen.js';
import { studio, select, row, code, state, drawing } from '../studio.js';
import { label, tabbed } from '../workshop.js';

export const id = 'how-a-model-picks-experts',
  name = 'How a model picks experts',
  about = 'Route a request';
export const use =
  'Choose a sample token. Switch between one and two experts to see how the router divides the output. The weights are illustrative.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const defaultModes = ['Write', 'Draw', 'Count'];
export const settings = (t) => [
  select(t, 'mode', 'Task', 'write', defaultModes, 'Choose the starting task.'),
];
export const variants = defaultModes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#how-a-model-picks-experts');
mount(demo, [], demo.dataset);
demo.addEventListener('howamodelpicksexpertschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Supply three tasks with tokens and three expert names. Each task has three integer weights totaling 100.',
    );
  const modes = input ? input.labels : defaultModes;
  const { emit, dispose, number } = studio(host, id, 'howamodelpicksexpertschange');
  const examples = input
    ? input.tokens.map((t, i) => [t, input.weights[i]])
    : [
        ['caption', [70, 25, 5]],
        ['portrait', [18, 74, 8]],
        ['total', [23, 12, 65]],
      ];
  let index = Math.max(
      0,
      modes.findIndex((m) => m.toLowerCase() === options.mode),
    ),
    pair = true;
  const groups = input?.groups ?? ['Language', 'Vision', 'Math'],
    note = state('');
  const token = h('strong', { class: 'route-token' });
  const amounts = groups.map(() => code(''));
  const wires = drawing(
    'Router paths',
    groups
      .map(
        (_, i) =>
          '<path d="M150 0 C150 44 ' +
          (50 + 100 * i) +
          ' 30 ' +
          (50 + 100 * i) +
          ' 80" fill="none" stroke="currentColor"/>',
      )
      .join(''),
    80,
  );
  const branches = h(
    'div',
    { class: 'experts' },
    groups.map((g, i) => h('span', {}, g, amounts[i])),
  );
  const toggle = key(
    null,
    '',
    () => {
      pair = !pair;
      paint(true);
    },
    'ai-command',
  );
  toggle.setAttribute('aria-description', 'Switch between one and two experts');
  const tabs = tabbed('Task', modes, index, (i) => {
    index = i;
    paint(true);
  });
  function paint(send) {
    const [word, scores] = examples[index];
    token.textContent = word;
    toggle.textContent = pair ? 'Top 2' : 'Top 1';
    press(toggle, pair);
    const [first, second] = [0, 1, 2].sort((a, b) => scores[b] - scores[a]);
    const main = pair ? Math.round((scores[first] * 100) / (scores[first] + scores[second])) : 100;
    const weights = groups.map((_, i) => (i === first ? main : i === second ? 100 - main : 0));
    wires.querySelectorAll('path').forEach((path, i) => {
      path.style.strokeWidth = weights[i] ? 3 + weights[i] / 7 : 1;
      path.toggleAttribute('data-active', !!weights[i]);
      branches.children[i].toggleAttribute('data-active', !!weights[i]);
      number(amounts[i], weights[i] + '%');
    });
    note.textContent =
      groups[first] + ' selected' + (pair ? ' with ' + groups[second].toLowerCase() : ' alone');
    if (send)
      emit({
        selection: modes[index],
        index,
        token: word,
        weights: Object.fromEntries(groups.map((g, i) => [g, weights[i]])),
      });
  }
  host.replaceChildren(
    row(label('Expert router'), toggle),
    tabs,
    h('div', { class: 'router' }, token, wires, branches),
    note,
  );
  paint(false);
  return { destroy: dispose };
}
