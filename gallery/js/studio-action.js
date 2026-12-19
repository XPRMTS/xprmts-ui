import { h } from '../pieces/core.js';
import * as kit from '../pieces/library.js';

// Use the real button even in tight toolbars. Only the label changes during a gesture.
export function actionKey(
  label,
  content,
  invoke,
  { className = 'xpui-tool-action', icon, done, slice = 'end' } = {},
) {
  const html = kit.button.buttonMarkup({ label: '', className, icon, done, slice });
  const button = h('div', { html: String(html) }).firstElementChild;
  const face = button.querySelector('.xpui-button__label');
  function say(next) {
    if (typeof next === 'string' && face.textContent === next) return;
    face.replaceChildren(...(Array.isArray(next) ? next : [next]));
  }
  if (label) button.setAttribute('aria-label', label);
  if (done) button.setAttribute('aria-live', 'polite');
  say(content);
  button.onclick = invoke;
  const motion = kit.button.mount(button);
  return Object.assign(button, { say, motion, destroy: motion.destroy });
}

// Use the same spring, edge light and letter matching as Save changes.
// Reserve the longest label so the button needn't resize between states.
export function action(onClose, labels, invoke, { symbol, slice = 'end' } = {}) {
  const label = kit.changing.changingLine(labels, false);
  const root = h('span', {
    class: 'st-action xpui-changing-label',
    html: String(kit.button.buttonMarkup({ label: '', slice })),
  });
  const button = root.firstElementChild;
  const content = button.querySelector('.xpui-button__label');
  content.innerHTML = String(label);
  if (symbol) button.querySelector('.xpui-button__body').append(symbol);
  const api = kit.changing.mount(root);
  function say(text, name = text) {
    button.setAttribute('aria-label', name);
    api.set(text);
  }
  say(labels[0]);
  button.addEventListener('click', invoke);
  onClose(() => api.destroy());
  return Object.assign(root, { button, say });
}
