import { action as primary } from '../studio-action.js';
import { h } from '../../pieces/core.js';
import { key } from '../specimen.js';
import { studio, photo, stack, select, row, code, head, state, reveal } from '../studio.js';

export const id = 'approval-card',
  name = 'Approval card',
  about = 'Review a tool request';
export const use =
  'Review an export request and approve or decline it. The demo uses a local queue. Pass a proposal with id, agent, title, description and tool for a one-time decision.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'mode', 'Format', 'pdf', ['PDF', 'PNG', 'SVG'], 'Choose the starting format.'),
];
export const variants = [
  ['PDF', { mode: 'pdf' }],
  ['PNG', { mode: 'png' }],
  ['SVG', { mode: 'svg' }],
];
export const connect = `const card = document.querySelector('#approval-card');
card.configure({ proposal: {
  id:'call-42', agent:'Editor', title:'Save this draft?',
  description:'Save one draft without publishing.', tool:'draft.save'
}});
card.addEventListener('approvalcardchange', e => {
  recordDecision(e.detail.id, e.detail.approved);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'approvalcardchange');
  const format = ['PDF', 'PNG', 'SVG'][Math.max(0, ['pdf', 'png', 'svg'].indexOf(options.mode))];
  const proposal = options.proposal;
  let decision = null;
  const title = head(''),
    description = state(''),
    flag = code('');
  const no = key('Decline', 'Decline', () => decide(false));
  const yes = primary(onClose, ['Approve', 'Reset'], () => decide(decision === null ? true : null));
  function decide(value) {
    if (proposal && decision !== null) return;
    decision = value;
    if (proposal) {
      title.textContent = proposal.title;
      description.textContent = value === null ? proposal.description : 'Decision recorded';
      flag.textContent = value === null ? 'Pending' : value ? 'Approved' : 'Declined';
      no.disabled = yes.button.disabled = value !== null;
      if (value !== null) emit({ id: proposal.id, approved: value, tool: proposal.tool });
      return;
    }
    title.textContent = value === null ? 'Export this proof?' : value ? 'Proof queued' : 'Export skipped';
    description.textContent =
      value === null
        ? 'Add one file to the sample export queue.'
        : value
          ? '1 file in the sample queue'
          : 'The queue is empty';
    flag.textContent = value === null ? 'Pending' : value ? 'Approved' : 'Declined';
    no.disabled = value !== null;
    yes.say(value === null ? 'Approve' : 'Reset');
    reveal(title);
    if (value !== null) emit({ approved: value, format });
  }
  host.replaceChildren(
    row(code(proposal?.agent || 'Studio assistant'), flag),
    title,
    proposal
      ? code(proposal.tool)
      : h(
          'div',
          { class: 'file st-row' },
          photo(pictures[1]),
          stack('After dark.' + format.toLowerCase(), format + ' · A3'),
        ),
    description,
    h('div', { class: 'st-grid' }, no, yes),
  );
  decide(null);
  return { destroy: dispose };
}
