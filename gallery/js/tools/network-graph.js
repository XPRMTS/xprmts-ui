import { accepts, network_graph as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { h } from '../../pieces/core.js';
import { key, press } from '../specimen.js';
import { studio, select, state, drawing } from '../studio.js';

export const id = 'network-graph',
  name = 'Network graph',
  about = 'Find links';
export const use =
  'Pick a collaborator to see who shares their projects. The connecting lines and list highlight direct links.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'mode', 'Person', 'kai', ['Kai', 'Noa', 'Lou', 'Eli', 'Sam'], 'Choose the starting person.'),
];
export const variants = [
  ['Kai', { mode: 'kai' }],
  ['Noa', { mode: 'noa' }],
  ['Lou', { mode: 'lou' }],
  ['Eli', { mode: 'eli' }],
  ['Sam', { mode: 'sam' }],
];
export const connect = `const demo = document.querySelector('#network-graph');
mount(demo, [], demo.dataset);
demo.addEventListener('networkgraphchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Use five distinct names up to four letters. Each connection pairs two different indexes from 0 to 4.',
    );

  const { emit, pop, dispose } = studio(host, id, 'networkgraphchange');
  const names = input?.people ?? ['Kai', 'Noa', 'Lou', 'Eli', 'Sam'],
    coords = [
      [50, 46],
      [19, 20],
      [80, 21],
      [77, 79],
      [24, 78],
    ],
    edges = input?.links ?? [
      [0, 1],
      [0, 2],
      [0, 4],
      [2, 3],
      [3, 4],
    ];
  const graph = drawing(
    'Shared projects',
    edges
      .map(
        ([a, b]) =>
          '<line x1="' +
          coords[a][0] +
          '%" y1="' +
          coords[a][1] +
          '%" x2="' +
          coords[b][0] +
          '%" y2="' +
          coords[b][1] +
          '%"/>',
      )
      .join(''),
    210,
  );
  const nodes = names.map((n, i) => {
    const b = key(n, n, () => show(i, true), 'st-icon st-on');
    b.style.left = coords[i][0] + '%';
    b.style.top = coords[i][1] + '%';
    return b;
  });
  let saved;
  nodes.forEach((node, i) => {
    node.onpointerenter = (e) => {
      if (e.pointerType !== 'touch') show(i, false, true);
    };
    node.onpointerleave = () => show(saved, false);
  });
  const list = state('');
  function show(i, send, preview = false) {
    if (!preview) saved = i;
    const links = [];
    edges.forEach((pair, j) => {
      const active = pair.includes(i);
      graph.firstChild.children[j].style.stroke = active
        ? 'currentColor'
        : 'color-mix(in srgb,var(--text-2) 50%,var(--soft))';
      if (active) links.push(names[pair.find((v) => v !== i)]);
    });
    nodes.forEach((b, j) => press(b, saved === j));
    list.textContent = names[i] + (links.length ? ' works with ' + links.join(', ') : ' · No links');
    if (send) {
      pop(nodes[i]);
      emit({ person: names[i], links });
    }
  }
  host.replaceChildren(h('div', { class: 'map-box' }, graph, nodes), list);
  show(Math.max(0, ['kai', 'noa', 'lou', 'eli', 'sam'].indexOf(options.mode)), false);
  return { destroy: dispose };
}
