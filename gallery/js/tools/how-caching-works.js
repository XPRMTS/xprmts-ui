import { h } from '../../pieces/core.js';
import { key, press } from '../specimen.js';
import { studio, select, row, code, hint, head } from '../studio.js';
import { samples, dataScript } from '../tool-samples.js';

export const id = 'how-caching-works',
  name = 'How caching works',
  about = 'Inspect a prompt prefix';
export const use =
  'Change one block in a second request. Only the identical leading blocks count toward possible reuse. A match does not guarantee a cache hit. Actual tokenization, routing, retention and minimum prefix lengths depend on the provider.';
export const keys = [['Enter or Space', 'Change or restore a block']];
const modes = ['New question', 'New tools', 'Identical'];
export const settings = (t) => [
  select(t, 'mode', 'Compare', 'new question', modes, 'Change the second request.'),
];
export const variants = modes.map((s) => [s, { mode: s.toLowerCase() }]);
export const connect = dataScript(id, 'howcachingworkschange');

export function mount(host, pictures, options = {}) {
  const { emit, number, dispose } = studio(host, id, 'howcachingworkschange');
  const blocks = options.blocks ?? samples[id][1].blocks;
  if (
    !Array.isArray(blocks) ||
    !blocks.length ||
    blocks.some((b) => !b?.label || !Number.isSafeInteger(b.tokens) || b.tokens < 1)
  ) {
    host.replaceChildren(hint('Provide named blocks with positive token counts.'));
    return { destroy: dispose };
  }
  const edits = new Set(
    options.mode === 'identical'
      ? []
      : [options.mode === 'new tools' ? Math.min(1, blocks.length - 1) : blocks.length - 1],
  );
  const original = blocks.map((b) => h('i', { style: 'flex:' + b.tokens }));
  const copies = original.map((n) => n.cloneNode());
  const strip = (nodes) => h('div', { class: 'prefix-strip', 'aria-hidden': true }, nodes);
  const amount = h('strong'),
    message = h('span', { role: 'status', class: 'st-sub' });
  const rows = blocks.map((b, i) =>
    key(
      null,
      [h('span', {}, b.label), code(b.tokens.toLocaleString('en-US')), hint('')],
      () => {
        if (!edits.delete(i)) edits.add(i);
        show(true);
      },
      'prefix-part',
    ),
  );
  function show(send) {
    const stop = edits.size ? Math.min(...edits) : blocks.length;
    const prefixTokens = blocks.slice(0, stop).reduce((n, b) => n + b.tokens, 0);
    number(amount, prefixTokens.toLocaleString('en-US'));
    message.textContent =
      stop === blocks.length ? 'All blocks match' : 'First change · ' + blocks[stop].label;
    rows.forEach((b, i) => {
      press(b, edits.has(i));
      b.lastChild.textContent = edits.has(i) ? 'Changed' : i < stop ? 'Match' : 'After edit';
      copies[i].toggleAttribute('data-edited', edits.has(i));
      copies[i].toggleAttribute('data-match', i < stop);
    });
    if (send) emit({ prefixTokens, changed: [...edits], firstChange: edits.size ? stop : null });
  }
  host.replaceChildren(
    row(head('Prompt cache'), code('ESTIMATE')),
    row(amount, hint('matching tokens')),
    h(
      'div',
      { class: 'prefix-pair' },
      hint('First request'),
      strip(original),
      hint('Next request'),
      strip(copies),
    ),
    message,
    h('div', { class: 'prefix-parts' }, rows),
    hint('Toggle a block to change its contents.'),
  );
  show(false);
  return { destroy: dispose };
}
