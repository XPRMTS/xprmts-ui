import { action as primary } from '../studio-action.js';
import { h, run, still } from '../../pieces/core.js';

import { studio, select, row, code, panel, state } from '../studio.js';

export const id = 'streaming-text',
  name = 'Streaming text',
  about = 'Read a reply';
export const use =
  'Play a sample reply word by word. Finish shows the rest at once. Reduced motion skips the playback. Send agenttext with delta and done to render your own stream.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'mode', 'Reply', 'paper', ['Paper', 'Light', 'Care'], 'Choose the starting reply.'),
];
export const variants = [
  ['Paper', { mode: 'paper' }],
  ['Light', { mode: 'light' }],
  ['Care', { mode: 'care' }],
];
export const connect = `const demo = document.querySelector('#streaming-text');
mount(demo, [], demo.dataset);
demo.addEventListener('streamingtextchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'streamingtextchange');
  const messages = [
    'I would choose a cotton sheet for this print. Its texture softens the reflections without losing the shadows.',
    'Try a wall beside a north window. The light will stay soft through most of the day.',
    'Lift the sheet by two opposite corners. Keep your fingers on the unprinted border.',
  ];
  const index = Math.max(0, ['paper', 'light', 'care'].indexOf(options.mode)),
    words = messages[index].split(' ');
  const output = h(
    'div',
    { class: 'reply-text', 'aria-hidden': true },
    words.map((w) => h('span', {}, w + ' ')),
  );
  const note = state(''),
    spoken = h('span', { class: 'ec-sr', role: 'status' });
  let visible = [8, 7, 7][index],
    playing = false,
    version = 0;
  const action = primary(onClose, ['Play', 'Finish', 'Replay'], start);
  function paint() {
    Array.from(output.children).forEach((word, i) => {
      word.classList.toggle('in', i < visible);
      word.classList.toggle('waiting', !playing && i >= visible);
    });
    const done = visible === words.length;
    action.say(done ? 'Replay' : playing ? 'Finish' : 'Play');
    note.textContent = done ? 'Complete' : playing ? 'Writing…' : 'Sample reply';
    spoken.textContent = done ? messages[index] : '';
  }
  function start() {
    const token = ++version;
    const finish = () => {
      visible = words.length;
      playing = false;
      paint();
      emit({ complete: true, text: messages[index] });
    };
    if (playing || still.matches) {
      finish();
      return;
    }
    playing = true;
    visible = 1;
    paint();
    let t = 0;
    run((dt) => {
      if (token !== version) return false;
      t += dt;
      if (still.matches || t * 7 >= words.length - 1) {
        finish();
        return false;
      }
      const n = 1 + Math.floor(t * 7);
      if (n !== visible) {
        visible = n;
        paint();
      }
      return true;
    });
  }
  const title = code(['Paper choice', 'Room light', 'Print care'][index]);
  host.replaceChildren(panel(title, output), row(note, action));
  paint();
  let incoming;
  function append({ detail }) {
    if (!incoming || detail.start) {
      version++;
      playing = false;
      action.hidden = true;
      title.textContent = detail.title || 'Assistant';
      spoken.textContent = '';
      incoming = document.createTextNode('');
      output.replaceChildren(incoming);
    }
    incoming.appendData(detail.delta ?? '');
    note.textContent = detail.error ? 'Interrupted' : detail.done ? 'Complete' : 'Writing…';
    if (detail.done || detail.error) {
      const text = incoming.data;
      incoming = null;
      spoken.textContent = text;
      emit({ complete: !detail.error, text });
    }
  }
  host.addEventListener('agenttext', append);
  onClose(() => {
    version++;
    host.removeEventListener('agenttext', append);
  });
  return { destroy: dispose };
}
