import { studio, select, code, panel, state } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { heading } from '../workshop.js';

export const id = 'secret-values',
  name = 'Secret values',
  about = 'Mask a value';
export const use =
  'Reveal a fictional value for five seconds or hide it immediately. This display effect does not secure data.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Token', 'Code', 'Key'];
export const settings = (t) => [select(t, 'mode', 'Field', 'token', modes, 'Choose the starting field.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#secret-values');
mount(demo, [], demo.dataset);
demo.addEventListener('secretvalueschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'secretvalueschange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const raw = ['demo_2F1A', 'sample_8204', 'test_14D0'][index],
    value = code('••••••••'),
    note = state('Hidden');
  let open = false,
    timer;
  const go = primary(onClose, ['Reveal', 'Hide'], () => show(!open));
  function show(v) {
    open = v;
    clearTimeout(timer);
    value.textContent = v ? raw : '••••••••';
    note.textContent = v ? 'Hides in 5 seconds' : 'Hidden';
    go.say(v ? 'Hide' : 'Reveal');
    if (v) timer = setTimeout(() => show(false), 5000);
    emit({ visible: v });
  }
  host.replaceChildren(heading('Demo value', modes[index]), panel(value, note), go);
  onClose(() => clearTimeout(timer));
  return { destroy: dispose };
}
