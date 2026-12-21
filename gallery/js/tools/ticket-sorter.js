import { promptField } from '../preview-field.js';
import { key } from '../specimen.js';
import { studio, select, row, hint, code, head, panel, state, reveal } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { tabbed } from '../workshop.js';

export const id = 'ticket-sorter',
  name = 'Ticket sorter',
  about = 'Route tickets';
export const use =
  'Edit a ticket to see which keyword picks the queue. Change the queue before routing it locally.';
export const keys = [['Tab', 'Move to Ticket text.'], ['Typing', 'Edit the message and check the suggested queue.'], ['Space or Enter', 'Change the queue or route the ticket.']];
const modes = ['Parcel', 'Billing', 'Color'];
export const settings = (t) => [select(t, 'mode', 'Ticket', 'parcel', modes, 'Choose the starting ticket.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#ticket-sorter');
mount(demo, [], demo.dataset);
demo.addEventListener('ticketsorterchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'ticketsorterchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const before = ['My parcel is late.', 'I was charged twice.', 'The blue looks green.'],
    after = ['Delivery', 'Accounts', 'Print quality'],
    field = promptField('Ticket text', 2, before[index]),
    output = panel(),
    status = state('Ready');
  let done = false,
    assigned = -1;
  const words = [
    /parcel|delivery|late|shipping/i,
    /refund|charg|invoice|bill/i,
    /colour|color|blue|green|print/i,
  ];
  onClose(() => field.api.destroy());
  field.input.oninput = () => {
    assigned = -1;
    draw();
  };
  const override = key(
    'Change queue',
    'Change',
    () => {
      assigned = (route() + 1) % after.length;
      draw();
    },
    'ai-command',
  );
  const route = () =>
    assigned >= 0 ? assigned : words.findIndex((pattern) => pattern.test(field.input.value));
  const action = primary(onClose, ['Route ticket', 'Reset'], () => {
    done = !done;
    draw();
    emit({ item: modes[index], result: done ? after[route()] : null, text: field.input.value });
  });
  const tabs = tabbed('Ticket', modes, index, (i) => {
    index = i;
    assigned = -1;
    field.input.value = before[i];
    done = false;
    draw();
  });
  function draw() {
    const i = route();
    status.textContent = done ? 'Routed' : i < 0 ? 'Choose a queue' : 'Ready';
    override.hidden = field.input.readOnly = done;
    action.button.disabled = !done && (!field.input.value.trim() || i < 0);
    const match = i < 0 ? null : field.input.value.match(words[i]);
    output.replaceChildren(
      row(head(after[i] || 'Unassigned'), override),
      hint(
        done
          ? 'Sent to queue'
          : assigned >= 0
            ? 'Manual routing'
            : match
              ? 'Matched “' + match[0] + '”'
              : 'No keyword matched',
      ),
    );
    action.say(done ? 'Reset' : 'Route ticket');
    if (done) reveal(output);
  }
  host.replaceChildren(row(code('Support inbox'), status), tabs, field.root, output, action);
  draw();
  return { destroy: dispose };
}
