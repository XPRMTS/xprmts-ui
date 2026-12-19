import { actionKey } from '../studio-action.js';
import { h } from '../../pieces/core.js';
import { key, mark } from '../specimen.js';
import { counts } from '../charts/counts.js';
import { direction, shortlist } from '../stack-state.js';

export const id = 'card-stack',
  name = 'Card stack',
  about = 'Shortlist prints';
export const use =
  'Swipe right to keep a print or left to pass. Undo brings the last one back. At the end, tap any print to change your picks.';
export const keys = [
  ['Right', 'Keep this print'],
  ['Left', 'Pass on it'],
  ['Backspace', 'Undo the last choice'],
  ['Enter or Space', 'Change a pick in the final grid'],
];
export const settings = (t) => [
  t.E(
    'layout',
    'Stack',
    'fan',
    [
      ['fan', 'Fan'],
      ['straight', 'Straight'],
    ],
    'How the next prints peek out.',
  ),
  t.B('titles', 'Show titles', true, 'Show the title on each print.'),
];
export const variants = [
  ['Swipe to keep', { votes: [true], peek: true }],
  ['Last print', { votes: [false, true, true] }],
  ['Review your picks', { votes: [true, false, false, true] }],
];
export const connect = `const deck = document.querySelector('#card-stack');
mount(deck, pictures, deck.dataset);
deck.addEventListener('shortlist', e => {
  const {kept, done} = e.detail;
  if (done) showMyPicks(kept);
});`;

