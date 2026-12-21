import { accepts, invoice_page as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { studio, select, row, hint, code, head, panel, rail } from '../studio.js';
import { captionField } from '../preview-field.js';
import { action as primary } from '../studio-action.js';
import { line, label, stat, heading } from '../workshop.js';

export const id = 'invoice-page',
  name = 'Invoice page',
  about = 'Prepare an invoice';
export const use = 'Write a recipient and set the quantity. Print the current invoice from the preview.';
export const keys = [['Tab', 'Move to Bill to.'], ['Typing', 'Edit the recipient.'], ['Arrow keys on Quantity', 'Change the quantity and check the invoice total.'], ['Space or Enter', 'Activate Print invoice to open the print dialog.']];
const modes = ['Proof', 'Print', 'Frame'];
export const settings = (t) => [select(t, 'mode', 'Item', 'proof', modes, 'Choose the starting item.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#invoice-page');
mount(demo, [], demo.dataset);
demo.addEventListener('invoicepagechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Give the recipient, a single line item, a whole dollar unit price and quantity from 1–12.',
    );

  const { emit, number, dispose, onClose } = studio(host, id, 'invoicepagechange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const client = captionField('Bill to');
  onClose(() => client.api.destroy());
  const price = input?.price ?? [12, 28, 42][index],
    total = stat(''),
    amount = code(''),
    recipient = label(input?.recipient ?? 'Studio North'),
    invoice = panel(
      heading('Invoice', '024'),
      recipient,
      row(label(input?.item ?? modes[index]), amount),
      row(hint('Total'), line(head('$'), total)),
    );
  invoice.classList.add('paper');
  client.input.oninput = () => {
    recipient.textContent = client.input.value.trim() || (input?.recipient ?? 'Studio North');
  };
  const quantity = rail('Quantity', input?.quantity ?? 2, 12, update, 1);
  function update(v) {
    number(total, v * price);
    amount.textContent = v + ' × $' + price;
    invoice.dataset.total = '$' + v * price;
    emit({ quantity: v, total: price * v });
  }
  const action = primary(onClose, ['Print invoice'], () => {
    invoice.classList.add('printing');
    try {
      window.print();
    } finally {
      invoice.classList.remove('printing');
    }
  });
  host.replaceChildren(client.root, invoice, quantity, action);
  update(input?.quantity ?? 2);
  return { destroy: dispose };
}
