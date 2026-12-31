import { accepts, paper_order as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { action } from '../studio-action.js';
import { captionField } from '../preview-field.js';
import { h } from '../../pieces/core.js';
import { studio, select, row, head, hint, rail, state, code, reveal, icons } from '../studio.js';
import { key, mark, press } from '../specimen.js';
import { tabbed } from '../workshop.js';
import { quotes, cash, usd, tickers, sparkline, valuation, weight } from '../finance.js';

const modes = tickers;
export const id = 'paper-order',
  name = 'Paper order',
  about = 'Preview a simulated trade';
export const use =
  'Buy or sell whole shares in a local simulation. Drag to size the order or type a quantity. Check cash and position before confirming. Reload to reset.';
export const keys = [
  ['Arrow keys', 'Adjust the size one share at a time on the slider.'],
  ['Enter or Space', 'Select a button.'],
];
export const connect = `document.querySelector('#paper-order').addEventListener('paperorderchange', e => {
  console.log(e.detail);
});`;
export const settings = (t) => [
  select(t, 'mode', 'Start', modes[0].toLowerCase(), modes, 'Choose the opening view.'),
];
export const variants = modes.map((label) => [label, { mode: label.toLowerCase() }]);

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Supply cash in cents and three unique symbols with whole shares and nine hourly prices in cents. Orders stay local.',
    );

  const { emit, number, dispose, onClose } = studio(host, id, 'paperorderchange');
  const modes = options.input?.quotes.map((q) => q.symbol) ?? tickers;
  let index = Math.max(
    0,
    modes.findIndex((label) => label.toLowerCase() === options.mode),
  );
  const account = options.readAccount?.();
  let sell = false,
    balance = account?.cashCents ?? options.input?.cashCents ?? cash,
    stage = 0;
  const bookQuotes =
    options.market ??
    options.input?.quotes.map((q) => ({ ...q, prices: q.pricesCents.map((c) => c / 100) })) ??
    quotes;
  const held = account ? [...account.holdings] : bookQuotes.map((q) => q.shares);
  const label = head(''),
    price = code(''),
    total = h('strong', { class: 'fin-price' });
  const change = state(''),
    after = code('');
  const exposure = code('');
  const exposureRow = row(hint('Weight'), exposure);
  exposureRow.classList.add('order-weight');
  const qty = captionField('Whole shares');
  onClose(() => qty.api.destroy());
  const quantityField = qty.input;
  quantityField.inputMode = 'numeric';
  quantityField.maxLength = 4;
  quantityField.value = '5';
  const clock = code('');
  const markets = bookQuotes.map(({ symbol }, i) => {
    const button = key(
      null,
      [symbol, h('span'), code(''), h('small')],
      () => {
        if (index === i) return;
        index = i;
        options.onSymbol?.(index);
        draw();
      },
      'order-market',
    );
    button.setAttribute('aria-description', 'Change since open');
    return button;
  });
  function refreshQuotes() {
    const hour = 8 + bookQuotes[0].prices.length;
    clock.textContent = (hour === 9 ? '' : '09:00 – ') + String(hour).padStart(2, '0') + ':00';
    markets.forEach((button, i) => {
      const { prices } = bookQuotes[i];
      const change = (prices.at(-1) / prices[0] - 1) * 100;
      button.children[0].innerHTML = sparkline(prices);
      button.children[1].textContent = usd(prices.at(-1) * 100);
      button.children[2].textContent = (change > 0 ? '+' : '') + change.toFixed(1) + '%';
    });
  }
  refreshQuotes();
  const market = h('div', { class: 'order-quotes', role: 'group', 'aria-label': 'Symbol' }, markets);
  function adjust(by) {
    const n = Number(quantityField.value);
    quantityField.value = String(Math.min(9999, Math.max(1, (Number.isInteger(n) ? n : 0) + by)));
    quantityField.dispatchEvent(new Event('input'));
  }
  const minus = key('One fewer share', mark(icons.minus), () => adjust(-1), 'ai-command');
  const plus = key('One more share', mark(icons.plus), () => adjust(1), 'ai-command');
  const side = tabbed('Side', ['Buy', 'Sell'], 0, (i) => {
    sell = i === 1;
    draw();
  });
  const max = key(
    null,
    'Max',
    () => {
      quantityField.value = String(capacity());
      quantityField.dispatchEvent(new Event('input'));
    },
    'ai-command',
  );
  function capacity() {
    return Math.min(
      9999,
      sell ? held[index] : Math.floor(balance / Math.round(bookQuotes[index].prices.at(-1) * 100)),
    );
  }
  const ratio = code('');
  const size = rail(
    'Order size in shares',
    5,
    capacity(),
    (v) => {
      quantityField.value = String(v);
      quantityField.dispatchEvent(new Event('input'));
    },
    1,
  );
  const sizer = h('div', { class: 'order-sizing' }, size, ratio);
  const controls = h(
    'div',
    { class: 'fin-grid' },
    row(hint('Since open'), clock),
    market,
    row(side, hint('Shares'), max),
    row(minus, qty.root, plus),
    sizer,
  );
  const receipt = h('div', { class: 'order-receipt' });
  const stageBox = h('div', { class: 'order-stage' }, controls, receipt);
  const edit = key('Edit order', 'Edit', () => {
    stage = 0;
    draw();
    quantityField.focus();
  });
  const cancel = key('Cancel order', 'Cancel', () => {
    stage = 0;
    quantityField.value = '';
    draw();
    quantityField.focus();
  });
  const submit = action(onClose, ['Review order', 'Confirm simulation', 'New order'], () => {
    const v = read();
    if (stage === 2) {
      stage = 0;
      quantityField.value = '1';
    } else if (v.error) return;
    else if (stage === 0) stage = 1;
    else {
      balance = v.cashCents;
      held[index] = v.position;
      stage = 2;
      const fill = {
        side: v.side,
        symbol: v.symbol,
        shares: v.shares,
        priceCents: v.priceCents,
        cashCents: balance,
        position: v.position,
        holdings: [...held],
      };
      options.onFill?.(fill);
      emit(fill);
    }
    draw();
    reveal(stage ? receipt : controls);
  });
  function read() {
    const symbol = bookQuotes[index].symbol,
      priceCents = Math.round(bookQuotes[index].prices.at(-1) * 100);
    const validQty = /^[1-9]\d{0,3}$/.test(quantityField.value);
    const shares = validQty ? Number(quantityField.value) : 0;
    const cost = shares * priceCents;
    const cashCents = balance + (sell ? cost : -cost),
      position = held[index] + (sell ? -shares : shares);
    const error =
      quantityField.value === ''
        ? 'Enter shares to preview an order.'
        : !validQty
          ? 'Enter a positive whole number.'
          : position < 0
            ? 'Only ' + held[index] + ' shares available.'
            : cashCents < 0
              ? 'Not enough cash.'
              : '';
    return { error, side: sell ? 'sell' : 'buy', symbol, shares, priceCents, cashCents, position, cost };
  }
  function draw() {
    const { symbol, priceCents, shares, cost, cashCents, position, error } = read();
    const limit = capacity();
    max.textContent = 'Max ' + limit;
    size.max = Math.max(limit, 1);
    size.disabled = limit <= 1;
    size.value = shares;
    size.setAttribute('aria-valuetext', error || shares + ' of ' + limit + ' shares');
    ratio.textContent = error ? 'N/A' : Math.round((100 * shares) / limit) + '% of max';
    sizer.style.setProperty(
      '--fill',
      error ? '0%' : (limit === 1 ? 100 : (100 * (shares - 1)) / (limit - 1)) + '%',
    );
    max.disabled = !limit;
    if (options.onPreview) {
      const holdings = [...held];
      holdings[index] = position;
      options.onPreview(stage === 2 || error ? null : { holdings, cashCents, symbol, position });
    }
    markets.forEach((b, i) => press(b, i === index));
    minus.disabled = +quantityField.value <= 1;
    plus.disabled = +quantityField.value >= limit;
    controls.inert = stage !== 0;
    controls.style.visibility = stage ? 'hidden' : 'visible';
    receipt.hidden = !stage;
    if (stage) {
      receipt.replaceChildren(
        mark(stage === 1 ? icons.arrow : icons.check),
        head((sell ? 'Sell ' : 'Buy ') + shares + ' ' + symbol),
        hint(shares + ' × ' + usd(priceCents) + ' · No fees'),
        stage === 1
          ? row(edit, cancel)
          : options.showLog
            ? key('View trades', 'View trades ↑', options.showLog)
            : code('COMPLETE'),
      );
    }
    label.textContent = stage === 2 ? 'Simulated fill' : stage === 1 ? 'Review order' : 'Paper order';
    price.textContent = shares + ' × ' + usd(priceCents);
    number(total, stage !== 2 && error ? 'N/A' : usd(cost));
    change.textContent =
      stage === 2
        ? (sell ? 'Sold ' : 'Bought ') + shares + ' ' + symbol + ' · ' + held[index] + ' held'
        : error ||
          (sell ? 'Sell ' : 'Buy ') +
            shares +
            ' ' +
            symbol +
            ' · ' +
            held[index] +
            ' → ' +
            position +
            ' held';
    after.textContent = stage === 2 || error ? usd(balance) : usd(balance) + ' → ' + usd(cashCents);
    const book = valuation(held, balance, bookQuotes);
    const net = book.reduce((sum, n) => sum + n, 0);
    const current = weight(book[index], net);
    exposureRow.firstChild.textContent = symbol + ' weight';
    exposure.textContent =
      stage === 2 || error ? current : current + ' → ' + weight(position * priceCents, net);
    submit.button.disabled = stage !== 2 && !!error;
    submit.say(['Review order', 'Confirm simulation', 'New order'][stage]);
  }
  quantityField.oninput = draw;
  host.replaceChildren(
    row(label, code('SIM · USD')),
    stageBox,
    h('div', { class: 'order-impact' }, row(total, price), change, row(hint('Cash'), after), exposureRow),
    submit,
  );
  draw();
  function reprice(selected = index) {
    const reviewing = stage === 1;
    index = selected;
    stage = 0;
    refreshQuotes();
    draw();
    if (reviewing) change.textContent = 'Quote changed. Review again at ' + usd(read().priceCents) + '.';
  }
  // The watchlist can change the ticket without resetting simulated holdings.
  const element = host.getRootNode().host;
  if (element) {
    const follow = (e) => {
      const next = modes.indexOf(e.detail);
      if (next >= 0 && next !== index) reprice(next);
    };
    const update = ({ detail }) => {
      if (Number.isInteger(detail) && bookQuotes[detail]) reprice(detail);
    };
    element.addEventListener('xpui-symbol', follow);
    element.addEventListener('xpui-reprice', update);
    onClose(() => {
      element.removeEventListener('xpui-symbol', follow);
      element.removeEventListener('xpui-reprice', update);
    });
  }
  return { destroy: dispose, reprice };
}
