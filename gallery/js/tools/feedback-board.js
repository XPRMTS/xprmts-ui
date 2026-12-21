import { loadRequests, releaseSession, requestLimit } from '../board-session.js';
import { key, mark } from '../specimen.js';
import { h } from '../../pieces/core.js';
import { accepts, feedback_board as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { studio, select, row, pile, state, reveal } from '../studio.js';
import { captionField } from '../preview-field.js';
import { action as primary } from '../studio-action.js';
import { label } from '../workshop.js';

export const id = 'feedback-board',
  name = 'Feedback board',
  about = 'Find requests';
export const use = 'Search existing requests. Add a new suggestion to the current sample board.';
export const keys = [['Tab', 'Move to Search or add.'], ['Typing', 'Type a request to filter the list.'], ['Space or Enter', 'Activate Post request to add an idea.']];
const modes = ['Print', 'Shop', 'Mobile'];
export const settings = (t) => [select(t, 'mode', 'Board', 'print', modes, 'Choose the starting board.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#feedback-board');
mount(demo, [], demo.dataset);
demo.addEventListener('feedbackboardchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(host, 'Check the input. Supply a topic and up to 24 unique short requests.');

  const { emit, dispose, onClose } = studio(host, id, 'feedbackboardchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const session = releaseSession(host, onClose);
  if (session) {
    requestDesk(host, session, options.input, onClose, emit);
    return { destroy:dispose };
  }
  const entries = options.input
      ? [...options.input.requests]
      : [
          ['Matte stock', 'Print preview'],
          ['Gift wrap', 'Order tracking'],
          ['Bigger text', 'Tablet mode'],
        ][index],
    field = captionField('Search or add'),
    entryField = field.input,
    results = pile(),
    note = state('');
  onClose(() => field.api.destroy());
  function paint() {
    const term = entryField.value.trim().toLowerCase(),
      items = entries.filter((item) => item.toLowerCase().includes(term));
    results.replaceChildren(...items.map((item) => label(item)));
    results.hidden = !items.length;
    note.textContent = items.length + ' requests';
  }
  const action = primary(onClose, ['Post request'], () => {
    const v = entryField.value.trim();
    if (!v) {
      entryField.focus();
      return;
    }
    if (entries.some((x) => x.toLowerCase() === v.toLowerCase())) {
      note.textContent = 'Already on the board';
      return;
    }
    entries.unshift(v);
    entryField.value = '';
    entryField.dispatchEvent(new Event('input'));
    reveal(results);
    emit({ request: v });
  });
  entryField.oninput = paint;
  host.replaceChildren(row(label(options.input?.topic ?? modes[index]), note), field.root, results, action);
  paint();
  return { destroy: dispose };
}

function requestDesk(host, {data, watch, update}, input, onClose, emit) {
  const field = captionField('Find or suggest a change');
  onClose(() => field.api.destroy());
  const note = state('');
  loadRequests({data,update}, id, input?.requests.map(name => ({name,votes:0,days:1})));
  const action = primary(onClose,['Post request'],submit);
  action.button.disabled = true;
  field.input.maxLength = 120;
  let estimate = 1;
  const value = h('span', {role:'status'});
  const less = key('Decrease estimate', mark('M5 12h14'), () => change(-1));
  const more = key('Increase estimate', mark('M5 12h14M12 5v14'), () => change(1));
  function change(by) {
    estimate += by;
    less.disabled = estimate === 1;
    more.disabled = estimate === 8;
    value.textContent = estimate + (estimate === 1 ? ' day' : ' days');
  }
  change(0);
  const stepper = row(less,value,more);
  stepper.classList.add('request-days');
  const full = () => data.requests.length >= requestLimit;
  const limitNote = `This board holds ${requestLimit} ideas. You can still search and vote.`;
  function submit() {
    if (full()) {
      note.textContent = limitNote;
      return;
    }
    const name = field.input.value.trim();
    if (!name) return field.input.focus();
    if (data.requests.some(r => r.name.toLowerCase() === name.toLowerCase())) {
      note.textContent = 'Already listed. Vote for this idea instead.';
      return;
    }
    data.requests.unshift({name,votes:0,days:estimate});
    change(1-estimate);
    field.input.value = '';
    field.input.dispatchEvent(new Event('input'));
    note.textContent = 'Idea added. Vote for it to put it on the schedule.';
    emit({request:name});
  }
  field.input.oninput = () => {
    note.textContent = '';
    data.query = field.input.value.trim().toLowerCase();
    action.button.disabled = !data.query || full();
    update();
  };
  field.input.onkeydown = e => {
    if (e.key === 'Enter' && !e.isComposing) {e.preventDefault(); submit();}
    if (e.key === 'Escape') {
      field.input.value = '';
      field.input.dispatchEvent(new Event('input'));
    }
  };
  host.classList.add('request-desk');
  const size = h('span',{class:'st-code'});
  host.replaceChildren(row(label(input?.topic || 'Print shop requests'),size),field.root,row(h('div',{class:'request-estimate'},h('span',{class:'st-sub'},'Time to build'),stepper),action),note);
  watch(() => {
    if (full()) note.textContent = limitNote;
    else if (data.picks.length && !data.query) note.textContent = '';
    size.textContent = data.requests.length + (data.requests.length === 1 ? ' idea' : ' ideas');
  });
}
