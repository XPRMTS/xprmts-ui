import { promptField } from '../preview-field.js';
import { studio, select, row, hint, code, head, panel, state, reveal } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { tabbed } from '../workshop.js';

export const id = 'webhook-tester',
  name = 'Webhook tester',
  about = 'Test delivery';
export const use =
  'Edit the JSON and test a local response. Refund 82 is a duplicate. No network request is sent.';
export const keys = [['Tab', 'Move to JSON body.'], ['Typing', 'Edit the sample event as JSON.'], ['Space or Enter', 'Choose an event or send the sample locally.']];
const modes = ['Created', 'Paid', 'Refunded'];
export const settings = (t) => [select(t, 'mode', 'Event', 'created', modes, 'Choose the starting event.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#webhook-tester');
mount(demo, [], demo.dataset);
demo.addEventListener('webhooktesterchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'webhooktesterchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const before = ['order.created', 'order.paid', 'order.refunded'],
    after = ['202 · Accepted', '200 · Received', '409 · Duplicate'],
    field = promptField('JSON payload', 4),
    output = panel(),
    status = state('Ready');
  let done = false;
  onClose(() => field.api.destroy());
  const load = () => (field.input.value = JSON.stringify({ event: before[index], order: 82 }, null, 2));
  function validate() {
    let body;
    try {
      body = JSON.parse(field.input.value);
    } catch {}
    const problem = !body
      ? 'Invalid JSON'
      : body.event !== before[index]
        ? 'Expected ' + before[index]
        : !Number.isSafeInteger(body.order) || body.order <= 0
          ? 'Enter an order ID'
          : '';
    status.textContent = problem || 'Ready';
    action.button.disabled = !!problem;
    return body;
  }
  field.input.oninput = validate;
  load();
  const action = primary(onClose, ['Send sample', 'Reset'], () => {
    const body = validate();
    if (action.button.disabled) return;
    done = !done;
    if (!done) load();
    draw();
    emit({ item: modes[index], body, result: done ? response(body) : null });
  });
  const tabs = tabbed('Event', modes, index, (i) => {
    index = i;
    load();
    done = false;
    draw();
  });
  // The local fixture has already processed one refund.
  const response = (body) => (index === 2 && body.order !== 82 ? after[1] : after[index]);
  function draw() {
    const body = validate();
    field.input.readOnly = done;
    output.hidden = !done;
    if (done) {
      status.textContent = 'Response';
      output.replaceChildren(
        code('Order #' + body.order),
        head(response(body)),
        hint(
          response(body) === after[2]
            ? 'Refund 82 already processed. Try a new order ID.'
            : 'Local delivery only',
        ),
      );
    }
    action.say(done ? 'Reset' : 'Send sample');
    if (done) reveal(output);
  }
  host.replaceChildren(row(code('POST /orders'), status), tabs, field.root, output, action);
  draw();
  return { destroy: dispose };
}
