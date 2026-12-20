import { savings as validateRecords, showIssue } from '../record-inputs.js';
import { h } from '../../pieces/core.js';
import { studio, select, row, head, hint, state, code, rail, drawing } from '../studio.js';
import { tabbed } from '../workshop.js';
import { usd } from '../finance.js';

const defaults = ['Reserve', 'Travel', 'Studio'];
const amounts = [
  [500000, 318000],
  [220000, 85000],
  [1200000, 340000],
];
const minimum = 5000,
  maximum = 100000;
export const id = 'savings-target',
  name = 'Savings target',
  about = 'Plan a monthly contribution';
export const use =
  'Set a deposit or finish month. Slide through the plan to preview balances. Deposits start next month. The examples exclude interest.';
export const keys = [
  ['Enter or Space', 'Choose a goal.'],
  ['Arrow keys', 'Adjust the deposit by $25 or the date by one month.'],
  ['Home or End', 'Go to either limit.'],
];
export const connect = `document.querySelector('#savings-target').addEventListener('savingstargetchange', e => {
  console.log(e.detail);
});`;
export const settings = (t) => [select(t, 'mode', 'Start', 'reserve', defaults, 'Choose the opening goal.')];
export const variants = defaults.map((label) => [label, { mode: label.toLowerCase() }]);

function seal() {
  const loops = Array.from(
    { length: 48 },
    (_, j) => '<ellipse cx="150" cy="150" rx="146" ry="94" transform="rotate(' + j * 3.75 + ' 150 150)"/>',
  ).join('');
  const art = drawing(
    '',
    '<g fill="none" stroke="currentColor"><g stroke-width="1.6">' +
      loops +
      '</g><circle r="80" cx="150" cy="150" opacity=".2" stroke-width="9"/>' +
      '<circle class="saving-arc" r="80" cx="150" cy="150" pathLength="1" stroke-dasharray="1" stroke-width="9" stroke-linecap="round" transform="rotate(-90 150 150)"/></g>',
    300,
  );
  art.removeAttribute('role');
  art.setAttribute('aria-hidden', 'true');
  return art;
}

export function mount(host, pictures, options = {}) {
  if (Object.hasOwn(options, 'goals')) {
    const issue = validateRecords(options);
    if (issue) return showIssue(host, issue);
  }
  const { emit, number, dispose } = studio(host, id, 'savingstargetchange');
  const modes = options.goals?.map((g) => g.name) ?? defaults;
  const goals = options.goals?.map((g) => [g.targetCents, g.savedCents]) ?? amounts;
  let index = Math.max(
    0,
    modes.findIndex((label) => label.toLowerCase() === options.mode),
  );
  const plans = options.goals?.map((g) => g.monthlyCents) ?? goals.map(() => 25000);
  const now = new Date();
  const calendar = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric' });
  const current = h('strong', { class: 'fin-price' }),
    target = hint(''),
    percent = h('strong'),
    art = seal();
  const caption = hint(''),
    horizon = hint('');
  const monthName = (n) => calendar.format(new Date(now.getFullYear(), now.getMonth() + n, 1));
  const timeline = rail('Balance preview', 0, 1, preview);
  timeline.classList.add('saving-timeline');
  const monthly = h('strong'),
    finish = h('strong'),
    time = state('');
  const amount = rail(
    'Monthly deposit',
    250,
    maximum / 100,
    (v) => setPlan(Math.round(v / 25) * 2500),
    minimum / 100,
  );
  amount.step = '0.01';
  amount.onkeydown = (e) => {
    const delta = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
    if (!delta) return;
    e.preventDefault();
    setPlan(plans[index] + delta * 2500);
  };
  const deadline = rail(
    'Finish by',
    1,
    1,
    (months) => {
      const [goal, saved] = goals[index];
      setPlan(Math.ceil((goal - saved) / months));
    },
    1,
  );
  function setPlan(cents) {
    plans[index] = Math.max(minimum, Math.min(maximum, cents));
    draw(true);
  }
  function position(input, value, label) {
    input.value = value;
    input.setAttribute('aria-valuetext', label);
    input.style.setProperty(
      '--filled',
      (100 * (value - input.min)) / Math.max(1, input.max - input.min) + '%',
    );
  }
  function preview(month) {
    const [goal, saved] = goals[index];
    const balance = Math.min(goal, saved + month * plans[index]);
    const label = month ? 'Plan · ' + monthName(month) : 'Saved so far';
    caption.textContent = label;
    current.toggleAttribute('data-large', goal >= 1000000);
    number(current, usd(balance));
    const funded = balance === goal ? 100 : Math.min(99, Math.round((balance / goal) * 100));
    number(percent, funded + '%');
    art.querySelector('.saving-arc').style.strokeDashoffset = 1 - balance / goal;
    art.style.setProperty('--turn', index * 36 + (month / timeline.max) * 90 + 'deg');
    position(timeline, month, label + ', ' + usd(balance));
  }
  function draw(send) {
    const [targetCents, saved] = goals[index],
      monthlyCents = plans[index];
    const remaining = targetCents - saved,
      months = Math.ceil(remaining / monthlyCents);
    const last = months ? remaining - monthlyCents * (months - 1) : 0;
    const date = monthName(months);
    target.textContent = 'of ' + usd(targetCents);
    horizon.textContent = '+' + months + ' mo';
    timeline.max = Math.max(1, months);
    amount.disabled = timeline.disabled = !months;
    timeline.style.setProperty('--marks', Math.max(1, Math.min(32, months)));
    preview(0);
    number(monthly, usd(monthlyCents));
    number(finish, date);
    deadline.min = Math.ceil(remaining / maximum);
    deadline.max = Math.ceil(remaining / minimum);
    deadline.disabled = deadline.min === deadline.max;
    position(amount, monthlyCents / 100, usd(monthlyCents));
    position(deadline, months, date + ', in ' + months + ' months');
    time.textContent = months
      ? months + (months === 1 ? ' month' : ' months') + ' · Last deposit ' + usd(last)
      : 'Goal reached';
    if (send) emit({ goal: modes[index], monthlyCents, targetCents, months });
  }
  host.replaceChildren(
    row(head('Savings target'), code('USD')),
    tabbed('Goal', modes, index, (i) => {
      index = i;
      draw(true);
    }),
    h(
      'div',
      { class: 'saving-note' },
      h('div', { class: 'saving-balance' }, caption, current, target),
      h('div', { class: 'saving-seal' }, art, percent),
      h('div', { class: 'saving-preview' }, hint('Today'), timeline, horizon),
    ),
    h(
      'div',
      { class: 'saving-plan' },
      row(hint('Monthly deposit'), monthly),
      amount,
      row(hint('Finish by'), finish),
      deadline,
      time,
    ),
  );
  draw(false);
  return { destroy: dispose };
}
