import { accepts, round_menu as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { h } from '../../pieces/core.js';
import { key, mark, press } from '../specimen.js';
import { studio, select, icons, row, code, state } from '../studio.js';

export const id = 'round-menu',
  name = 'Round menu',
  about = 'Pick a finish';
export const use =
  'Drag from the center to a paper finish, or open the ring and tap a finish. Escape closes the ring without a change.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'mode', 'Paper', 'matte', ['Matte', 'Silk', 'Gloss', 'Pearl'], 'Choose the starting paper.'),
];
export const variants = [
  ['Matte', { mode: 'matte' }],
  ['Silk', { mode: 'silk' }],
  ['Gloss', { mode: 'gloss' }],
  ['Pearl', { mode: 'pearl' }],
];
export const connect = `const demo = document.querySelector('#round-menu');
mount(demo, [], demo.dataset);
demo.addEventListener('roundmenuchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(host, 'Check the input. Give four unique paper finishes.');

  const { emit, dispose } = studio(host, id, 'roundmenuchange');
  let index = Math.max(0, ['matte', 'silk', 'gloss', 'pearl'].indexOf(options.mode)),
    open = true;
  const names = input?.finishes ?? ['Matte', 'Silk', 'Gloss', 'Pearl'];
  const title = state(names[index] + ' paper');
  let drag = null,
    moved = false;
  const main = key(
    'Paper finishes',
    mark(icons.plus),
    (e) => {
      if (!moved || !e.detail) toggle(!open);
      moved = false;
    },
    'center',
  );
  function choose(i) {
    index = i;
    title.textContent = names[i] + ' paper';
    toggle(false);
    emit({ finish: names[i] });
  }
  const keys = names.map((s, i) => key(s, s, () => choose(i), 'st-on'));
  const dial = h(
    'div',
    {
      class: 'dial',
      onkeydown: (e) => {
        if (e.key === 'Escape' && open) {
          e.stopPropagation();
          cancel();
          toggle(false);
        }
      },
    },
    main,
    ...keys,
  );
  main.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    moved = false;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, wasOpen: open };
    main.setPointerCapture(e.pointerId);
  };
  function target(e) {
    const r = dial.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5,
      y = (e.clientY - r.top) / r.height - 0.5;
    if (Math.max(Math.abs(x), Math.abs(y)) > 0.51 || Math.hypot(x, y) < 0.21) return -1;
    return (Math.round((Math.atan2(x, -y) * 2) / Math.PI) + 4) % 4;
  }
  function cancel() {
    if (!drag) return;
    const before = drag.wasOpen;
    drag = null;
    keys.forEach((b) => b.removeAttribute('data-aim'));
    title.textContent = names[index] + ' paper';
    toggle(before, false);
  }
  main.onpointermove = (e) => {
    if (drag?.id !== e.pointerId) return;
    if (!moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
    moved = true;
    if (!open) toggle(true, false);
    const next = target(e);
    keys.forEach((b, i) => b.toggleAttribute('data-aim', i === next));
    title.textContent = next < 0 ? names[index] + ' paper' : 'Release for ' + names[next];
  };
  main.onpointerup = (e) => {
    if (drag?.id !== e.pointerId) return;
    const next = target(e);
    cancel();
    if (moved && next >= 0) choose(next);
  };
  main.onpointercancel = main.onlostpointercapture = cancel;
  function toggle(value, focus = true) {
    open = value;
    main.setAttribute('aria-expanded', open);
    dial.dataset.xpuiFinish = index;
    dial.classList.toggle('open', open);
    keys.forEach((b, i) => {
      b.inert = !open;
      press(b, i === index);
      b.style.setProperty('--angle', i * 90 + 'deg');
    });
    if (focus) main.focus({ preventScroll: true });
  }
  host.replaceChildren(dial, row(title, code('A3')));
  toggle(true, false);
  return { destroy: dispose };
}
