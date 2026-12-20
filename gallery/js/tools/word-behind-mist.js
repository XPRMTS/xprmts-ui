import { accepts, word_behind_mist as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { action as primary } from '../studio-action.js';
import { h } from '../../pieces/core.js';
import { studio, select, plate, noise } from '../studio.js';

export const id = 'word-behind-mist',
  name = 'Word behind mist',
  about = 'Wipe it';
export const use = 'Drag a finger across the mist or tap Clear glass. Fog up covers the word again.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'word', 'Message', 'drift', ['Drift', 'Hush', 'Slow'], 'Pick a word to reveal.'),
  t.B('clear', 'Clear glass', false, 'Begin with the message visible.'),
];
export const variants = [
  ['Steamed', { word: 'hush' }],
  ['First pass', { word: 'slow', pass: true }],
  ['Clear', { clear: true }],
];
export const connect = `const demo = document.querySelector('#word-behind-mist');
mount(demo, [], demo.dataset);
demo.addEventListener('mistchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(host, 'Check the input. Enter a word with up to seven English letters.');

  const { emit, dispose, onClose } = studio(host, id, 'mistchange');
  const word = (input?.word ?? options.word ?? 'drift').toUpperCase();
  let clear = String(options.clear) === 'true',
    last = null;
  const { el, ctx, point } = plate('Misted glass');
  const title = h('strong', {}, word);
  const action = primary(onClose, ['Clear glass', 'Fog up'], () => {
    clear = !clear;
    show();
    emit({ clear, word });
  });
  const hint = h('span', { class: 'st-sub', role: 'status' });
  function wipe(x, y) {
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineCap = 'round';
    ctx.lineWidth = 76;
    ctx.beginPath();
    ctx.moveTo(...(last ?? [x, y]));
    ctx.lineTo(x + 0.01, y);
    ctx.stroke();
    last = [x, y];
    ctx.restore();
  }
  function show() {
    ctx.clearRect(0, 0, 380, 228);
    last = null;
    if (!clear) {
      const random = noise(22);
      const fog = ctx.createLinearGradient(0, 0, 280, 228);
      ['#878ca1', '#dce4e9', '#a0afc1'].forEach((s, i) => fog.addColorStop(i * 0.5, s));
      ctx.fillStyle = fog;
      ctx.fillRect(0, 0, 380, 228);
      for (let i = 0; i < 1600; i++) {
        const x = random() * 380,
          y = random() * 228,
          r = 0.4 + random() ** 10 * 3.6;
        ctx.fillStyle = '#33425927';
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * 1.4, 0, 0, 7);
        ctx.fill();
        ctx.fillStyle = '#ffffff85';
        ctx.fillRect(x - r * 0.5, y + r * 0.4, r, r * 0.5);
      }
      wipe(42, 148);
      wipe(118, 80);
      if (options.pass) wipe(265, 136);
      last = null;
    }
    action.say(clear ? 'Fog up' : 'Clear glass');
    title.setAttribute('aria-hidden', !clear);
    hint.textContent = clear ? word : 'Wipe to read';
  }
  el.onpointerdown = (e) => {
    el.setPointerCapture(e.pointerId);
    last = null;
    wipe(...point(e));
  };
  el.onpointermove = (e) => {
    if (el.hasPointerCapture(e.pointerId)) wipe(...point(e));
  };
  el.onlostpointercapture = () => (last = null);
  host.replaceChildren(
    h('div', { class: 'window' }, title, el),
    h('div', { class: 'xpui-tool-row' }, hint, action),
  );
  show();
  return { destroy: dispose };
}
