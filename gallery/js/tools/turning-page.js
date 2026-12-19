import { gesture } from '../gesture.js';
import { h, Spring, run, still, clamp } from '../../pieces/core.js';
import { arrow, key, press } from '../specimen.js';
import { counts } from '../charts/counts.js';
import { fold, landing } from '../page-fold.js';

export const id = 'turning-page',
  name = 'Turning page',
  about = 'Leaf through prints';
export const use =
  'Drag either side to turn the page. Pull back before you let go to cancel. Tap the print to advance or the title to go back.';
export const keys = [
  ['Left and Right', 'Turn one page'],
  ['Home and End', 'Jump to the first or last spread'],
];
export const settings = (t) => [
  t.E(
    'paper',
    'Paper',
    'cream',
    [
      ['cream', 'Ivory'],
      ['dark', 'Black'],
      ['accent', 'Color'],
    ],
    'Choose the paper behind the titles.',
  ),
  t.B('curl', 'Lift corner', true, 'Show the edge of the next leaf.'),
];
export const variants = [
  ['Lifted corner', { start: 0, peek: 0.14 }],
  ['Mid-turn', { start: 1, peek: 0.64, paper: 'dark' }],
  ['Last leaf', { start: 4, paper: 'accent' }],
];
export const connect = `const book = document.querySelector('#turning-page');
mount(book, pictures, book.dataset);
book.addEventListener('pagechange', e => {
  showCaption(e.detail.index);
});`;

