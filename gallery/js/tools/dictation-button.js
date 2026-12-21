import { key } from '../specimen.js';
import { studio, select, hint, state } from '../studio.js';
import { captionField } from '../preview-field.js';
import { action as primary } from '../studio-action.js';
import { grid, heading } from '../workshop.js';

export const id = 'dictation-button',
  name = 'Dictation button',
  about = 'Speak a note';
export const use =
  'Use the sample or allow your browser’s speech service to transcribe a note. Edit the result in the field.';
export const keys = [['Tab', 'Move to Transcript.'], ['Typing', 'Edit the transcript directly.'], ['Space or Enter', 'Try the sample or start dictation.']];
const modes = ['English', 'French', 'Spanish'];
export const settings = (t) => [
  select(t, 'mode', 'Language', 'english', modes, 'Choose the starting language.'),
];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#dictation-button');
mount(demo, [], demo.dataset);
demo.addEventListener('dictationbuttonchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'dictationbuttonchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const field = captionField('Transcript'),
    note = state('Browser speech recognition'),
    sample = key('Try sample', 'Try sample', () =>
      set(['A blue proof', 'Une épreuve bleue', 'Una prueba azul'][index]),
    );
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  let session;
  function set(text) {
    field.input.value = text;
    field.input.dispatchEvent(new Event('input'));
    note.textContent = 'Transcript ready';
    emit({ text });
  }
  const record = primary(onClose, ['Dictate', 'Stop'], () => {
    if (session) {
      session.stop();
      return;
    }
    if (!Recognition) {
      note.textContent = 'Speech unavailable. Try the sample.';
      return;
    }
    try {
      const mic = (session = new Recognition());
      mic.lang = ['en-US', 'fr-FR', 'es-ES'][index];
      mic.onresult = (e) => set(e.results[0][0].transcript);
      mic.onerror = () => (note.textContent = 'No transcript. Try the sample.');
      mic.onend = () => {
        session = null;
        record.say('Dictate');
      };
      mic.start();
      note.textContent = 'Listening';
      record.say('Stop');
    } catch {
      session = null;
      note.textContent = 'Speech unavailable';
    }
  });
  onClose(() => {
    session?.abort();
    field.api.destroy();
  });
  host.replaceChildren(
    heading('Dictation', modes[index]),
    field.root,
    grid(sample, record),
    note,
    hint('Dictate uses your browser’s speech service.'),
  );
  return { destroy: dispose };
}
