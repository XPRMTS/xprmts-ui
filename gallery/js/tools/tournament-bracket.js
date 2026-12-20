import { accepts, tournament_bracket as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { key, press } from '../specimen.js';
import { studio, select, pile, code, state } from '../studio.js';
import { grid, heading } from '../workshop.js';

export const id = 'tournament-bracket',
  name = 'Tournament bracket',
  about = 'Pick a finalist';
export const use = 'Pick a winner in each column and choose the champion in the final.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Semis', 'Final', 'Winner'];
export const settings = (t) => [select(t, 'mode', 'Round', 'semis', modes, 'Choose the starting round.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#tournament-bracket');
mount(demo, [], demo.dataset);
demo.addEventListener('tournamentbracketchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Supply four teams and zero to three winner indexes for the first semifinal, second semifinal and final.',
    );

  const { emit, dispose } = studio(host, id, 'tournamentbracketchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const teams = input?.teams ?? ['Noa', 'Kit', 'Remi', 'Sol'],
    seeds = [
      [0, 1],
      [2, 3],
    ];
  let picks = input
    ? [0, 1, 2].map((i) => input.winners[i] ?? null)
    : [index ? 0 : null, index ? 2 : null, index === 2 ? 2 : null];
  const bracket = grid(),
    final = grid(),
    note = state('');
  function match(i) {
    return key(
      teams[i],
      teams[i],
      () => {
        selectWinner(i);
      },
      'ws-match',
    );
  }
  const buttons = teams.map((_, i) => match(i));
  bracket.append(...seeds.map((pair) => pile(pair.map((j) => buttons[j]))));
  function selectWinner(i) {
    picks[i >> 1] = i;
    picks[2] = null;
    paint();
    emit({ picks: [...picks] });
  }
  function paint() {
    buttons.forEach((b, i) => press(b, picks[i >> 1] === i));
    final.replaceChildren(
      ...picks.slice(0, 2).map((i) => {
        const b = key(
          i === null ? 'TBD, waiting for a winner' : 'Crown ' + teams[i],
          i === null ? 'TBD' : teams[i],
          () => {
            picks[2] = i;
            paint();
            emit({ winner: teams[i] });
          },
          'ws-match',
        );
        b.disabled = picks[0] === null || picks[1] === null;
        press(b, i !== null && i === picks[2]);
        return b;
      }),
    );
    note.textContent =
      picks[2] !== null
        ? teams[picks[2]] + ' wins'
        : picks.slice(0, 2).includes(null)
          ? 'Choose two finalists'
          : 'Pick the winner';
  }
  host.replaceChildren(heading('Semifinals', '04'), bracket, code('Final'), final, note);
  paint();
  return { destroy: dispose };
}
