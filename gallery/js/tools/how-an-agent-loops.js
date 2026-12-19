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
  const brief = (size, status) =>
    panel(row(code('FLUX / 01'), badge(status)), row(head('Cotton print'), head(size)));

  return walkthrough(
    host,
    id,
    'howanagentloopschange',
    options.mode,
    modes,
    'Print brief',
    [glyphs.search, 'M4 4h16v12H9l-5 5ZM8 10h8', glyphs.check],
    [
      [brief('—', 'Incomplete'), 'The print brief has no size.'],
      [
        div('loop-chat', div('', 'Which size do you want?'), div('', 'A3, please.')),
        'The assistant asks the collector.',
      ],
      [brief('A3', 'Ready'), 'A3 is available on cotton paper.'],
    ],
    ['Ask for size', 'Verify size', 'Replay'],
  );
}
