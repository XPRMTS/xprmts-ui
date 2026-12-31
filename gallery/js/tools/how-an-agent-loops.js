import { accepts, how_an_agent_loops as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { select, row, code, head, panel } from '../studio.js';
import { div, badge } from '../workshop.js';
import { walkthrough, glyphs } from '../walkthrough.js';

export const id = 'how-an-agent-loops',
  name = 'How an agent loops',
  about = 'Learn the loop';
export const use = 'Step through one assistant task. Replay starts the next loop.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Observe', 'Act', 'Check'];
export const settings = (t) => [select(t, 'mode', 'Step', 'observe', modes, 'Choose the starting step.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#how-an-agent-loops');
mount(demo, [], demo.dataset);
demo.addEventListener('howanagentloopschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Give a task, its missing value, a question and reply, and three stage descriptions.',
    );

  const brief = (size, status) =>
    panel(
      row(code(input ? input.ref : 'FLUX / 01'), badge(status)),
      row(head(input ? input.item : 'Cotton print'), head(size)),
    );

  return walkthrough(
    host,
    id,
    'howanagentloopschange',
    options.mode,
    modes,
    input ? 'Task' : 'Print brief',
    [glyphs.search, 'M4 4h16v12H9l-5 5ZM8 10h8', glyphs.check],
    [
      [brief('Not set', 'Incomplete'), input ? input.notes[0] : 'The print brief has no size.'],
      [
        div(
          'loop-chat',
          div('', input ? input.question : 'Which size do you want?'),
          div('', input ? input.reply : 'A3, please.'),
        ),
        input ? input.notes[1] : 'The assistant asks the collector.',
      ],
      [
        brief(input ? input.value : 'A3', 'Ready'),
        input ? input.notes[2] : 'A3 is available on cotton paper.',
      ],
    ],
    [input ? 'Ask for detail' : 'Ask for size', input ? 'Verify detail' : 'Verify size', 'Replay'],
  );
}
