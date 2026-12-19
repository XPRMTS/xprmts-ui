import { studio, select, row, pile, hint, code, head, reveal, rail, state } from '../studio.js';
import { printFrame, tabbed } from '../workshop.js';

export const id = 'how-meaning-search-works',
  name = 'How meaning search works',
  about = 'Explore meaning';
export const use =
  'Use the minimum score to keep or reject ranked examples. Scores are prepared similarities, not probabilities. A real search service supplies its own ranking.';
export const keys = [
  ['Space or Enter', 'Choose a query.'],
  ['Arrows', 'Adjust minimum similarity.'],
];
const modes = ['Ocean', 'Night', 'Heat'];
export const settings = (t) => [select(t, 'mode', 'Query', 'ocean', modes, 'Choose the starting query.')];
export const variants = modes.map((text) => [
  text,
  { mode: text.toLowerCase(), threshold: [35, 80, 90][modes.indexOf(text)] },
]);
export const connect = `const demo = document.querySelector('#how-meaning-search-works');
mount(demo, pictures, demo.dataset);
demo.addEventListener('howmeaningsearchworkschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'howmeaningsearchworkschange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const records = [
      ['Tidal light', 0],
      ['Dark doorway', 1],
      ['Embers', 2],
    ],
    body = pile();
  const scores = [
    [94, 38, 51],
    [68, 87, 29],
    [19, 55, 81],
  ];
  let threshold = options.threshold ?? 65;
  const count = state(''),
    cutoff = code('');
  const range = rail('Minimum similarity', threshold, 100, (n) => {
    threshold = n;
    show(index, true, false);
  });
  function show(i, send, animate = true) {
    index = i;
    const ranked = records
      .map(([title, id]) => ({ title, id, score: scores[i][id] }))
      .sort((a, b) => b.score - a.score);
    const hits = ranked.filter((c) => c.score >= threshold);
    const excluded = ranked.filter((c) => c.score < threshold);
    cutoff.textContent = threshold + ' / 100';
    count.textContent = hits.length + (hits.length === 1 ? ' match' : ' matches') + ' out of 3';
    const top = hits[0];
    body.replaceChildren(
      top ? printFrame(pictures[top.id], head(top.title)) : head('No matching evidence'),
      ...hits.map((hit) => row(hint('Ref ' + (hit.id + 1) + ' · ' + hit.title), code(String(hit.score)))),
      ...excluded.map((hit) => row(hint('Below cutoff · ' + hit.title), code(String(hit.score)))),
    );
    if (send) {
      if (animate) reveal(body);
      emit({ index: i, item: modes[i], threshold, hits, excluded });
    }
  }
  const controls = tabbed('Query', modes, index, (i) => show(i, true));
  host.replaceChildren(controls, row(hint('Prepared scores · Minimum'), cutoff), range, count, body);
  show(index, false);
  return { destroy: dispose };
}
