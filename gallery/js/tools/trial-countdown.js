import { action as primary } from '../studio-action.js';
import { h } from '../../pieces/core.js';
import { key, press } from '../specimen.js';
import { studio, select } from '../studio.js';

export const id = 'trial-countdown',
  name = 'Trial countdown',
  about = 'See time left';
export const use =
  'Set endsAt to show a real UTC deadline or step through a sample 14-day trial. Jump to the last day or reset the trial to see every state.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'start', 'Trial', 'middle', ['New', 'Middle', 'Last', 'Ended'], 'Select a point in the trial.'),
];
export const variants = [
  ['Fresh start', { start: 'new' }],
  ['One day left', { start: 'last' }],
  ['Trial over', { start: 'ended' }],
];
export const connect = `const demo = document.querySelector('#trial-countdown');
mount(demo, [], demo.dataset);
demo.addEventListener('trialchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, number, dispose, onClose } = studio(host, id, 'trialchange');
  const end = Date.parse(options.endsAt);
  if (Number.isFinite(end)) {
    const count = h('strong'),
      state = h('span', { role: 'status' });
    const deadline = h('time', { datetime: options.endsAt }, new Date(end).toUTCString());
    host.replaceChildren(
      h('div', { class: 'xpui-tool-row' }, h('span', {}, 'Studio trial'), state),
      count,
      deadline,
    );
    let timer;
    function update(send) {
      clearTimeout(timer);
      const day = 86400000,
        left = Math.max(0, end - Date.now()),
        remaining = Math.ceil(left / day);
      count.textContent = remaining + (remaining === 1 ? ' day left' : ' days left');
      state.textContent = remaining ? 'Ends at' : 'Expired';
      if (left) timer = setTimeout(() => update(true), left - (remaining - 1) * day);
      if (send) emit({ endsAt: options.endsAt, remaining, expired: !left });
    }
    const refresh = () => {
      if (!document.hidden) update(false);
    };
    document.addEventListener('visibilitychange', refresh);
    onClose(() => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
    });
    update(false);
    return { destroy: dispose };
  }
  let day = { new: 1, last: 14, ended: 15 }[options.start] ?? 8;
  const remaining = h('strong'),
    state = h('span', { role: 'status' });
  const tickets = Array.from({ length: 14 }, (_, i) => key('Day ' + (i + 1), String(i + 1), () => go(i + 1)));
  const next = primary(onClose, ['Next day', 'End trial', 'Restart'], () => go(day === 15 ? 1 : day + 1));
  const last = key('Last day', 'Last day', () => go(14));
  host.replaceChildren(
    h('div', { class: 'xpui-tool-row' }, h('span', {}, 'Studio trial'), state),
    remaining,
    h('div', { class: 'trial-days' }, tickets),
    h('div', { class: 'st-grid' }, last, next),
  );
  function go(d, change = true) {
    day = d;
    tickets.forEach((b, i) => {
      press(b, i === day - 1);
      b.toggleAttribute('data-used', i < day - 1);
    });
    last.disabled = day === 14;
    state.textContent = day === 15 ? 'Expired' : 'Day ' + day + ' of 14';
    number(remaining, 15 - day + (day === 14 ? ' day left' : ' days left'));
    next.say(day === 15 ? 'Restart' : day === 14 ? 'End trial' : 'Next day');
    if (change) emit({ day, remaining: 15 - day, expired: day === 15 });
  }
  go(day, false);
  return { destroy: dispose };
}
