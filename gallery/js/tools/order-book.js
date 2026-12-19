import { h } from '../../pieces/core.js';
import { key, press } from '../specimen.js';
import { studio, select, row, code, hint, stepper } from '../studio.js';
import { label } from '../workshop.js';
import { bookScript, openingBook } from '../recipes.js';
import { snapshot } from '../book-snapshot.js';

export const id = 'order-book',
  name = 'Order book',
  about = 'Compare market depth';
export const use =
  'The average assumes all visible orders through the chosen price fill without fees. Send a full USD snapshot with bids and asks. Each row takes [price, size] or {price, size}. Use up to 100 rows per side and 8 decimal places. Equal prices combine. Send an empty array for a missing side. Call configure again to update the book. For a pending or failed feed, pass {status: "loading"} or {status: "error"}.';
export const keys = [
  ['Arrows', 'Inspect another price or switch sides.'],
  ['Page Up or Page Down', 'Move five levels at a time.'],
  ['Home or End', 'Inspect the first or last price on this side.'],
  ['Space or Enter', 'Keep this price selected.'],
  ['Escape', 'Return to your selection.'],
];
const modes = ['Bids', 'Asks'];
export const settings = (t) => [select(t, 'mode', 'Side', 'bids', modes, 'Choose the starting side.')];
const sample = {
  bids: [
    [49, 64],
    [48, 49],
    [47, 38],
    [46, 33],
    [45, 19],
  ],
  asks: [
    [50, 18],
    [51, 39],
    [52, 44],
    [53, 63],
    [54, 88],
  ],
};
export const variants = [
  [
    'Thin offers',
    {
      bids: sample.bids,
      asks: [
        [49.25, 5],
        [50, 12],
      ],
    },
  ],
  ['Waiting for a bid', { bids: [], asks: sample.asks }],
  ['No open orders', { bids: [], asks: [] }],
  ['Feed interrupted', { status: 'error' }],
];
export const connect = bookScript();
export const dataExample = {
  samples: [
    openingBook,
    {
      bids: [
        [29.99, 12],
        [29.98, 31],
        [29.95, 50],
      ],
      asks: [
        [30.02, 49],
        [30.05, 61],
        [30.1, 75],
      ],
    },
    {
      bids: [
        [29.98, 84],
        [29.95, 65],
      ],
      asks: [],
    },
  ],
  script: bookScript,
  validate(data) {
    const result = snapshot(data);
    return result.error && data?.status !== 'error' ? result.message : '';
  },
};

function write(node, text) {
  if (node.textContent !== text) node.textContent = text;
}

