import { releaseSession } from '../board-session.js';
import { action as primary } from '../studio-action.js';
import { accepts, project_timeline as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { h } from '../../pieces/core.js';
import { key, press } from '../specimen.js';
import { studio, select, row, pile, hint, code, head, panel, state, rail } from '../studio.js';
import { div, label } from '../workshop.js';

export const id = 'project-timeline',
  name = 'Project timeline',
  about = 'Move a deadline';
export const use = 'Pick a task. Move its deadline and check whether the tasks still run in order.';
export const keys = [['Tab', 'Move to Deadline.'], ['Arrow keys', 'Move the selected deadline and check the task order.'], ['Space or Enter', 'Choose the task to adjust.']];
const defaultModes = ['Sketch', 'Proof', 'Print'];
export const settings = (t) => [
  select(t, 'mode', 'Task', 'sketch', defaultModes, 'Choose the starting task.'),
];
export const variants = defaultModes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#project-timeline');
mount(demo, [], demo.dataset);
demo.addEventListener('projecttimelinechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Give a month and three tasks with deadlines from day 1 through 10.',
    );
  const { emit, dispose, onClose } = studio(host, id, 'projecttimelinechange');
  const board = releaseSession(host, onClose);
  const modes = input ? input.labels : board ? ['Design','Build','Test'] : defaultModes;
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const restoring = board?.data.restoring.delete(id);
  if (board && (input || !restoring) && board.data.deadlines !== JSON.stringify(input)) {
    board.data.deadlines = JSON.stringify(input);
    board.data.due = input ? [...input.days] : [2, 7, 10];
  }
  const due = board ? board.data.due : input ? [...input.days] : [2, 5, 8],
    date = code(''),
    caption = state('');
  const tasks = modes.map((name, i) => {
    const track = div('track', h('i'));
    const b = key(
      board ? null : name,
      [label(name), track],
      event => {
        index = i;
        if (board && event.detail && track.contains(event.target)) {
          const box = track.getBoundingClientRect();
          const day = Math.floor((event.clientX - box.left) * 10 / box.width) + 1;
          due[i] = Math.min(10, Math.max(1, day));
        }
        paint();
        emit({ task: name, day: due[i] });
      },
      'st-wide',
    );
    return b;
  });
  const days = rail(
    'Deadline',
    due[index],
    10,
    (v) => {
      due[index] = v;
      paint();
      emit({ task: modes[index], day: v });
    },
    1,
  );
  function paint() {
    tasks.forEach((b, i) => {
      press(b, i === index);
      if (board) b.setAttribute('aria-description', 'Deadline ' + month + ' ' + due[i]);
      const start = board && i ? Math.min(due[i-1],due[i]-1) : board ? 0 : due[i]-1;
      const bar = b.querySelector('i');
      bar.style.left = start * 10 + '%';
      bar.style.width = (due[i]-start) * 10 + '%';
      if (board) {
        bar.style.setProperty('--stage-days',due[i]-start);
        bar.textContent = due[i];
      }
    });
    plan?.paint();
    days.value = due[index];
    date.textContent = (input?.month ?? 'Jun') + ' ' + due[index];
    caption.textContent = due.some((v, i) => i && v <= due[i - 1])
      ? 'Check the task order'
      : modes[index] + ' deadline';
  }
  const title = head('Print run');
  const month = input?.month ?? 'Jun';
  const schedule = pile(tasks);
  function fitDates(effort) {
    const old = [...due];
    due[0] = Math.min(due[0],9-effort);
    due[1] = Math.min(9,Math.max(due[1],due[0]+effort));
    due[2] = Math.max(due[2],due[1]+1);
    index = 1;
    paint();
    tasks[index].focus({preventScroll:true});
    due.forEach((day,i) => {
      if (day !== old[i]) emit({task:modes[i],day});
    });
  }
  const plan = board && releasePlan(board, due, month, modes, onClose, fitDates);
  if (board) {
    host.classList.add('release-calendar');
    schedule.prepend(div('release-days', code(month), ...Array.from({length:10}, (_, i) => hint(String(i+1)))));
  }
  host.replaceChildren(
    plan ? plan.summary : row(title, date),
    ...(plan ? [row(head('Set deadlines'),date)] : []),
    schedule,
    plan ? row(caption, days) : panel(caption, days, row(hint(month + ' 1'), hint(month + ' 10'))),
    ...(plan ? [plan.save] : []),
  );
  paint();
  return { destroy: dispose };
}

