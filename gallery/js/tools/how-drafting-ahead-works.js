import { h } from '../../pieces/core.js';
import { select, code, panel } from '../studio.js';
import { div } from '../workshop.js';
import { walkthrough, glyphs } from '../walkthrough.js';

export const id = 'how-drafting-ahead-works',
  name = 'How drafting ahead works',
  about = 'See speculation';
export const use = 'Step through a simplified example of speculative decoding.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Propose', 'Verify', 'Publish'];
export const settings = (t) => [select(t, 'mode', 'Step', 'propose', modes, 'Choose the starting step.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#how-drafting-ahead-works');
mount(demo, [], demo.dataset);
demo.addEventListener('howdraftingaheadworkschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const draft = (...words) =>
    panel(
      code('Suggested reply'),
      div(
        'draft-words',
        words.map((w) => (typeof w === 'string' ? h('span', {}, w) : w)),
      ),
    );

  return walkthrough(
    host,
    id,
    'howdraftingaheadworkschange',
    options.mode,
    modes,
    'Draft ahead',
    [glyphs.edit, glyphs.search, glyphs.check],
    [
      [draft('a', 'cotton', 'edition'), 'A smaller model drafts three words.'],
      [draft('a', 'cotton', h('del', {}, 'edition')), 'The verifier rejects the last word.'],
      [draft('a', 'cotton', h('ins', {}, 'print')), 'The verifier supplies a replacement.'],
    ],
    ['Check tokens', 'Use correction', 'Replay'],
  );
}
