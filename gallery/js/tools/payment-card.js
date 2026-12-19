import { h } from '../../pieces/core.js';
import * as kit from '../../pieces/library.js';
import { studio, select, row } from '../studio.js';

export const id = 'payment-card',
  name = 'Payment card',
  about = 'Reveal card';
export const use =
  'Show the sample number and expiry. Hide them with Escape or switch tabs. Never use real card details.';
export const keys = [
  ['Space or Enter', 'Show or hide details.'],
  ['Escape', 'Hide details.'],
];
const modes = ['Studio', 'Travel', 'Personal'];
export const settings = (t) => [select(t, 'mode', 'Card', 'studio', modes, 'Choose the starting card.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#payment-card');
demo.addEventListener('paymentcardchange', e => {
  console.log(e.detail);
});`;

// Keep the last four fixed. The password component handles the dot-to-digit
// drawing and reverses an unfinished reveal on the same animation clock.
const password = kit.password;
let serial = 0;
function masked(text, onClose) {
  const root = h('span', {
    class: 'card-mask',
    'aria-hidden': true,
    html: String(
      password.passwordInside({
        id: 'sample-number-' + ++serial,
        kind: 'current',
        name: '',
        help: '',
      }),
    ),
  });
  const field = root.querySelector('input');
  field.readOnly = true;
  field.required = false;
  field.autocomplete = 'off';
  field.tabIndex = -1;
  field.value = text;
  root.querySelector('button').hidden = true;
  const api = password.mount(root);
  onClose(() => api.destroy());
  return { root, set: api.setShown };
}

function engraving(turn) {
  const lines = Array.from(
    { length: 36 },
    (_, i) =>
      '<ellipse cx="278" cy="86" rx="129" ry="48" transform="rotate(' + ((i - 18) * 3 + turn) + ' 278 86)"/>',
  );
  return h('div', {
    class: 'card-engraving',
    'aria-hidden': true,
    html:
      '<svg viewBox="0 0 340 216" preserveAspectRatio="xMidYMid slice" fill="none" stroke="currentColor" stroke-width=".85">' +
      lines.join('') +
      '</svg>',
  });
}

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'paymentcardchange');
  const index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const suffix = ['4820', '1354', '9601'][index];
  const groups = [
    ['0000', '0000', '0000'],
    ['0000', '2468', '1357'],
    ['0000', '7732', '0405'],
  ][index];
  const expiry = ['08/30', '02/31', '11/32'][index];
  const fields = [...groups, expiry].map((text) => masked(text, onClose));
  const spoken = h('span', { class: 'ec-sr', role: 'status' });
  const toggle = h('div', {
    html: String(kit.button.buttonMarkup({ label: '', kind: 'bare', className: 'card-toggle' })),
  }).firstElementChild;
  const word = h('span');
  toggle
    .querySelector('.xpui-button__label')
    .append(
      h('span', {
        'aria-hidden': true,
        html: '<svg viewBox="0 0 24 24"><path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/><path class="card-slash" pathLength="1" d="M4 4l16 16"/></svg>',
      }),
      word,
    );
  const button = kit.button.mount(toggle);
  onClose(() => button.destroy());
  const card = h(
    'div',
    { class: 'bank' },
    engraving(index * 40),
    row(h('strong', {}, modes[index]), h('small', {}, 'DEMO')),
    row(
      h('span', {
        class: 'chip',
        'aria-hidden': true,
        html: '<svg viewBox="0 0 42 32" fill="none" stroke="currentColor"><path d="M15 0v8l-4 3v10l4 3v8M27 0v8l4 3v10l-4 3v8M0 10h11m20 0h11M0 22h11m20 0h11M15 8h12M15 24h12"/></svg>',
      }),
      toggle,
    ),
    h(
      'div',
      { class: 'card-digits', 'aria-hidden': true },
      fields.slice(0, 3).map((f) => f.root),
      h('span', {}, suffix),
    ),
    row(h('span', {}, 'A. Cruz'), h('span', { class: 'card-expiry' }, fields[3].root)),
    spoken,
  );
  let shown = false;
  function paint() {
    card.toggleAttribute('data-revealed', shown);
    word.textContent = shown ? 'Hide' : 'Show';
    toggle.setAttribute('aria-label', word.textContent + ' details');
    spoken.textContent = shown
      ? [...groups, suffix].join(' ') + ', expires ' + expiry
      : 'Card ending in ' + suffix;
  }
  function display(next, instant = false) {
    if (next === shown && !instant) return;
    fields.forEach((f) => f.set(next, instant ? 'at once' : undefined));
    if (shown === next) return;
    shown = next;
    paint();
    emit({ visible: shown });
  }
  toggle.onclick = () => display(!shown);
  toggle.onkeydown = (e) => {
    if (e.key === 'Escape' && shown) {
      e.stopPropagation();
      display(false, true);
    }
  };
  const hide = () => display(false, true);
  const visibility = () => {
    if (document.hidden) hide();
  };
  document.addEventListener('visibilitychange', visibility);
  window.addEventListener('pagehide', hide);
  onClose(() => {
    document.removeEventListener('visibilitychange', visibility);
    window.removeEventListener('pagehide', hide);
  });
  host.replaceChildren(card);
  paint();
  return { destroy: dispose };
}