export function mount(host, pictures, options = {}) {
  const { emit, number, dispose } = studio(host, id, 'orderbookchange');
  const spread = code(''),
    amount = label(''),
    price = hint(''),
    depth = code('');
  const message = h('div', { class: 'book-message', role: 'status', tabindex: -1 });
  const columns = modes.map(() => h('div', { class: 'book-column' }));
  const profiles = modes.map(() => h('span', { class: 'book-profile', 'aria-hidden': true }));
  const totals = modes.map(() => code(''));
  const headers = modes.map((name, i) => {
    const header = key(
      null,
      [row(name, totals[i]), profiles[i]],
      () => pin(book.sides[i][0], true),
      'book-side',
    );
    header.setAttribute('aria-description', 'Total units. Select the best price.');
    return header;
  });
  const ladder = h('div', { class: 'book-ladder' }, columns);
  const range = h('span', { role: 'status' });
  const pager = stepper(range, 'Previous levels', 'Next levels', (delta) => {
    showPage(page + delta);
    paint(quotes.get(pinned));
  });
  pager.classList.add('book-pager');
  const liveAmount = label(''),
    liveDepth = code('');
  const summary = row(amount, liveAmount, price, depth, liveDepth);
  summary.classList.add('book-summary');
  const body = h(
    'div',
    { class: 'book-quotes' },
    h('div', { class: 'book-head' }, headers),
    ladder,
    pager,
    summary,
    hint('Total includes better prices on this side.'),
  );
  const sweep = hint('');
  sweep.classList.add('book-sweep');
  body.lastChild.replaceWith(sweep);
  const heading = label('');
  host.replaceChildren(row(heading, spread), message, body);

  let book, pinned, hovered, custom;
  let quotes = new Map();
  const buttons = new Map();
  const active = () => host.getRootNode().activeElement;
  const perPage = 5;
  const pageOf = (quote) => Math.floor(quote.index / perPage);
  let page = 0;

  function paint(quote) {
    if (!quote) return;
    write(price, quote.price + ' · units');
    write(
      sweep,
      (quote.side ? 'Buy ' : 'Sell ') +
        quote.totalText +
        ' through this level · $' +
        quote.average +
        ' average',
    );
    // A feed can update faster than a rolling digit settles.
    if (custom) {
      write(liveAmount, quote.sizeText);
      write(liveDepth, quote.totalText + ' total');
    } else {
      number(amount, quote.sizeText);
      number(depth, quote.totalText + ' total');
    }
    for (const [key, button] of buttons) {
      const level = button.quote;
      if (button.ariaPressed !== String(key === pinned)) press(button, key === pinned);
      button.toggleAttribute('data-preview', key === quote.key);
      button.toggleAttribute('data-depth', level.side === quote.side && level.index <= quote.index);
    }
    headers.forEach((button, i) => {
      const selected = i === quotes.get(pinned)?.side;
      if (button.ariaPressed !== String(selected)) press(button, selected);
      for (const bar of profiles[i].children)
        bar.toggleAttribute('data-depth', i === quote.side && bar.end <= quote.index);
    });
  }

  function pin(quote, side = false) {
    pinned = quote.key;
    if (page !== pageOf(quote)) showPage(pageOf(quote));
    paint(quote);
    const { price, volume, cumulative } = quote;
    emit(
      side
        ? { selection: modes[quote.side], index: quote.side }
        : { price, volume, side: modes[quote.side], cumulative },
    );
  }

  function navigate(event, { side, index }) {
    const own = book.sides[side],
      other = book.sides[1 - side];
    const target = {
      ArrowUp: own[Math.max(0, index - 1)],
      ArrowDown: own[Math.min(own.length - 1, index + 1)],
      ArrowLeft: side && other[Math.min(index, other.length - 1)],
      ArrowRight: !side && other[Math.min(index, other.length - 1)],
      PageUp: own[Math.max(0, index - perPage)],
      PageDown: own[Math.min(own.length - 1, index + perPage)],
      Home: own[0],
      End: own.at(-1),
      Escape: quotes.get(pinned),
    }[event.key];
    if (!target?.key || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    hovered = null;
    if (page !== pageOf(target)) showPage(pageOf(target));
    buttons.get(target.key).focus();
    paint(target);
  }

  function levelButton() {
    const button = key(null, [h('strong'), code('')], () => pin(button.quote), 'book-price');
    button.onpointerenter = (event) => {
      if (event.pointerType !== 'mouse') return;
      hovered = button;
      paint(button.quote);
    };
    button.onpointerleave = button.onpointercancel = () => {
      if (hovered !== button) return;
      hovered = null;
      paint(quotes.get(pinned));
    };
    button.onfocus = () => paint(button.quote);
    button.onblur = () => paint(quotes.get(pinned));
    button.onkeydown = (event) => navigate(event, button.quote);
    return button;
  }

  function showPage(next) {
    const count = Math.max(...book.sides.map((rows) => rows.length));
    page = Math.max(0, Math.min(next, Math.ceil(count / perPage) - 1));
    const first = page * perPage;
    const last = Math.min(count, first + perPage);
    pager.hidden = count <= perPage;
    if (!pager.hidden) {
      pager.firstChild.disabled = first === 0;
      pager.lastChild.disabled = last === count;
      write(range, 'Levels ' + (first + 1) + '–' + last + ' of ' + count);
    }
    const visible = book.sides.map((rows) => rows.slice(first, last));
    const keys = new Set(visible.flat().map((q) => q.key));
    for (const [key, button] of buttons) {
      if (keys.has(key)) continue;
      buttons.delete(key);
      button.remove();
      if (hovered === button) hovered = null;
    }
    visible.forEach((levels, i) => {
      const column = columns[i];
      if (!levels.length) column.dataset.empty = (first ? 'No more ' : 'No ') + modes[i].toLowerCase();
      levels.forEach((quote, j) => {
        const button = buttons.get(quote.key) ?? levelButton();
        buttons.set(quote.key, button);
        button.quote = quote;
        write(button.firstChild, quote.price);
        write(button.lastChild, quote.sizeText);
        button.style.setProperty('--depth', quote.volume / book.maxSize);
        button.setAttribute('aria-description', modes[i] + ' · ' + quote.totalText + ' total units');
        if (column.children[j] !== button) column.insertBefore(button, column.children[j] ?? null);
      });
    });
  }

  function drawProfiles() {
    const count = Math.max(...book.sides.map((rows) => rows.length));
    const group = Math.ceil(count / 20);
    const steps = Math.ceil(count / group);
    book.sides.forEach((rows, i) => {
      const bars = profiles[i];
      const total = rows.at(-1)?.totalText ?? '0';
      write(totals[i], total);
      headers[i].disabled = !rows.length;
      const length = Math.ceil(rows.length / group);
      while (bars.childElementCount > length) bars.lastElementChild.remove();
      bars.style.setProperty('--step', 100 / steps + '%');
      for (let j = 0; j < length; j++) {
        if (!bars.children[j]) bars.append(h('i'));
        const bar = bars.children[j];
        bar.end = Math.min(rows.length, (j + 1) * group) - 1;
        bar.style.transform = 'scaleY(' + Math.max(0.025, rows[bar.end].cumulative / book.maxDepth) + ')';
      }
    });
  }

  function updateOptions(next) {
    const focused = host.contains(active()) ? active() : null;
    const previous = quotes.get(pinned);
    const mode = next.mode ?? options.mode;
    const startingSide = mode === 'asks' ? 1 : 0;
    const changedMode = mode !== options.mode;
    options = { mode };
    custom = Object.keys(next).some((field) => field !== 'mode' && field !== 'pictures');
    book = snapshot(!custom ? sample : Object.hasOwn(next, 'data') ? next.data : next);
    amount.hidden = depth.hidden = custom;
    liveAmount.hidden = liveDepth.hidden = !custom;
    write(spread, book.spread ?? '');
    body.hidden = !book.sides;
    write(heading, custom ? name : 'Sample book');
    message.hidden = !!book.sides;
    write(message, book.message ?? '');
    if (!book.sides) {
      hovered = null;
      if (body.contains(focused)) message.focus({ preventScroll: true });
      columns.forEach((column) => column.replaceChildren());
      profiles.forEach((profile) => profile.replaceChildren());
      buttons.clear();
      quotes.clear();
      page = 0;
      return;
    }
    const all = book.sides.flat();
    quotes = new Map(all.map((q) => [q.key, q]));
    ladder.toggleAttribute(
      'data-stacked',
      all.some((q) => q.price.length + q.sizeText.length > 10),
    );
    body.toggleAttribute(
      'data-long',
      book.sides.some((rows) => rows.at(-1)?.totalText.length > 9),
    );
    const saved = quotes.get(pinned);
    const side = changedMode ? startingSide : (saved?.side ?? previous?.side ?? startingSide);
    const selected = saved?.side === side ? saved : (book.sides[side][0] ?? book.sides[1 - side][0]);
    pinned = selected.key;
    const target = quotes.get(focused?.quote?.key) ?? selected;
    const keepInView = changedMode || focused?.quote || !previous || pageOf(previous) === page;
    drawProfiles();
    showPage(keepInView ? pageOf(target) : page);
    if (
      (focused?.quote && !buttons.has(focused.quote.key)) ||
      (headers.includes(focused) && focused.disabled)
    )
      (buttons.get(pinned) ?? headers[selected.side]).focus({ preventScroll: true });
    const focusedQuote = ladder.contains(active()) ? active().quote : null;
    paint(hovered?.quote ?? focusedQuote ?? selected);
  }

  updateOptions(options);
  return { updateOptions, destroy: dispose };
}
