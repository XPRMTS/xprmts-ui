import { action as primary } from '../studio-action.js';
import { h, clamp } from '../../pieces/core.js';
import { key, mark } from '../specimen.js';
import { studio, select, icons } from '../studio.js';

export const id = 'charging-status',
  name = 'Charging status',
  about = 'Set a limit';
export const use = 'Plug in to simulate charging. Drag the limit to stop early. Start over with Reset.';
export const keys = [
  ['Arrows', 'Change the charge limit by five percent'],
  ['Space or Enter', 'Connect or reset'],
];
export const settings = (t) => [
  select(t, 'level', 'Battery', 'half', ['Low', 'Half', 'Full'], 'Set the charge level.'),
  select(t, 'cap', 'Limit', '80', ['60', '80', '100'], 'Choose the target percentage.'),
];
export const variants = [
  ['Low power', { level: 'low', cap: 60 }],
  ['Charging', { charging: true }],
  ['Ready', { level: 'full', cap: 100 }],
];
export const connect = `const demo = document.querySelector('#charging-status');
mount(demo, [], demo.dataset);
demo.addEventListener('chargechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, number, dispose, onClose } = studio(host, id, 'chargechange');
  const initial = { low: 12, full: 100 }[options.level] ?? 54;
  let percent = initial,
    connected = !!options.charging,
    timer;
  const segments = Array.from({ length: 25 }, () => h('i'));
  const body = h('div', { class: 'cell-pack', 'aria-hidden': true }, segments);
  const value = h('strong'),
    status = h('span', { class: 'st-sub', role: 'status' });
  const reset = key(
    'Reset battery',
    mark(icons.undo),
    () => {
      percent = initial;
      connected = false;
      update();
    },
    'st-icon',
  );
  const plug = primary(onClose, ['Plug in', 'Unplug'], () => {
    connected = !connected;
    update();
  });
  const amount = h('span'),
    cap = h('input', {
      type: 'range',
      min: 60,
      max: 100,
      step: 5,
      value: options.cap ?? 80,
      'aria-label': 'Charge limit',
      oninput: () => update(),
    });
  host.replaceChildren(
    h('div', { class: 'xpui-tool-row' }, value, reset),
    body,
    status,
    h('div', { class: 'st-row' }, h('span', {}, 'Limit'), cap, amount),
    plug,
  );
  function update(notify = true) {
    const limit = +cap.value,
      active = connected && percent < limit;
    clearTimeout(timer);
    if (active)
      timer = setTimeout(() => {
        percent = Math.min(limit, percent + 2);
        update();
      }, 550);
    number(value, percent + '%');
    amount.textContent = limit + '%';
    segments.forEach((s, i) => s.style.setProperty('--filled', clamp((percent - i * 4) / 4, 0, 1)));
    body.style.setProperty('--target', limit + '%');
    status.textContent =
      percent === 100
        ? 'Fully charged'
        : !connected
          ? 'Unplugged'
          : active
            ? 'Charging · Sample speed'
            : 'Charge limit reached';
    plug.say(connected ? 'Unplug' : 'Plug in');
    if (notify) emit({ percent, limit, connected });
  }
  onClose(() => clearTimeout(timer));
  update(false);
  return { destroy: dispose };
}
