import { action as primary } from '../studio-action.js';
import { h } from '../../pieces/core.js';
import { key, mark, press, choices } from '../specimen.js';
import { studio, select, icons, row, code, head, state } from '../studio.js';

export const id = 'cookie-notice',
  name = 'Cookie notice',
  about = 'Choose cookies';
export const use =
  'Choose optional cookies and review what would be saved. This example stores nothing in the browser.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(
    t,
    'mode',
    'Choice',
    'essential',
    ['Essential', 'Preferences', 'All'],
    'Choose the starting choice.',
  ),
];
export const variants = [
  ['Essential', { mode: 'essential' }],
  ['Preferences', { mode: 'preferences' }],
  ['All', { mode: 'all' }],
];
export const connect = `const demo = document.querySelector('#cookie-notice');
mount(demo, [], demo.dataset);
demo.addEventListener('cookienoticechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'cookienoticechange');
  const stored = options.preferences;
  if (stored !== undefined && !['analytics', 'preferences'].every(key => typeof stored?.[key] === 'boolean'))
    throw TypeError('Provide boolean analytics and preferences choices.');
  const flags = stored ? [stored.analytics, stored.preferences] : [
    Math.max(0, ['essential', 'preferences', 'all'].indexOf(options.mode)) === 2,
    Math.max(0, ['essential', 'preferences', 'all'].indexOf(options.mode)) > 0,
  ];
  const status = state('Only required cookies are always on.');
  const buttons = ['Analytics', 'Preferences'].map((label, i) =>
    key(
      label,
      [label, mark(icons.check)],
      () => {
        flags[i] = !flags[i];
        draw();
      },
      'st-on',
    ),
  );
  let saved = Boolean(stored);
  const save = primary(onClose, ['Save choices', 'Edit choices'], () => {
    saved = !saved;
    draw();
    if (saved) emit({ analytics: flags[0], preferences: flags[1] });
  });
  const group = h('div', { class: 'st-grid' }, buttons);
  function draw() {
    buttons.forEach((b, i) => press(b, flags[i]));
    group.hidden = saved;
    const n = flags.filter(Boolean).length;
    status.textContent = saved
      ? n
        ? n + ' optional categories on'
        : 'Required cookies only'
      : 'Required cookies stay on. Choose any extras.';
    save.say(saved ? 'Edit choices' : 'Save choices');
  }
  host.replaceChildren(row(head('Cookie settings'), code('Demo')), status, group, save);
  draw();
  return { destroy: dispose };
}
