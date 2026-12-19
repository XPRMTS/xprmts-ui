import { h } from '../pieces/core.js';
import { key, mark, press } from './specimen.js';
import { studio, icons, code, row, hint, reveal } from './studio.js';
import { div, label } from './workshop.js';
import { action } from './studio-action.js';

export const glyphs = {
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
  edit: 'M4 16 17 3l4 4L8 20l-5 1ZM14 6l4 4',
  check: icons.check,
  file: 'M5 3h10l4 4v14H5ZM14 3v6h5M9 13h6M9 17h4',
};

// All three scenes occupy one grid cell. A wrapped note never moves the controls.
export function walkthrough(host, id, event, start, modes, title, paths, scenes, actions) {
  const { emit, dispose, onClose, pop } = studio(host, id, event);
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === start),
  );
  const buttons = modes.map((text, i) => key(text, [mark(paths[i]), text], () => go(i), 'ws-stop'));
  const route = h('div', { class: 'ws-route', role: 'group', 'aria-label': title }, buttons);
  const panels = scenes.map(([visual, note]) => div('ws-stage', visual, hint(note)));
  const stage = h('div', { class: 'ws-scenes', role: 'status', 'aria-atomic': true }, panels);
  const back = key('Back', mark('M20 12H4m7-7-7 7 7 7'), () => go(index - 1), 'sample-arrow');
  const next = action(onClose, actions, () => go((index + 1) % modes.length));
  const count = code('');
  function go(i, initial = false) {
    if (!initial && (index === i || !buttons[i])) return;
    index = i;
    route.style.setProperty('--progress', i / (buttons.length - 1));
    buttons.forEach((b, j) => {
      press(b, i === j);
      b.toggleAttribute('data-past', j < i);
      panels[j].setAttribute('aria-hidden', String(i !== j));
    });
    count.textContent = '0' + (i + 1) + ' / 0' + modes.length;
    next.say(actions[i]);
    if (!i && host.getRootNode().activeElement === back) buttons[i].focus({ preventScroll: true });
    back.disabled = !i;
    if (initial) return;
    reveal(panels[i]);
    pop(buttons[i].firstChild, 0.94);
    emit({ step: i, label: modes[i] });
  }
  host.replaceChildren(row(label(title), count), route, stage, div('ws-advance', back, next));
  go(index, true);
  return { destroy: dispose };
}
