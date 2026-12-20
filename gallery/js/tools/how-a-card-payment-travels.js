import { accepts, how_a_card_payment_travels as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { mark } from '../specimen.js';
import { select, row, hint, code, head } from '../studio.js';
import { div, label } from '../workshop.js';
import { walkthrough, glyphs } from '../walkthrough.js';

export const id = 'how-a-card-payment-travels',
  name = 'How a card payment travels',
  about = 'Trace a charge';
export const use = 'Follow one simplified example payment. No funds move.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Store', 'Bank', 'Receipt'];
export const settings = (t) => [select(t, 'mode', 'Step', 'store', modes, 'Choose the starting step.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#how-a-card-payment-travels');
mount(demo, [], demo.dataset);
demo.addEventListener('howacardpaymenttravelschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Give a fictional item, amount in cents and receipt reference. This walkthrough never charges a card.',
    );
  const amountText = input ? '$' + (input.amountCents / 100).toFixed(2) : '$24';
  const slip = (name, ref, amount) =>
    div(
      'payment-slip',
      row(code(name), hint(ref)),
      row(head(input ? input.item : 'Studio print'), head(amount)),
    );

  return walkthrough(
    host,
    id,
    'howacardpaymenttravelschange',
    options.mode,
    modes,
    'Sample payment',
    [
      'M4 10v11h16V10M2 10l3-7h14l3 7q-2 4-5 0-3 4-5 0-3 4-5 0-3 4-5 0M10 21v-6h4v6',
      'M2 9l10-6 10 6ZM5 12v6m7-6v6m7-6v6M3 21h18',
      glyphs.file,
    ],
    [
      [slip('Cart', '1 item', amountText), 'The store requests a card payment.'],
      [
        div(
          'payment-bank',
          row(label('Approved'), mark(glyphs.check)),
          row(code('•••• 4820'), head(amountText)),
        ),
        'The bank authorizes the amount.',
      ],
      [
        slip('Receipt', input ? input.receipt : 'No. 0482', 'Paid'),
        'The store confirms the ' + amountText + ' order.',
      ],
    ],
    ['Request ' + amountText, 'View receipt', 'Replay'],
  );
}
