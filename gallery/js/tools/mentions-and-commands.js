import { key } from '../specimen.js';
import { studio, select, pile, hint, code, state } from '../studio.js';
import { captionField } from '../preview-field.js';
import { heading } from '../workshop.js';

export const id = 'mentions-and-commands',
  name = 'Mentions and commands',
  about = 'Insert a shortcut';
export const use = 'Type @ to mention someone or / to insert a shortcut.';
export const keys = [['Keyboard', 'Down to focus suggestions. Enter accepts the first match.']];
const modes = ['Mention', 'Command', 'Draft'];
export const settings = (t) => [select(t, 'mode', 'Prompt', 'mention', modes, 'Choose the starting prompt.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#mentions-and-commands');
mount(demo, [], demo.dataset);
demo.addEventListener('mentionsandcommandschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'mentionsandcommandschange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const field = captionField('Write a note'),
    input = field.input;
  onClose(() => field.api.destroy());
  const result = pile(),
    note = state('');
  const entries = ['@Mina', '@Jae', '@Noa', '/date', '/proof', '/link'];
  function render() {
    const term = input.value.split(/\s/).at(-1),
      matches = term ? entries.filter((s) => s.toLowerCase().startsWith(term.toLowerCase())) : [];
    result.replaceChildren(
      ...matches.map((s) =>
        key(
          null,
          [
            code(s),
            hint(
              ['Press', 'Framing', 'Studio', 'Insert today', 'Request proof', 'Insert URL'][
                entries.indexOf(s)
              ],
            ),
          ],
          () => {
            const text =
              {
                '/date': new Date().toLocaleDateString(),
                '/proof': 'Proof requested',
                '/link': 'https://ui.xprmts.com/',
              }[s] || s;
            input.value = input.value.slice(0, -term.length) + text + ' ';
            input.focus();
            render();
            note.textContent = 'Inserted ' + s;
            emit({ value: input.value });
          },
          'st-wide',
        ),
      ),
    );
    result.hidden = !matches.length;
  }
  input.oninput = () => {
    note.textContent = '';
    render();
  };
  input.onkeydown = (e) => {
    if (e.key === 'Enter') result.firstChild?.click();
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      result.firstChild?.focus();
    }
    if (e.key === 'Escape') result.hidden = true;
  };
  input.value = ['@', '/', 'Proof for @M'][index];
  host.replaceChildren(heading('Note', '@ or /'), field.root, result, note);
  input.dispatchEvent(new Event('input'));
  return { destroy: dispose };
}
