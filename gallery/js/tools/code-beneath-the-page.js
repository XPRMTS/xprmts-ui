import { accepts, code_beneath_the_page as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { h, clamp } from '../../pieces/core.js';
import { studio, select, row, code, head, rail } from '../studio.js';
import { div, label, stat, badge, slide } from '../workshop.js';

export const id = 'code-beneath-the-page',
  name = 'Code beneath the page',
  about = 'Peek at code';
export const use = 'Drag across a sample element to uncover its HTML.';
export const keys = [['Tab', 'Move to Reveal source.'], ['Arrow keys', 'Move the boundary between the page and its source.']];
const modes = ['Title', 'Price', 'Label'];
export const settings = (t) => [select(t, 'mode', 'Example', 'title', modes, 'Choose the starting example.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#code-beneath-the-page');
mount(demo, [], demo.dataset);
demo.addEventListener('codebeneaththepagechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Give a title, visible caption and source excerpt. The excerpt displays as text.',
    );

  const { emit, dispose } = studio(host, id, 'codebeneaththepagechange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const demo = input ? head(input.caption) : [head('Field notes'), stat('$42'), badge('New')][index],
    raw = h(
      'pre',
      {},
      input?.source ?? ['<h1>Field notes</h1>', '<data value="42">$42</data>', '<span>New</span>'][index],
    ),
    position = code(''),
    layer = div('sample-code', demo, raw),
    range = rail('Reveal source', 40, 100, (v) => draw(v, true));
  function draw(v, send) {
    raw.style.clipPath = 'inset(0 ' + (100 - v) + '% 0 0)';
    position.textContent = v + '%';
    range.value = v;
    if (send) emit({ amount: v });
  }
  slide(
    layer,
    'x',
    (f) => draw(Math.round(clamp(f, 0, 1) * 100), true),
    () => {},
    true,
  );
  host.replaceChildren(row(label(input?.title ?? modes[index]), position), layer, range);
  draw(40, false);
  return { destroy: dispose };
}
