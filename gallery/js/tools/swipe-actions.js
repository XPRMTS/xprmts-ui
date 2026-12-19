import { mark, key } from '../specimen.js';
import { studio, select, photo, stack, state } from '../studio.js';
import { div, line, heading } from '../workshop.js';

export const id = 'swipe-actions',
  name = 'Swipe actions',
  about = 'Reveal actions';
export const use = 'Swipe the sample message left or tap to show Pin and Read.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Proof', 'Delivery', 'Receipt'];
export const settings = (t) => [select(t, 'mode', 'Message', 'proof', modes, 'Choose the starting message.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#swipe-actions');
mount(demo, pictures, demo.dataset);
demo.addEventListener('swipeactionschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'swipeactionschange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const log = state('Swipe left or tap'),
    tray = div('tray'),
    front = key(
      null,
      [
        photo(pictures[index], '', ''),
        stack(modes[index], ['Mina', 'Jae', 'Lou'][index]),
        mark('M14 6L8 12L14 18'),
      ],
      () => {
        if (!moved) show(!open);
        moved = false;
      },
      'front st-wide',
    );
  let open = false,
    moved = false,
    x = 0;
  function show(v) {
    open = v;
    tray.classList.toggle('show', v);
    actions.inert = !v;
    front.setAttribute('aria-expanded', v);
  }
  front.setAttribute('aria-description', 'Show or hide message actions');
  const actions = line(
    ...['Pin', 'Read'].map((text) =>
      key(text, text, () => {
        log.textContent = text === 'Pin' ? 'Pinned' : 'Marked read';
        show(false);
        front.focus();
        emit({ action: text, message: modes[index] });
      }),
    ),
  );
  front.onpointerdown = (e) => {
    x = e.clientX;
    front.setPointerCapture(e.pointerId);
    moved = false;
  };
  front.onpointerup = (e) => {
    if (Math.abs(e.clientX - x) > 26) {
      moved = true;
      show(e.clientX < x);
    }
  };
  front.onkeydown = () => {
    moved = false;
  };
  tray.append(actions, front);
  host.replaceChildren(heading('Inbox', '01'), tray, log);
  show(false);
  return { destroy: dispose };
}
