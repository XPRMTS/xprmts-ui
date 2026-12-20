import { accepts, autocomplete as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { key } from '../specimen.js';
import { studio, select, state } from '../studio.js';
import { captionField } from '../preview-field.js';
import { action as primary } from '../studio-action.js';
import { heading } from '../workshop.js';

export const id = 'autocomplete',
  name = 'Autocomplete',
  about = 'Finish a line';
export const use = 'Type the start of the sample sentence. Accept adds the proposed ending.';
export const keys = [['Keyboard', 'Right arrow accepts the suggestion at the end of the field.']];
const modes = ['Proof', 'Visit', 'Delivery'];
export const settings = (t) => [select(t, 'mode', 'Topic', 'proof', modes, 'Choose the starting topic.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#autocomplete');
mount(demo, [], demo.dataset);
demo.addEventListener('autocompletechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(host, 'Check the input. Give a sentence with at least two words separated by a space.');

  const { emit, dispose, onClose } = studio(host, id, 'autocompletechange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const field = captionField('Start a sentence'),
    entryField = field.input,
    full =
      options.input?.sentence ??
      ['Please send the next proof.', 'Visit the studio on Friday.', 'Delivery takes two days.'][index];
  onClose(() => field.api.destroy());
  const action = primary(onClose, ['Accept', 'Reset'], () => {
    if (entryField.value === full) reset();
    else {
      entryField.value = full;
      change();
      emit({ text: full });
    }
  });
  const text = state('');
  function reset() {
    entryField.value = full.split(' ')[0] + ' ';
    entryField.dispatchEvent(new Event('input'));
  }
  function change() {
    const valid = full.startsWith(entryField.value);
    action.button.disabled = !valid;
    action.say(entryField.value === full ? 'Reset' : 'Accept');
    text.textContent = valid ? full.slice(entryField.value.length) : 'No match';
  }
  entryField.oninput = change;
  entryField.onkeydown = (e) => {
    if (
      e.key === 'ArrowRight' &&
      entryField.selectionStart === entryField.value.length &&
      !action.button.disabled &&
      entryField.value !== full
    ) {
      e.preventDefault();
      action.button.click();
    }
  };
  host.replaceChildren(
    heading('Next words', options.input ? 'Suggestion' : modes[index]),
    field.root,
    text,
    action,
  );
  reset();
  return { destroy: dispose };
}
