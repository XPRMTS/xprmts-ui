import { studio, select, row, state } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { stat, meter } from '../workshop.js';

export const id = 'send-and-resend-button',
  name = 'Send and resend button',
  about = 'Send again';
export const use = 'Send a sample invitation. The countdown prevents another send until it reaches zero.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['3 s', '5 s', '8 s'];
export const settings = (t) => [select(t, 'mode', 'Wait', '3 s', modes, 'Choose the starting wait.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#send-and-resend-button');
mount(demo, [], demo.dataset);
demo.addEventListener('sendandresendbuttonchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, number, dispose, onClose } = studio(host, id, 'sendandresendbuttonchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const total = parseInt(modes[index]),
    note = state('Sample invite'),
    clock = stat(''),
    track = meter(0);
  let timer,
    qty = 0;
  const action = primary(onClose, ['Send', 'Wait', 'Resend'], () => {
    qty++;
    note.textContent = 'Sent · ' + qty;
    action.say('Wait');
    action.button.disabled = true;
    let n = total;
    number(clock, n);
    track.set(100);
    emit({ sent: qty });
    timer = setInterval(() => {
      n--;
      number(clock, n);
      track.set((n / total) * 100);
      if (!n) {
        clearInterval(timer);
        action.button.disabled = false;
        action.say('Resend');
        note.textContent = 'Ready to resend';
      }
    }, 1000);
  });
  onClose(() => clearInterval(timer));
  host.replaceChildren(row(note, clock), track, action);
  number(clock, total);
  return { destroy: dispose };
}