const pair = (n) => String(n).padStart(2, '0');
const pct = (n) => 100 * n + '%';
export function mount(host, pictures, options = {}) {
  host.classList.add('xpui-folio');
  host.dataset.paper = options.paper || 'cream';
  const narrow = pictures[0].width / pictures[0].height;
  const height = 1 / narrow;
  const last = pictures.length - 1;
  let page = clamp(options.start ?? 0, 0, last),
    grab,
    running = false,
    gone = false;
  const corner = String(options.curl) === 'false' ? 0 : 0.064;
  const turn = new Spring(page, 15);
  const numbers = counts();
  const text = pictures.map(({ title, name }, i) =>
    h(
      'span',
      { class: 'xpui-folio-type' },
      h('span', { class: 'xpui-folio-meta' }, title),
      h('strong', { 'data-long': name.length > 22 ? 'true' : null }, name),
      h('span', { class: 'xpui-folio-number' }, 'XPRMTS / ', pair(i + 1)),
    ),
  );
  const images = pictures.map(({ src, alt }) =>
    h('span', { class: 'xpui-folio-print' }, h('img', { src, alt, draggable: 'false' })),
  );
  const faces = [...text, ...images];
  const shade = h('i', { class: 'xpui-folio-shadow' });
  const cast = h('i', { class: 'xpui-folio-cast' }, h('i'));
  const book = h(
    'div',
    {
      class: 'xpui-folio-book',
      role: 'group',
      tabindex: 0,
      'aria-label': 'Print book. Drag or use arrow keys to turn.',
    },
    faces,
    shade,
    cast,
  );
  book.style.aspectRatio = 2 * narrow;
  const title = h('strong', { class: 'xpui-folio-title' }, pictures[0].collection || 'Print studies');
  const number = h('span', { class: 'sample-label', 'aria-hidden': true });
  const previous = arrow('Previous spread', -1, () => go(page - 1));
  const next = arrow('Next spread', 1, () => go(page + 1));
  const status = h('span', { role: 'status', class: 'ec-sr' });
  const tabs = pictures.map((pic, i) =>
    key(
      'Go to ' + pic.name,
      h('img', { src: pic.src, draggable: 'false', alt: '' }),
      () => go(i),
      'xpui-folio-tab',
    ),
  );
  const nav = h(
    'div',
    { class: 'xpui-folio-rail', role: 'group', 'aria-label': 'Go to print' },
    h('i'),
    tabs,
  );
  const controls = h('div', { class: 'xpui-tool-row xpui-folio-nav' }, previous, nav, next);
  host.replaceChildren(h('div', { class: 'xpui-tool-row' }, title, number), book, controls, status);
  nav.style.setProperty('--pages', pictures.length);
  faces.forEach((el) => el.setAttribute('aria-hidden', 'true'));
  let visible = -1;
  function paint() {
    const at = clamp(turn.x, 0, last);
    const i = Math.floor(at);
    if (i !== visible) {
      visible = i;
      for (const el of faces) {
        el.hidden = true;
        el.removeAttribute('data-face');
      }
      const show = (el, face) => {
        el.hidden = false;
        el.dataset.face = face;
      };
      show(text[i], 'left');
      show(images[i], 'front');
      if (i < last) {
        show(images[i + 1], 'under');
        show(text[i + 1], 'back');
      }
    }
    if (i === last) {
      book.style.setProperty('--cut', '0%');
      book.style.setProperty('--top', '100%');
      book.style.setProperty('--bottom', '100%');
      shade.hidden = cast.hidden = true;
      return;
    }
    const p = at - i;
    const { top, bottom, a, b, x, y } = fold(p, height);
    const cut = top > 1 ? (top - 1) / (top - bottom) : 0;
    book.style.setProperty('--cut', pct(cut));
    book.style.setProperty('--top', pct(Math.min(1, top)));
    book.style.setProperty('--bottom', pct(bottom));
    book.style.setProperty('--angle', Math.atan2(b, a) / 2 + 'rad');
    book.style.setProperty('--fold-width', pct(1 - bottom));
    book.style.setProperty(
      '--turn',
      'translate(' + pct(x) + ',' + pct(y / height) + ') matrix(' + [a, b, -b, a, 0, 0] + ')',
    );
    book.style.setProperty('--shade', Math.min(1, p * 10, (1 - p) * 5));
    shade.hidden = cast.hidden = p === 0;
  }
  function update(emit) {
    numbers.set(number, pair(page + 1) + ' / ' + pair(last + 1));
    previous.disabled = page === 0;
    nav.style.setProperty('--page', page);
    tabs.forEach((tab, i) => press(tab, page === i));
    next.disabled = page === last;
    const art = pictures[page];
    book.setAttribute('aria-label', art.name + '. Drag or use arrow keys to turn.');
    status.textContent = art.name + '. ' + art.alt + ' Page ' + (page + 1) + ' of ' + (last + 1) + '.';
    if (emit) host.dispatchEvent(new CustomEvent('pagechange', { bubbles: true, detail: { index: page } }));
  }
  function rest() {
    return page + (page < last ? corner : 0);
  }
  function animate(target) {
    turn.to = target;
    if (still.matches) {
      turn.set(target);
      paint();
      return;
    }
    if (running) return;
    running = true;
    run((dt) => {
      if (gone || grab) {
        running = false;
        return false;
      }
      turn.step(dt);
      paint();
      if (turn.x === turn.to) {
        running = false;
        return false;
      }
    });
  }
  function go(value) {
    if (grab) return;
    const from = page;
    page = clamp(value, 0, last);
    update(from !== page);
    animate(rest());
  }
  book.onkeydown = (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const n = { ArrowLeft: page - 1, ArrowRight: page + 1, Home: 0, End: last }[e.key];
    if (n != null) {
      e.preventDefault();
      go(n);
    }
  };
  book.onpointerenter = (e) => {
    if (e.pointerType === 'mouse' && !grab && page < last && !running && corner && !still.matches)
      animate(page + 0.12);
  };
  book.onpointerleave = () => {
    if (!grab && turn.to !== rest()) animate(rest());
  };
  book.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0 || grab) return;
    const r = book.getBoundingClientRect();
    grab = {
      id: e.pointerId,
      intent: gesture(e),
      start: e.clientX,
      x: e.clientX,
      initial: turn.x,
      position: turn.x,
      width: r.width,
      dir: e.clientX > r.left + r.width / 2 ? 1 : -1,
      time: e.timeStamp,
      v: 0,
    };
    book.setPointerCapture(e.pointerId);
    book.toggleAttribute('data-held', true);
  };
  book.onpointermove = (e) => {
    if (e.pointerId !== grab?.id) return;
    const dx = grab.start - e.clientX;
    if (!grab.intent.move(e)) return;
    const delta = e.timeStamp - grab.time;
    if (delta > 0) grab.v = ((grab.x - e.clientX) * 1000) / (grab.width * delta);
    grab.x = e.clientX;
    grab.time = e.timeStamp;
    grab.position = clamp(grab.initial + dx / grab.width, Math.max(0, page - 1), Math.min(last, page + 1));
    turn.set(grab.position);
    paint();
  };
  book.onpointerup =
    book.onpointercancel =
    book.onlostpointercapture =
      (e) => {
        if (e.pointerId !== grab?.id) return;
        const end = grab;
        grab = null;
        book.removeAttribute('data-held');
        if (e.type !== 'pointerup' || (!end.intent.tap && !end.intent.moved)) {
          animate(rest());
          return;
        }
        const v = e.timeStamp - end.time < 85 ? end.v : 0;
        go(end.intent.moved ? landing(page, end.position, v, last) : page + end.dir);
      };
  turn.set(options.peek != null && page < last ? page + options.peek : rest());
  update(false);
  paint();
  return {
    destroy() {
      gone = true;
      numbers.destroy();
    },
  };
}
