import { h } from '../../pieces/core.js';
import { key, choices } from '../specimen.js';
import { studio, select, motion } from '../studio.js';

export const id = 'traveling-spark',
  name = 'Traveling spark',
  about = 'Trace a frame';
export const use =
  'Supply progress from 0 to 100 to place the spark along the border. Omit it for continuous motion. Pick one track or two to see how the light wraps the corners.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'count', 'Tracks', 'one', ['One', 'Two'], 'Choose the number of lights.'),
  t.B('dim', 'Light off', false, 'Start with an unlit frame.'),
];
export const variants = [
  ['Single', { count: 'one' }],
  ['Twin', { count: 'two' }],
  ['Unlit', { dim: true }],
];
export const connect = `const demo = document.querySelector('#traveling-spark');
mount(demo, [], demo.dataset);
demo.addEventListener('sparkchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'sparkchange');
  let enabled = String(options.dim) !== 'true',
    tracks = options.count === 'two' ? 2 : 1,
    phase = 14;
  const fixed = Number.isFinite(options.progress);
  if (fixed) phase = Math.min(100, Math.max(0, options.progress));
  const lines = Array.from(
    { length: 10 },
    (_, i) =>
      '<rect x="3" y="3" pathLength="100" fill="none" opacity="' +
      (i + 1) / 10 +
      '" stroke-width="3" stroke-dasharray="2.1 97.9"/>',
  ).join('');
  const rim = h('div', { 'aria-hidden': true, html: '<svg width="100%" height="100%">' + lines + '</svg>' });
  const frame = h(
    'div',
    { class: 'spark' },
    rim,
    h('span', {}, fixed ? phase + '% complete' : 'XPRMTS / 01'),
    h('strong', {}, 'After dark'),
  );
  const button = key('Light off', 'Light off', () => {
    enabled = !enabled;
    update(true);
  });
  const group = choices('Tracks', ['One', 'Two'], (i) => {
    tracks = i + 1;
    update(true);
  });
  host.replaceChildren(frame, h('div', { class: 'xpui-tool-row' }, group.row, button));
  const play = motion(rim, onClose, (dt) => {
    phase = (phase + dt * 23) % 100;
    rim.style.setProperty('--phase', -phase);
  });
  function update(send = false) {
    group.show(tracks - 1);
    button.textContent = enabled ? 'Light off' : 'Light on';
    button.setAttribute('aria-label', button.textContent);
    frame.classList.toggle('lit', enabled);
    Array.from(rim.querySelectorAll('rect')).forEach((rect, i) => {
      rect.setAttribute('stroke-dasharray', [1.9, 100 / tracks - 1.9].join(' '));
      rect.style.setProperty('--offset', i * 1.75);
    });
    rim.style.setProperty('--phase', -phase);
    play(enabled && !fixed);
    if (send) emit({ enabled, tracks, progress: fixed ? phase : null });
  }
  update();
  return { destroy: dispose };
}
