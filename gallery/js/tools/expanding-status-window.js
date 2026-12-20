import { accepts, expanding_status_window as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { mark, key } from '../specimen.js';
import { studio, select, icons, motion, row, pile, hint, code, state } from '../studio.js';
import { div, label, dot, meter } from '../workshop.js';

export const id = 'expanding-status-window',
  name = 'Expanding status window',
  about = 'Open a live status';
export const use = 'Open the status strip to check the time left on a repeating sample job.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Export', 'Upload', 'Render'];
export const settings = (t) => [select(t, 'mode', 'Job', 'export', modes, 'Choose the starting job.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#expanding-status-window');
mount(demo, [], demo.dataset);
demo.addEventListener('expandingstatuswindowchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Give a job, detail, percent and seconds left. New snapshots replace the sample timer.',
    );

  const { emit, dispose, onClose } = studio(host, id, 'expandingstatuswindowchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const strip = key(
    null,
    [],
    () => {
      open = !open;
      paint();
      emit({ open, job: input?.job ?? modes[index] });
    },
    'status-strip',
  );
  const details = pile(),
    contents = div('inside', details),
    value = code(''),
    progress = meter(0),
    time = state('');
  let open = false,
    pct = input?.percent ?? [24, 45, 76][index];
  strip.append(dot(), label(input?.job ?? modes[index]), value, mark(icons.plus));
  details.append(progress, row(hint(input?.detail ?? ['4 plates', '6 files', 'Film 02'][index]), time));
  function paint() {
    strip.setAttribute('aria-expanded', open);
    contents.inert = !open;
    contents.classList.toggle('expanded', open);
  }
  function update() {
    value.textContent = Math.floor(pct) + '%';
    progress.set(pct);
    time.textContent = (input?.seconds ?? Math.ceil((100 - pct) / 4)) + 's left';
  }
  host.replaceChildren(strip, contents);
  paint();
  update();
  if (!input)
    motion(host, onClose, (dt) => {
      pct = (pct + dt * 4) % 100;
      update();
    });
  return { destroy: dispose };
}
