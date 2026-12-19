import { h } from '../../pieces/core.js';
import { key } from '../specimen.js';
import { studio, select, row, hint, code, head, state, reveal } from '../studio.js';
import { action } from '../studio-action.js';
import { usd } from '../finance.js';

export const id = 'confirm-a-payment',
  name = 'Confirm a payment',
  about = 'Review before confirming';
export const use =
  'Review a sample USD receipt and its recipient. Each confirmation carries a local request ID. Reset creates a new request. Your server must enforce idempotency. No money moves.';
export const keys = [['Space or Enter', 'Review, go back or confirm']];
const modes = ['Print', 'Frame', 'Set'];
export const settings = (t) => [select(t, 'mode', 'Order', 'print', modes, 'Choose a simulated purchase.')];
export const variants = [
  ['Summary', { mode: 'print' }],
  ['Review', { mode: 'frame', step: 1 }],
  ['Receipt', { mode: 'set', step: 2 }],
];
export const connect = `document.querySelector('#confirm-a-payment').addEventListener('confirmapaymentchange', e => {
  console.log(e.detail.requestId, e.detail.amountCents, e.detail.confirmed);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'confirmapaymentchange');
  const index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const [line, item, fee] = [
    ['A4 print', 2600, 400],
    ['Black oak', 3000, 600],
    ['Pair of prints', 5000, 400],
  ][index];
  const amountCents = item + fee,
    recipient = 'Studio Editions';
  const status = state(''),
    title = head(''),
    ticket = code(''),
    details = h(
      'div',
      { class: 'pay-lines' },
      row(hint('Pay to'), h('strong', {}, recipient)),
      row(hint(line), code(usd(item))),
      row(hint('Delivery'), code(usd(fee))),
    );
  let step = options.step ?? 0,
    run = 1;
  const labels = ['Review payment', 'Confirm payment', 'Reset'];
  const next = action(onClose, labels, () => {
    if (step === 2) run++;
    step = (step + 1) % 3;
    draw(true);
  });
  const back = key('Go back', 'Go back', () => {
    step = 0;
    draw(true);
    next.button.focus({ preventScroll: true });
  });
  const receipt = h(
    'div',
    { class: 'pay-receipt' },
    row(title, ticket),
    h('strong', {}, usd(amountCents)),
    details,
    status,
  );
  function draw(send) {
    const requestId = 'D' + (index + 1) + '-' + String(run).padStart(3, '0');
    ticket.textContent = requestId;
    title.textContent = ['Check the total', 'Confirm payment?', 'Payment simulated'][step];
    details.hidden = step === 0;
    status.textContent =
      step === 0
        ? line + ' · Includes delivery'
        : step === 1
          ? 'Demo · No money moves'
          : 'Receipt saved for this preview';
    back.hidden = step !== 1;
    next.say(labels[step]);
    if (send) {
      reveal(receipt);
      emit({
        subject: modes[index],
        requestId,
        recipient,
        amountCents,
        currency: 'USD',
        confirmed: step === 2,
        stage: ['summary', 'review', 'receipt'][step],
      });
    }
  }
  host.replaceChildren(row(hint('Studio checkout'), code('SIM · USD')), receipt, next, back);
  draw(false);
  return { destroy: dispose };
}