function releasePlan(board, due, month, modes, onClose, fitDates) {
  const {data} = board;
  const balance = state('');
  const title = head('');
  const cells = Array.from({length:10}, (_,i) => h('i',{},String(i+1)));
  const meter = h('div',{class:'release-meter','aria-hidden':true},cells);
  const scope = h('div',{class:'release-scope'});
  const save = primary(onClose,['Save release brief'],() => {
    const lines = [
      'Release brief · ' + month + ' 1–' + due[2], '',
      ...data.picks.map(p => p.name + ' · ' + (p.votes+1) + (p.votes ? ' votes' : ' vote') + ' · ' + p.days + 'd'),
      '', balance.textContent, '',
      ...modes.map((name,i) => name + ' due ' + month + ' ' + due[i]),
    ];
    const url = URL.createObjectURL(new Blob([lines.join('\n')],{type:'text/plain'}));
    h('a',{href:url,download:'release-brief.txt'}).click();
    setTimeout(() => URL.revokeObjectURL(url),1000);
  });
  const effortDays = () => data.picks.reduce((n,item) => n+item.days,0);
  const fit = key(null,'Fit dates',() => fitDates(Math.max(1,effortDays())),'fit-dates');
  const summary = h('div',{class:'release-plan'},row(code('NEXT RELEASE'),code(month+' 1 – 10')),title,meter,scope,row(balance,fit));
  function preview(item) {
    const start = data.picks.includes(item)
      ? data.picks.slice(0,data.picks.indexOf(item)).reduce((day,p) => day+p.days,due[0])
      : due[0] + effortDays();
    cells.forEach((cell,i) => {
      const show = item && data.capacity > 0 && i >= start && i < start + item.days;
      cell.toggleAttribute('data-preview',Boolean(show));
      cell.toggleAttribute('data-late',Boolean(show && i >= due[1]));
    });
  }
  data.preview = preview;
  onClose(() => { if (data.preview === preview) delete data.preview; });
  function paint() {
    const capacity = due[1]-due[0];
    const effort = effortDays();
    const free = capacity - effort;
    const valid = capacity > 0 && due[1] < due[2];
    const available = valid ? capacity : 0;
    if (data.capacity !== available) {
      data.capacity = available;
      board.update();
    }
    preview(null);
    const n = Math.abs(free);
    const unit = n === 1 ? ' day' : ' days';
    title.textContent = !valid ? 'Dates overlap' :
      free === 0 ? (capacity === 1 ? '1 day planned' : 'All ' + capacity + ' days planned') :
      n + unit + (free < 0 ? ' over capacity' : ' available');
    fit.hidden = (valid && free >= 0) || effort > 8;
    balance.textContent = effort > 8 ? 'Leave one day each for the first and last stages. Remove a vote.' : !valid ? 'Give each stage at least one day.' :
      effort + ' of ' + capacity + (capacity === 1 ? ' day booked' : ' days booked') +
      (free < 0 ? '. Move the dates or remove a vote.' : ' · ' + month + ' ' + (due[0]+1) + '–' + due[1]);
    save.button.disabled = !valid || free < 0 || !data.picks.length;
    cells.forEach((cell,i) => {
      const used = i - due[0];
      cell.dataset.kind = !valid || used < 0 || i >= due[2] ? 'out' :
        used < effort ? (used >= capacity ? 'over' : used < data.picks[0].days ? 'first' : 'second') :
        used < capacity ? 'open' : 'out';
    });
  }
  let last;
  board.watch(() => {
    if (last && last.length === data.picks.length && last.every((p,i) => data.picks[i] === p)) return;
    last = [...data.picks];
    scope.replaceChildren(...data.picks.map(p => h('span',{},p.name)));
    if (!data.picks.length) scope.append(hint('Pick a request to see how many days it takes.'));
    paint();
  });
  return {paint,summary,save};
}
