import { h } from '../../pieces/core.js';
import { key } from '../specimen.js';
import { studio, select, row, state } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { grid, heading, meter, bars } from '../workshop.js';

export const id = 'voice-note',
  name = 'Voice note',
  about = 'Record a note';
export const use =
  'Record and review a short clip or try the sample. Add to chat sends a local event. No recording leaves the device.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['15 s', '30 s', '60 s'];
export const settings = (t) => [select(t, 'mode', 'Length', '15 s', modes, 'Choose the starting length.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#voice-note');
mount(demo, [], demo.dataset);
demo.addEventListener('voicenotechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'voicenotechange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const seconds = parseInt(modes[index]),
    note = state('Nothing recorded'),
    audio = h('audio', { controls: true, hidden: true }),
    track = meter(0);
  let recorder,
    stream,
    timer,
    dead = false,
    blob;
  function release() {
    clearInterval(timer);
    stream?.getTracks().forEach((t) => t.stop());
    if (audio.src) URL.revokeObjectURL(audio.src);
  }
  const submit = key('Add to chat', 'Add to chat', () => {
    note.textContent = 'Attached locally';
    emit({ blob });
    submit.disabled = true;
  });
  submit.disabled = true;
  const record = primary(onClose, ['Record', 'Stop', 'Retry'], async () => {
    if (recorder?.state === 'recording') {
      recorder.stop();
      return;
    }
    record.button.disabled = true;
    try {
      if (!window.MediaRecorder) throw Error();
      const active = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (dead) {
        active.getTracks().forEach((t) => t.stop());
        return;
      }
      release();
      stream = active;
      audio.hidden = true;
      submit.disabled = true;
      const chunks = [],
        rec = (recorder = new MediaRecorder(stream));
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = () => {
        release();
        if (dead) return;
        blob = new Blob(chunks, { type: rec.mimeType });
        audio.src = URL.createObjectURL(blob);
        audio.hidden = false;
        submit.disabled = false;
        note.textContent = 'Ready to review';
        record.say('Record');
      };
      rec.start();
      let t = Date.now();
      note.textContent = 'Recording';
      record.say('Stop');
      timer = setInterval(() => {
        const p = (Date.now() - t) / (10 * seconds);
        track.set(p);
        if (p >= 100 && rec.state === 'recording') rec.stop();
      }, 150);
    } catch {
      release();
      note.textContent = 'Microphone unavailable';
      record.say('Retry');
    } finally {
      record.button.disabled = false;
    }
  });
  const sample = key('Try sample', 'Try sample', () => {
    if (stream?.active) return;
    note.textContent = 'Sample · Meet at noon';
    track.set(38);
    blob = null;
    submit.disabled = false;
    emit({ sample: true });
  });
  onClose(() => {
    dead = true;
    release();
  });
  host.replaceChildren(
    heading('Voice note', modes[index]),
    bars([2, 5, 2, 8, 14, 7, 5, 11, 8, 6, 3, 9, 4, 6, 2, 3, 5, 2, 4, 1]),
    track,
    audio,
    row(note, sample),
    grid(submit, record),
  );
  return { destroy: dispose };
}
