import { gesture } from '../gesture.js';
import { h, Spring, run, still } from '../../pieces/core.js';
import { mark } from '../specimen.js';
import { threshold, pulled, strip } from '../ticket-tear.js';

export const id = 'tear-off-ticket',
  name = 'Tear-off ticket',
  about = 'Tear to enter';
export const use =
  'Pull the stub to the right. Release when the arrow becomes a check. A shorter pull springs back. You can also tap to tear. This is a sample ticket.';
export const keys = [
  ['Space or Enter', 'Tear the ticket or reset the example'],
  ['Escape', 'Cancel a pull'],
];
export const settings = (t) => [
  t.E(
    'show',
    'Screening',
    '3',
    [
      ['3', 'Rapture'],
      ['0', 'Ignition'],
      ['2', 'Apocalypse'],
    ],
    'Choose the film on the ticket.',
  ),
  t.B('used', 'Already admitted', false, 'See the ticket after a guest gets in.'),
];
export const variants = [
  ['Admit one', { show: '0' }],
  ['Half torn', { show: '2', pull: 0.48 }],
  ['Checked in', { show: '3', used: true }],
];
export const connect = `const ticket = document.querySelector('#tear-off-ticket');
mount(ticket, pictures, ticket.dataset);
ticket.addEventListener('admit', e => {
  showSeat(e.detail.seat);
});`;

export function mount(host, pictures, options = {}) {
  const film = pictures[options.show ?? 3] ?? pictures[0];
  const seat = options.seat ?? 'C3';
  const usedInitially = String(options.used) === 'true';
  let used = usedInitially,
    grab,
    gone = false,
    running = false,
    ignoreClick = false;
  const motion = new Spring(used ? 2 : Number(options.pull ?? 0), 18);
  host.classList.add('xpui-ticket');
  const status = h('span', { class: 'ec-sr', role: 'status' });
  const top = h(
    'div',
    { class: 'xpui-ticket-film' },
    h('img', { src: film.src, alt: film.alt }),
    h('div', { class: 'xpui-ticket-edition' }, 'XPRMTS', h('span', {}, 'SCREEN 01')),
    h('strong', {}, film.title),
  );
  const field = (label, text) => h('span', {}, h('small', {}, label), h('b', {}, text));
  const info = h(
    'div',
    { class: 'xpui-ticket-facts' },
    field('Date', 'Dec 19'),
    field('Time', '8 PM'),
    field('Seat', seat),
    h('i', { 'aria-hidden': true }, h('span', {}, 'Release ', mark('M4 12l5 5 11-11'))),
  );
  const paper = h('div', { class: 'xpui-ticket-stock' }, top, info);
  const stub = h(
    'span',
    { class: 'xpui-ticket-stub' },
    h('i', { class: 'xpui-ticket-grip' }),
    h('strong', {}, 'Tear ticket'),
    h('span', { class: 'xpui-ticket-go' }, mark('M4 12h16m-7-7 7 7-7 7'), mark('M4 12l5 5 11-11')),
  );
  const seam = h('i', { class: 'xpui-ticket-seam', 'aria-hidden': true });
  const reset = h(
    'span',
    { class: 'xpui-ticket-reset' },
    h('b', {}, mark('M4 12l5 5 11-11'), 'Admitted'),
    h('span', {}, mark('M8 4 4 8l4 4M4 8h9a6 6 0 1 1-5 10'), 'Reset'),
  );
  const button = h('button', { type: 'button', class: 'xpui-ticket-action' }, reset, seam, stub);
  host.replaceChildren(paper, button, status);
  function paint() {
    const { seam, tilt, inset, slide, drop } = strip(motion.x);
    button.style.setProperty('--split', seam * 100 + '%');
    stub.style.transform =
      'translate(calc(' + slide * 100 + '% + ' + inset + 'px),' + drop * 100 + '%) rotate(' + tilt + 'deg)';
    host.toggleAttribute('data-ready', !!grab && motion.x >= threshold);
  }
  function glide(to) {
    motion.to = to;
    if (still.matches) {
      motion.set(to);
      paint();
      return;
    }
    if (running) return;
    running = true;
    run((dt) => {
      if (gone || grab) {
        running = false;
        return false;
      }
      const more = motion.step(dt);
      paint();
      if (!more) {
        running = false;
        return false;
      }
    });
  }
  function set(value, emit) {
    used = value;
    button.setAttribute('aria-label', used ? 'Reset ticket' : 'Tear ticket');
    host.toggleAttribute('data-used', used);
    if (!emit) return;
    glide(used ? 2 : 0);
    status.textContent = used ? 'Admitted. Seat ' + seat + '.' : 'Ready to tear.';
    if (used)
      host.dispatchEvent(new CustomEvent('admit', { bubbles: true, detail: { seat, title: film.title } }));
  }
  function release(confirm) {
    const id = grab.id;
    grab = null;
    button.removeAttribute('data-held');
    if (button.hasPointerCapture(id)) button.releasePointerCapture(id);
    if (confirm) set(!used, true);
    else glide(used ? 2 : 0);
    paint();
  }
  button.onpointerenter = (e) => {
    if (!used && !grab && !running && e.pointerType === 'mouse' && !still.matches && motion.x === 0)
      glide(0.13);
  };
  button.onpointerleave = () => {
    if (!used && !grab && motion.to === 0.13) glide(0);
  };
  button.onpointerdown = (e) => {
    if (grab || !e.isPrimary || e.button !== 0) return;
    ignoreClick = false;
    grab = {
      id: e.pointerId,
      intent: gesture(e),
      start: e.clientX,
      width: button.clientWidth,
      initial: Math.min(motion.x, 0.5),
    };
    button.setPointerCapture(e.pointerId);
    button.setAttribute('data-held', '');
  };
  button.onpointermove = (e) => {
    if (grab?.id !== e.pointerId) return;
    const dx = e.clientX - grab.start;
    if (!grab.intent.move(e)) return;
    if (used) return;
    motion.set(pulled(grab.initial, dx, grab.width));
    paint();
  };
  button.onpointerup =
    button.onpointercancel =
    button.onlostpointercapture =
      (e) => {
        if (grab?.id !== e.pointerId) return;
        const tap = grab.intent.tap;
        ignoreClick = true;
        // A browser may suppress click after a swipe. Handle both actions on lift.
        release(e.type === 'pointerup' && (tap || (!used && motion.x >= threshold)));
      };
  button.onkeydown = (e) => {
    if (e.key === 'Escape' && grab) {
      ignoreClick = true;
      release(false);
    }
    if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault();
  };
  button.onclick = (e) => {
    if (grab || (e.detail > 0 && ignoreClick)) return;
    set(!used, true);
  };
  set(used, false);
  paint();
  return {
    destroy() {
      gone = true;
    },
  };
}
