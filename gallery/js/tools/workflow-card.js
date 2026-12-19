import { studio, select, stack, state } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { line, tile, tabbed, meter } from '../workshop.js';

export const id = 'workflow-card',
  name = 'Workflow card',
  about = 'Test a workflow';
export const use = 'Choose the step after a sample upload and test its output.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Resize', 'Label', 'Archive'];
export const settings = (t) => [select(t, 'mode', 'Action', 'resize', modes, 'Choose the starting action.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#workflow-card');
mount(demo, [], demo.dataset);
demo.addEventListener('workflowcardchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'workflowcardchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  let done = false;
  const track = meter(0),
    note = state('Waiting for a file'),
    next = primary(onClose, ['Run test', 'Reset'], () => {
      done = !done;
      note.textContent = done
        ? ['Saved at 800 px', 'Title added', 'Moved to archive'][index]
        : 'Waiting for a file';
      track.set(done ? 100 : 0);
      next.say(done ? 'Reset' : 'Run test');
      emit({ action: modes[index], done });
    });
  const group = tabbed('Action', modes, index, (i) => {
    index = i;
    if (done) next.button.click();
  });
  host.replaceChildren(line(tile('01'), stack('File received', 'proof.tif')), group, track, note, next);
  return { destroy: dispose };
}
