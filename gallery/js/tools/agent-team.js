import { h, T, still } from '../../pieces/core.js';
import { studio, select, row, photo, head, code, hint, state, reveal } from '../studio.js';
import { action } from '../studio-action.js';

export const id = 'agent-team',
  name = 'Agent team',
  about = 'Retry a failed worker';
export const use =
  'Replay three independent label checks. One worker times out. Retry only that worker. The sample bundle unlocks when all three checks return.';
export const keys = [['Enter or Space', 'Start, retry the failed worker or reset']];
const phases = ['Ready', 'Blocked', 'Complete'];
export const settings = (t) => [select(t, 'phase', 'Run', 'ready', phases, 'Choose an initial team state.')];
export const variants = phases.map((label) => [label, { phase: label.toLowerCase() }]);
export const connect = `document.querySelector('#agent-team').addEventListener('agentteamchange', e => {
  console.log(e.detail.workers, e.detail.complete);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'agentteamchange');
  const names = ['Scout', 'Editor', 'Proof'];
  const images = pictures.slice(0, 3);
  if (images.length < 3) {
    host.replaceChildren(hint('Add three pictures to check.'));
    return { destroy: dispose };
  }
  const workers = names.map((name, i) => ({ name, id: i + 1, attempts: 0, status: 'Ready' }));
  const progress = code(''),
    message = state('');
  const rows = workers.map((w, i) =>
    h(
      'div',
      { class: 'team-worker' },
      photo(images[i]),
      h('div', {}, h('strong', {}, w.name), hint(images[i].title)),
      code('Ready'),
    ),
  );
  const jobs = new Set();
  const run = action(onClose, ['Run team', 'Checking', 'Retry Editor', 'Reset'], () => {
    if (jobs.size) return;
    if (workers.every((w) => w.status === 'Passed')) {
      reset('ready', true);
      return;
    }
    for (const w of workers.filter((w) => w.status !== 'Passed')) {
      w.status = 'Checking';
      w.attempts++;
      if (still.matches) {
        finish(w);
        continue;
      }
      const job = setTimeout(
        () => {
          jobs.delete(job);
          finish(w);
          paint(true);
        },
        T([340, 750, 530][w.id - 1]),
      );
      jobs.add(job);
    }
    paint(true);
  });
  onClose(() => jobs.forEach(clearTimeout));
  function finish(w) {
    w.status = w.id === 2 && w.attempts === 1 ? 'Timed out' : 'Passed';
  }
  function reset(phase, send = false) {
    workers.forEach((w) => {
      w.attempts = phase === 'ready' ? 0 : phase === 'complete' && w.id === 2 ? 2 : 1;
      if (w.attempts) finish(w);
      else w.status = 'Ready';
    });
    paint(send);
  }
  function paint(send) {
    const complete = workers.every((w) => w.status === 'Passed');
    const blocked = workers.some((w) => w.status === 'Timed out');
    const busy = jobs.size > 0;
    workers.forEach((w, i) => {
      const node = rows[i];
      if (node.dataset.status === w.status) return;
      node.dataset.status = w.status;
      node.lastChild.textContent = w.status;
      if (send) reveal(node.lastChild);
    });
    progress.textContent = workers.filter((w) => w.status === 'Passed').length + ' / 3';
    message.textContent = busy
      ? 'Checking print labels…'
      : complete
        ? 'All three labels ready.'
        : blocked
          ? 'Waiting for Editor. Two results saved.'
          : 'Three workers · One label each';
    run.button.setAttribute('aria-disabled', String(busy));
    run.say(busy ? 'Checking' : complete ? 'Reset' : blocked ? 'Retry Editor' : 'Run team');
    if (send)
      emit({
        workers: workers.map((w) => ({ ...w })),
        complete,
        labels: complete ? images.map((p) => p.title) : null,
      });
  }
  host.replaceChildren(
    row(head('Label review'), code('REPLAY')),
    h('div', { class: 'team-workers' }, rows),
    row(message, progress),
    run,
  );
  reset(options.phase || ({ editor: 'blocked', proof: 'complete' }[options.mode] ?? 'ready'));
  return { destroy: dispose };
}