export function mount(host, pictures, options = {}) {
  const photos = pictures.slice(0, 4);
  const state = shortlist(photos.length, options.votes);
  const counters = counts();
  let grab;
  host.classList.add('xpui-stack');
  host.toggleAttribute('data-straight', options.layout === 'straight');
  host.toggleAttribute('data-peek', !!options.peek);
  host.toggleAttribute('data-plain', String(options.titles) === 'false');
  const counter = h('span', { class: 'sample-label' });
  const strip = h(
    'span',
    { class: 'xpui-stack-strip', 'aria-hidden': true },
    photos.map(() => h('i')),
  );
  const label = h('span', { class: 'xpui-stack-label' });
  const top = h('div', { class: 'xpui-tool-row' }, label, strip, counter);
  const announcer = h('span', { class: 'ec-sr', role: 'status' });
  const cards = photos.map((pic) =>
    h(
      'div',
      { class: 'xpui-stack-card' },
      h('img', { src: pic.src, alt: pic.alt, draggable: 'false' }),
      h('div', { class: 'xpui-stack-title' }, h('small', {}, pic.title), h('strong', {}, pic.name)),
      h('div', { class: 'xpui-stack-vote', 'aria-hidden': true }, h('b', {}, 'Pass'), h('b', {}, 'Keep')),
    ),
  );
  const deck = h(
    'div',
    {
      class: 'xpui-stack-deck',
      tabindex: 0,
      role: 'group',
      'aria-label': 'Prints. Left to pass, right to keep.',
    },
    cards,
  );
  const change = photos.map((pic, i) =>
    key(
      pic.name,
      [h('img', { src: pic.src, alt: '', draggable: 'false' }), mark('M4 10l4 4 8-8')],
      () => {
        state.toggle(i);
        paint();
      },
      'xpui-stack-pick',
    ),
  );
  const review = h(
    'div',
    { class: 'xpui-stack-review', role: 'group', 'aria-label': 'Change your picks' },
    change,
  );
  const pass = key('Pass', [mark('M5 5l10 10M15 5L5 15'), 'Pass'], () => vote(-1), 'xpui-stack-pass');
  const keep = actionKey(
    'Keep',
    [mark('M10 16.5C8 15 2 11 2 6.8a4 4 0 0 1 8-.4 4 4 0 0 1 8 .4c0 4.2-6 8.2-8 9.7Z'), 'Keep'],
    () => vote(1),
    { className: 'xpui-stack-keep xpui-tool-action' },
  );
  const undo = key('Undo last choice', mark('M4 4v5h5M4 9a6.4 6.4 0 1 1 1.8 6'), back, 'sample-arrow');
  undo.title = 'Undo last choice';
  const restart = key(
    'Start over',
    'Start over',
    () => {
      state.clear();
      paint();
      deck.focus({ preventScroll: true });
    },
    'xpui-stack-again',
  );
  const actions = h('div', { class: 'xpui-tool-row' }, pass, undo, keep, restart);
  host.replaceChildren(top, h('div', { class: 'xpui-stack-stage' }, deck, review), actions, announcer);
  function paint(emit = true) {
    const { index, kept, done } = state;
    host.toggleAttribute('data-done', done);
    label.textContent = done ? 'Your picks' : 'Shortlist';
    counters.set(counter, done ? kept.length + ' kept' : index + 1 + ' / ' + photos.length);
    for (const [i, card] of cards.entries()) {
      const depth = i - index;
      card.dataset.depth = String(Math.max(-1, Math.min(3, depth)));
      card.style.zIndex = photos.length - i;
      card.setAttribute('aria-hidden', String(depth !== 0));
      const dot = strip.children[i];
      dot.dataset.state = depth < 0 ? (state.has(i) ? 'kept' : 'passed') : depth === 0 ? 'now' : 'next';
      if (depth >= 0) card.removeAttribute('data-out');
      else card.dataset.out = state.has(i) ? 'right' : 'left';
      change[i].setAttribute('aria-pressed', String(state.has(i)));
    }
    deck.inert = done;
    review.inert = !done;
    restart.hidden = !done;
    keep.hidden = pass.hidden = done;
    undo.disabled = !index;
    if (emit) {
      announcer.textContent = done
        ? kept.length + ' kept. Change any pick.'
        : photos[index].name + ', ' + (index + 1) + ' of ' + photos.length;
      host.dispatchEvent(
        new CustomEvent('shortlist', { bubbles: true, detail: { kept: kept.map((i) => photos[i]), done } }),
      );
    }
  }
  function clearDrag() {
    host.removeAttribute('data-peek');
    host.removeAttribute('data-swipe');
    if (!grab) return;
    const { card } = grab;
    card.removeAttribute('data-held');
    card.style.removeProperty('transform');
    grab = null;
  }
  function vote(side) {
    if (state.done) return;
    clearDrag();
    state.vote(side > 0);
    const focused = host.contains(host.getRootNode().activeElement);
    paint();
    if (state.done && focused) change[0].focus({ preventScroll: true });
  }
  function back() {
    if (!state.index) return;
    clearDrag();
    const refocus = state.done || (host.getRootNode().activeElement === undo && state.index === 1);
    state.undo();
    paint();
    if (refocus) deck.focus({ preventScroll: true });
  }
  host.onkeydown = (e) => {
    if (e.altKey || e.metaKey || e.ctrlKey) return;
    if (e.key === 'Backspace') back();
    else if (e.key === 'Escape') clearDrag();
    else if (!state.done && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      if (!e.repeat) vote(e.key === 'ArrowRight' ? 1 : -1);
    } else return;
    e.preventDefault();
  };
  deck.onpointerdown = (e) => {
    if (grab || state.done || !e.isPrimary || e.button !== 0) return;
    const card = cards[state.index];
    const width = deck.getBoundingClientRect().width;
    grab = { id: e.pointerId, card, width, x: e.clientX, start: e.clientX, time: e.timeStamp, velocity: 0 };
    deck.setPointerCapture(e.pointerId);
  };
  deck.onpointermove = (e) => {
    if (grab?.id !== e.pointerId) return;
    const dx = e.clientX - grab.start;
    if (Math.abs(dx) < 3 && !grab.card.hasAttribute('data-held')) return;
    if (e.timeStamp > grab.time) {
      grab.velocity = (e.clientX - grab.x) / (e.timeStamp - grab.time);
      grab.time = e.timeStamp;
      grab.x = e.clientX;
    }
    const progress = Math.max(-1.1, Math.min(1.1, dx / grab.width));
    host.removeAttribute('data-peek');
    grab.card.toggleAttribute('data-held', true);
    grab.card.style.transform = 'translateX(' + progress * 100 + '%) rotate(' + progress * 12 + 'deg)';
    host.dataset.swipe = Math.abs(progress) < 0.08 ? '' : progress > 0 ? 'right' : 'left';
  };
  deck.onpointerup =
    deck.onlostpointercapture =
    deck.onpointercancel =
      (e) => {
        if (grab?.id !== e.pointerId) return;
        const side =
          e.type === 'pointerup'
            ? direction(e.clientX - grab.start, grab.width, e.timeStamp - grab.time < 80 ? grab.velocity : 0)
            : 0;
        if (side) vote(side);
        else clearDrag();
      };
  paint(false);
  return {
    destroy() {
      keep.destroy();
      counters.destroy();
    },
    get kept() {
      return state.kept.map((i) => photos[i]);
    },
  };
}
