import { accepts, struck_headline as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { h, still, T } from '../../pieces/core.js';
import { choices } from '../specimen.js';
import { studio, select } from '../studio.js';

export const id = 'struck-headline',
  name = 'Struck headline',
  about = 'Edit the title';
export const use = 'Choose a new last word. The old word stays crossed out so you can see the edit.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'line', 'First line', 'make', ['Make', 'Keep', 'Find'], 'Set the start of the headline.'),
  select(t, 'end', 'Last word', 'noise', ['Noise', 'Space', 'Time'], 'Choose the first edit.'),
];
export const variants = [
  ['A pause', { line: 'keep', end: 'space' }],
  ['More time', { line: 'find', end: 'time' }],
  ['First draft', { line: 'make', end: 'noise' }],
];
export const connect = `const demo = document.querySelector('#struck-headline');
mount(demo, [], demo.dataset);
demo.addEventListener('headlinechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(host, 'Check the input. Supply a headline and three different endings.');

  const { emit, dispose } = studio(host, id, 'headlinechange');
  const words = input?.words ?? ['noise', 'space', 'time'];
  let current = input ? 0 : words.indexOf(options.end ?? 'noise');
  const prev = h('span', { class: 'old' }),
    next = h('strong');
  const strike = h('span', {
    'aria-hidden': true,
    html: '<svg viewBox="0 0 180 50" preserveAspectRatio="none"><path pathLength="1" d="M4 36Q92 10 173 15Q78 20 14 31Q120 19 168 31"/></svg>',
  });
  const heading = h(
    'div',
    { class: 'edit st-surface', 'aria-live': 'polite' },
    input?.line ?? (options.line ?? 'make') + ' more',
    h('div', {}, prev, strike),
    next,
  );
  const group = choices('Last word', input?.words ?? ['Noise', 'Space', 'Time'], (i) => {
    if (i === current) return;
    const before = words[current];
    current = i;
    paint(before);
    if (!still.matches) {
      strike
        .querySelector('path')
        .animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: T(300) });
      next.animate(
        [
          { opacity: 0, transform: 'translateY(.15em)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: T(290), delay: T(100), fill: 'backwards', easing: 'ease-out' },
      );
    }
    emit({ before, after: words[i] });
  });
  function paint(before) {
    prev.textContent = before;
    next.textContent = words[current] + '.';
    group.show(current);
  }
  paint(words[(current + 1) % 3]);
  host.replaceChildren(heading, group.row);
  return { destroy: dispose };
}
