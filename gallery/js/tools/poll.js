import { h } from '../../pieces/core.js';
import { key, press } from '../specimen.js';
import { studio, photo, select } from '../studio.js';

export const id = 'poll',
  name = 'Poll',
  about = 'Pick the next drop';
export const use =
  'Vote for the next print series. Results appear after your vote. Pick another answer or undo your vote.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'stage', 'Poll', 'open', ['Open', 'Voted', 'Closed'], 'Show the poll before or after voting.'),
];
export const variants = [
  ['Close race', { votes: [18, 18, 17], stage: 'voted' }],
  ['New poll', { votes: [0, 0, 0] }],
  ['Final count', { stage: 'closed' }],
];
export const connect = `const demo = document.querySelector('#poll');
mount(demo, pictures, demo.dataset);
demo.addEventListener('pollchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, number, dispose } = studio(host, id, 'pollchange');
  const base = options.votes ?? [22, 14, 9],
    closed = options.stage === 'closed';
  let answer = options.stage === 'voted' ? 1 : -1;
  const footer = h('span', { class: 'st-sub', role: 'status' });
  const undo = key('Undo vote', 'Undo', () => vote(-1));
  const rows = base.map((n, i) => {
    const percent = h('span'),
      bar = h('i');
    const btn = key(
      pictures[i].title,
      [bar, photo(pictures[i]), h('b', {}, pictures[i].title), percent],
      () => vote(i),
    );
    btn.disabled = closed;
    return { btn, percent, bar };
  });
  host.replaceChildren(
    h('strong', {}, 'Which series should return?'),
    h(
      'div',
      { class: 'poll-options' },
      rows.map((r) => r.btn),
    ),
    h('div', { class: 'xpui-tool-row' }, footer, undo),
  );
  function vote(i) {
    if (!closed) {
      answer = i;
      show(true);
    }
  }
  function show(change) {
    const votes = base.map((n, i) => n + Number(i === answer)),
      sum = votes.reduce((a, b) => a + b);
    const reveal = closed || answer >= 0;
    rows.forEach(({ btn, percent, bar }, i) => {
      const portion = sum ? votes[i] / sum : 0;
      press(btn, i === answer);
      bar.style.transform = 'scaleX(' + (reveal ? portion : 0) + ')';
      percent.hidden = !reveal;
      number(percent, Math.round(portion * 100) + '%');
    });
    undo.style.visibility = answer < 0 ? 'hidden' : 'visible';
    footer.textContent = (closed ? 'Closed · ' : '') + sum + (sum === 1 ? ' vote' : ' votes');
    if (change) emit({ title: pictures[answer]?.title ?? null, votes });
  }
  show(false);
  return { destroy: dispose };
}
