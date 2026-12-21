import { outcomes as modes, prices } from '../forecast.js';
import { studio, select, row, code, state, rail } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { stat, heading } from '../workshop.js';

export const id = 'forecast-order-ticket',
  name = 'Forecast order ticket',
  about = 'Preview an order';
export const use = 'Choose the number of units and preview a fictional forecast order. No order is placed.';
export const keys = [['Tab', 'Move to Units.'], ['Arrow keys', 'Set the number of units.'], ['Space or Enter', 'Preview the proposed order.']];
export const settings = (t) => [
  select(t, 'mode', 'Forecast', 'rain', modes, 'Choose the starting forecast.'),
];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#forecast-order-ticket');
mount(demo, [], demo.dataset);
demo.addEventListener('forecastorderticketchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, number, dispose, onClose } = studio(host, id, 'forecastorderticketchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  let qty = 10,
    price = prices[index];
  const shares = code(''),
    amount = stat(''),
    status = state('Sample only'),
    slider = rail(
      'Units',
      qty,
      50,
      (v) => {
        qty = v;
        show();
      },
      1,
    );
  let confirmed = false;
  const action = primary(onClose, ['Preview order', 'Edit units'], () => {
    confirmed = !confirmed;
    show();
    emit({
      selection: modes[index],
      qty,
      priceCents: price,
      totalCents: qty * price,
      total: (qty * price) / 100,
      confirmed,
    });
  });
  function show() {
    number(amount, '$' + ((qty * price) / 100).toFixed(2));
    shares.textContent = qty + ' × ' + price + '¢';
    slider.disabled = confirmed;
    action.say(confirmed ? 'Edit units' : 'Preview order');
    status.textContent = confirmed ? 'Preview · ' + qty + ' units' : 'Sample only';
  }
  host.replaceChildren(heading(modes[index], 'Demo'), row(amount, shares), slider, status, action);
  show();
  return { destroy: dispose };
}
