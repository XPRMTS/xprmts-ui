import { captionField } from '../preview-field.js';
import { h, T, still } from '../../pieces/core.js';
import { studio, select, row, code, state, reveal } from '../studio.js';
import { action } from '../studio-action.js';
import { request, submitOnEnter } from '../agent-ui.js';

export const id = 'tool-call',
  name = 'Tool call',
  about = 'Inspect a request';
export const use =
  'Run a read-only lookup against a sample catalog. Try edition 14 or 16, then try an unknown number. Inspect the arguments and the result. A host app can supply its own lookup.';
export const keys = [
  ['Enter', 'Run the lookup.'],
  ['Space', 'Open the request details.'],
];
const modes = ['Ready', 'Complete', 'Failed'];
export const settings = (t) => [select(t, 'mode', 'Call', 'complete', modes, 'Choose the starting status.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const tool = document.querySelector('#tool-call');
tool.configure({lookup: ({ input, signal }) => findEdition(input.edition, { signal })});
tool.addEventListener('toolcallchange', e => {
  console.log(e.detail.output);
});`;
const catalog = new Map([
  [14, 'Mar de Fondo'],
  [15, 'What Remains in My Wake'],
  [16, 'The Dissector'],
]);
function find({ input }) {
  const title = catalog.get(input.edition);
  return title ? { title, available: input.edition !== 15 } : null;
}

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'toolcallchange');
  const editor = captionField('Edition');
  const field = editor.input;
  field.inputMode = 'numeric';
  field.value = options.mode === 'failed' ? '99' : '14';
  onClose(() => editor.api.destroy());
  const status = state('');
  const body = h('pre');
  const answer = h('div', { class: 'tool-output' });
  const call = h('details', {}, h('summary', {}, 'Request and response'), body);
  const go = action(onClose, ['Run lookup', 'Cancel', 'Retry'], () => (active ? cancel() : execute()));
  let active;
  function cancel() {
    active.abort();
    active = null;
    show('Cancelled');
  }
  function show(phase, input, output, message) {
    host.dataset.phase = phase;
    status.textContent = phase;
    field.disabled = phase === 'Running';
    go.say(field.disabled ? 'Cancel' : phase === 'Failed' ? 'Retry' : 'Run lookup');
    call.hidden = !input;
    body.textContent = input ? JSON.stringify({ input, output, error: message }, null, 2) : '';
    answer.hidden = !message && !output;
    answer.replaceChildren(
      ...(output
        ? [h('strong', {}, output.title), code(output.available ? 'In stock' : 'Sold out')]
        : [message || '']),
    );
    if (!answer.hidden) reveal(answer);
  }
  async function execute() {
    if (active) return;
    const edition = Number(field.value.trim());
    if (!/^\d+$/.test(field.value.trim()) || !Number.isSafeInteger(edition) || edition < 1) {
      show('Failed', undefined, undefined, 'Enter a positive edition number.');
      field.focus();
      return;
    }
    const input = { edition };
    active = new AbortController();
    const { signal } = active;
    show('Running', input);
    const job = { input, signal, name: 'catalog.find' };
    let output, message;
    try {
      output = await (options.lookup
        ? options.lookup(job)
        : request(host, 'agenttool', job, async (data) => {
            if (!still.matches) await new Promise((done) => setTimeout(done, T(420)));
            return find(data);
          }));
      if (!output) message = 'Edition missing. Try 14 or 16.';
    } catch {
      message = 'Lookup failed. Check the connection and retry.';
    }
    if (signal.aborted) return;
    active = null;
    show(message ? 'Failed' : 'Complete', input, output, message);
    emit({ input, output, error: message });
  }
  field.oninput = () => show('Ready');
  submitOnEnter(field, execute);
  onClose(() => active?.abort());
  host.replaceChildren(
    row(h('strong', {}, 'catalog.find'), status),
    row('Edition', editor.root),
    call,
    answer,
    go,
  );
  const input = { edition: Number(field.value) };
  if (options.mode === 'failed') show('Failed', input, null, 'Edition missing. Try 14 or 16.');
  else if (options.mode === 'ready' || options.lookup) show('Ready');
  else show('Complete', input, find({ input }));
  return { destroy: dispose };
}
