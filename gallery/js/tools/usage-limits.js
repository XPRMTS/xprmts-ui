import { h } from '../../pieces/core.js';
import { studio, select, row, head, hint, state, code, reveal } from '../studio.js';
import { tabbed } from '../workshop.js';
import { action } from '../studio-action.js';
import { sample, review, report } from '../agent-review.js';

export const id = 'usage-limits',
  name = 'Usage limits',
  about = 'Track model requests';
export const use =
  'Each sample check needs one daily request and 500 tokens. Switch to another model when either budget runs out. Set reset for requests and tokenReset for a separate token window. Custom data is read-only.';
export const keys = [['Space or Enter', 'Select a model or run a check.']];
const limits = [
  { model: 'Craft', used: 18, limit: 20, tokensLeft: 1800, reset: '00:00 UTC' },
  { model: 'Swift', used: 12, limit: 60, tokensLeft: 12000, reset: '00:00 UTC' },
  { model: 'Lens', used: 6, limit: 10, tokensLeft: 100, tokenReset: '14:30 UTC', reset: '00:00 UTC' },
];
export const settings = (t) => [
  select(
    t,
    'model',
    'Model',
    'craft',
    limits.map((l) => l.model),
    'Choose the opening allowance.',
  ),
];
export const variants = limits.map((l) => [l.model, { model: l.model.toLowerCase() }]);
export const connect = `document.querySelector('#usage-limits').configure({
  limits: [{model:'Reviewer',used:42,limit:50,reset:'00:00 UTC'}]
});
document.querySelector('#usage-limits').addEventListener('quotachange', e => console.log(e.detail));`;

export function mount(host, pictures, options = {}) {
  const { emit, number, dispose, onClose } = studio(host, id, 'quotachange');
  if (options.limits !== undefined && (!Array.isArray(options.limits) || !options.limits.length)) {
    host.replaceChildren(code('No usage data.'));
    return { destroy: dispose };
  }
  const supplied = options.limits?.length > 0;
  const data = (supplied ? options.limits : limits).map((l) => ({ ...l }));
  let index = Math.max(
    0,
    data.findIndex((l) => l.model.toLowerCase() === options.model),
  );
  const value = h('strong'),
    label = hint('requests left'),
    reset = code(''),
    detail = state(''),
    status = state('');
  const cost = 500;
  const canRun = (q) => q.used < q.limit && (q.tokensLeft ?? Infinity) >= cost;
  const budget = hint(''),
    available = code('');
  const tokenLine = row(budget, available),
    tokenTime = code('');
  const bars = Array.from({ length: 40 }, () => h('i'));
  const tabs = tabbed(
    'Model',
    data.map((l) => l.model),
    index,
    (i) => {
      index = i;
      show(true);
    },
  );
  const run = action(onClose, ['Check gallery.json', 'Limit reached'], () => {
    const q = data[index];
    if (supplied || !canRun(q)) return;
    const message = report(review(sample));
    q.used++;
    q.tokensLeft -= cost;
    show(true, message);
    reveal(status);
  });
  run.hidden = supplied;
  host.replaceChildren(
    row(head('Daily requests'), code(supplied ? '' : 'SAMPLE')),
    tabs,
    row(value, label),
    h('div', { class: 'quota-bars', 'aria-hidden': true }, bars),
    row(detail, reset),
    tokenLine,
    tokenTime,
    status,
    run,
  );
  function show(change, message = '') {
    const q = data[index],
      left = Math.max(0, q.limit - q.used);
    number(value, left);
    detail.textContent = q.used + ' of ' + q.limit + ' used';
    reset.textContent = 'Resets ' + q.reset;
    bars.forEach((b, i) => b.toggleAttribute('data-used', i * q.limit < q.used * bars.length));
    tokenLine.hidden = q.tokensLeft == null;
    budget.textContent = 'Tokens left · ' + cost + ' per check';
    available.textContent = q.tokensLeft?.toLocaleString('en-US') ?? '';
    run.button.disabled = !canRun(q);
    run.say(canRun(q) ? 'Check gallery.json' : 'Limit reached');
    const next = data.find(canRun);
    tokenTime.hidden = q.tokensLeft == null;
    tokenTime.textContent = 'Token reset · ' + (q.tokenReset || q.reset);
    const blocked = [];
    if (!left) blocked.push('requests');
    if (q.tokensLeft < cost) blocked.push('tokens');
    status.textContent = [
      message,
      !left ? 'Request limit reached.' : null,
      blocked.includes('tokens') ? 'Too few tokens for this check.' : null,
      !canRun(q)
        ? next
          ? 'Switch to ' + next.model + ' to continue.'
          : 'Limit reached for all models.'
        : null,
    ]
      .filter(Boolean)
      .join(' · ');
    status.hidden = !status.textContent;
    if (change)
      emit({
        ...q,
        remaining: left,
        blockedBy: blocked[0] ?? null,
        blocked,
        tokenReset: q.tokensLeft == null ? null : q.tokenReset || q.reset,
      });
  }
  show(false);
  return { destroy: dispose };
}
