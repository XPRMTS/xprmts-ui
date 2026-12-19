import { parcel } from '../parcel.js';
import { h } from '../../pieces/core.js';
import { key, mark } from '../specimen.js';

export const id = 'delivery-tracker',
  name = 'Delivery tracker',
  about = 'Track a print';
export const use =
  'Select an earlier stop to read its scan. The ring marks the latest update. Open the mailer to check which print is inside. The dates and scans are examples.';
export const keys = [
  ['Left or Right', 'Read the previous or next scan'],
  ['Home or End', 'Go to the first or latest update'],
  ['Enter or Space', 'Open the print or choose a stop'],
];
export const settings = (t) => [
  t.E(
    'status',
    'Delivery',
    'moving',
    [
      ['packed', 'Packed'],
      ['moving', 'On the way'],
      ['late', 'Delayed'],
      ['done', 'Delivered'],
    ],
    'Set the last update from the carrier.',
  ),
  t.B('details', 'Show history', false, 'Start with all the scans visible.'),
];
export const variants = [
  ['Ready for pickup', { status: 'packed', art: 0 }],
  ['Delay at the depot', { status: 'late', details: true, art: 2 }],
  ['Delivered and opened', { status: 'done', opened: true, art: 3 }],
];
export const connect = `const tracker = document.querySelector('#delivery-tracker');
mount(tracker, pictures, tracker.dataset);
tracker.addEventListener('scanview', e => {
  const {index, latest} = e.detail;
  showScan(index, latest);
});`;
let serial = 0;
export function mount(host, pictures, options = {}) {
  const status = options.status ?? 'moving';
  const { latest, scans, route, due } = parcel(status);
  const art = pictures[options.art ?? 1] ?? pictures[0];
  let index = latest,
    expanded = String(options.details) === 'true',
    opened = !!options.opened;
  host.classList.add('xpui-post');
  const mail = key(
    'Open mailer',
    [
      h('i', { class: 'xpui-post-back' }),
      h('img', { src: art.src, alt: art.alt }),
      h('i', { class: 'xpui-post-front' }, h('b', {}, 'XPRMTS')),
      ' ',
      h('span', { class: 'xpui-post-open' }, h('span'), mark('M6 18 18 6M7 6h11v11')),
    ],
    () => {
      opened = !opened;
      unpack();
    },
    'xpui-post-mail',
  );
  function unpack() {
    mail.setAttribute('aria-expanded', String(opened));
    mail.setAttribute('aria-label', opened ? 'XPRMTS Close mailer' : 'XPRMTS Open mailer');
    mail.lastChild.firstChild.textContent = opened ? 'Close' : 'Open';
  }
  unpack();
  const title = h('strong', {}, art.name);
  const head = h(
    'div',
    { class: 'xpui-post-head' },
    mail,
    h(
      'div',
      { class: 'xpui-post-name' },
      h('span', { class: 'sample-label' }, 'PRINT / 014'),
      title,
      h('span', {}, due),
    ),
  );
  const detail = h('div', { class: 'xpui-post-detail', role: 'status' });
  const line = h('div', { class: 'xpui-post-line', 'aria-hidden': true }, h('i'));
  line.style.setProperty('--distance', (latest / 3) * 100 + '%');
  const nodes = route.map((label, i) => {
    const icon = i < latest ? mark('M5 12l5 5 9-10') : null;
    const node = key(label, [h('i', {}, icon), h('span', {}, label)], () => select(i), 'xpui-post-stop');
    node.disabled = i > latest;
    if (i === latest) node.setAttribute('aria-current', 'step');
    node.onkeydown = (e) => {
      const next = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: latest }[e.key];
      if (next == null) return;
      e.preventDefault();
      select(Math.max(0, Math.min(latest, next)));
      nodes[index].focus({ preventScroll: true });
    };
    return node;
  });
  const path = h(
    'div',
    { class: 'xpui-post-path', role: 'group', 'aria-label': 'Delivery progress' },
    line,
    nodes,
  );
  const history = h(
    'div',
    { class: 'xpui-post-history', id: 'scan-list-' + ++serial },
    h(
      'div',
      {},
      [...scans]
        .reverse()
        .map(([, , where, when, time, what]) =>
          h(
            'div',
            { class: 'xpui-tool-row' },
            h('div', {}, h('strong', {}, what), h('span', {}, where)),
            h('div', {}, h('strong', {}, when), h('span', {}, time)),
          ),
        ),
    ),
  );
  const toggle = key(
    'Show history',
    [h('span'), mark('M6 9l6 6 6-6')],
    () => {
      expanded = !expanded;
      reveal();
    },
    'xpui-post-toggle',
  );
  toggle.setAttribute('aria-controls', history.id);
  function reveal() {
    toggle.setAttribute('aria-expanded', String(expanded));
    toggle.firstChild.textContent = expanded ? 'Hide history' : 'Show history';
    toggle.setAttribute('aria-label', toggle.firstChild.textContent);
    history.inert = !expanded;
  }
  function select(n, emit = true) {
    index = n;
    const [, what, where, when, time] = scans[n];
    host.toggleAttribute('data-delay', status === 'late' && index === latest);
    nodes.forEach((node, i) => {
      if (!node.disabled) node.setAttribute('aria-pressed', String(i === n));
    });
    detail.replaceChildren(
      h('div', {}, h('strong', {}, what), h('span', {}, where)),
      h('div', {}, h('strong', {}, when), h('span', {}, time)),
    );
    detail.toggleAttribute('data-changed', emit);
    if (emit) host.dispatchEvent(new CustomEvent('scanview', { bubbles: true, detail: { index, latest } }));
  }
  host.replaceChildren(head, path, detail, h('div', {}, toggle, history));
  select(index, false);
  reveal();
}
