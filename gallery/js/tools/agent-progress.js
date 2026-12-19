import { action } from '../studio-action.js';
import { h, T } from '../../pieces/core.js';
import { mark } from '../specimen.js';
import { studio, select, icons, row, pile, state } from '../studio.js';

export const id = 'agent-progress',
  name = 'Agent progress',
  about = 'Track a running job';
export const use =
  'Follow a sample gallery audit. Pause or resume the playback. Send agentprogress events with your own tasks, completed count and optional status to replace the playback.';
export const keys = [['Space or Enter', 'Start, pause or resume the run.']];
export const settings = (t) => [
  select(t, 'mode', 'Job', 'starting', ['Starting', 'Review', 'Complete'], 'Choose the starting job.'),
];
export const variants = [
  ['Queued', { mode: 'starting' }],
  ['In review', { mode: 'review' }],
  ['Complete', { mode: 'complete' }],
];
export const connect = `const view = document.querySelector('#agent-progress');
view.addEventListener('agentprogresschange', e => {
  console.log(e.detail.completed);
});
view.dispatchEvent(new CustomEvent('agentprogress', {detail: {
  tasks: ['Read files', 'Check links', 'Write report'],
  completed: 2, status: 'Writing the report'
}}));`;

export function mount(host, pictures, options = {}) {
  const { emit, number, pop, dispose, onClose } = studio(host, id, 'agentprogresschange');
  const tasks = ['Read the gallery index', 'Check preview links', 'Test keyboard input', 'Write the report'];
  let n = options.mode === 'complete' ? tasks.length : options.mode === 'review' ? 2 : 0;
  let timer,
    active = false,
    started = n > 0;
  const count = h('strong', { class: 'st-stat' }),
    status = state(''),
    list = pile();
  const meter = h(
    'div',
    {
      class: 'job-meter',
      role: 'progressbar',
      'aria-label': 'Job progress',
      'aria-valuemin': 0,
      'aria-valuemax': 100,
    },
    Array.from({ length: 20 }, () => h('i')),
  );
  const play = action(onClose, ['Start job', 'Pause', 'Resume', 'Replay'], () => {
    if (n === tasks.length) n = 0;
    active = !active;
    started = true;
    clearTimeout(timer);
    if (active) timer = setTimeout(advance, T(820));
    draw();
  });
  function advance() {
    n++;
    active = n < tasks.length;
    if (active) timer = setTimeout(advance, T(820));
    draw();
    pop(list.children[n - 1].lastChild);
    emit({ completed: n, total: tasks.length });
  }
  function draw(run) {
    const names = run?.tasks ?? tasks;
    const completed = Math.max(0, Math.min(names.length, Math.floor(run?.completed ?? n)));
    const percent = names.length ? Math.round((completed * 100) / names.length) : 0;
    list.replaceChildren(
      ...names.map((task, i) => {
        const step = row(
          h('div', { class: 'st-row' }, h('span', { class: 'stage-no' }, i + 1), task),
          mark(icons.check),
        );
        step.classList.toggle('done', i < completed);
        step.classList.toggle('next', i === completed);
        return step;
      }),
    );
    number(count, percent + '%');
    meter.setAttribute('aria-valuenow', percent);
    Array.from(meter.children).forEach((e, i) => e.classList.toggle('filled', i * 5 < percent));
    status.textContent =
      run?.status ??
      (percent === 100 ? (run ? 'Complete' : 'Report ready') : completed + ' of ' + names.length + ' done');
    play.hidden = !!run;
    if (!run) play.say(active ? 'Pause' : n === tasks.length ? 'Replay' : started ? 'Resume' : 'Start job');
  }
  function update({ detail }) {
    clearTimeout(timer);
    active = false;
    draw(detail);
  }
  host.addEventListener('agentprogress', update);
  onClose(() => {
    clearTimeout(timer);
    host.removeEventListener('agentprogress', update);
  });
  host.replaceChildren(row(count, status), meter, list, play);
  draw(options.run);
  return { destroy: dispose };
}
