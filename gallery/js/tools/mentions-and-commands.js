import { accepts, mentions_and_commands as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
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
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Include at least one @name and one /command. Use letters, digits, underscores or hyphens.',
    );

  const { emit, dispose, onClose } = studio(host, id, 'mentionsandcommandschange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const field = captionField('Write a note'),
    entryField = field.input;
  onClose(() => field.api.destroy());
  const result = pile(),
    note = state('');
  const entries = options.input?.entries ?? ['@Mina', '@Jae', '@Noa', '/date', '/proof', '/link'];
  function render() {
    const term = entryField.value.split(/\s/).at(-1),
      matches = term ? entries.filter((s) => s.toLowerCase().startsWith(term.toLowerCase())) : [];
    result.replaceChildren(
      ...matches.map((s) =>
        key(
          null,
          [
            code(s),
            hint(
              input
                ? s.startsWith('@')
                  ? 'Mention'
                  : 'Command'
                : ['Press', 'Framing', 'Studio', 'Insert today', 'Request proof', 'Insert URL'][
                    entries.indexOf(s)
                  ],
            ),
          ],
          () => {
            const text = input
              ? s
              : {
                  '/date': new Date().toLocaleDateString(),
                  '/proof': 'Proof requested',
                  '/link': 'https://ui.xprmts.com/',
                }[s] || s;
            entryField.value = entryField.value.slice(0, -term.length) + text + ' ';
            entryField.focus();
            render();
            note.textContent = 'Inserted ' + s;
            emit({ value: entryField.value });
          },
          'st-wide',
        ),
      ),
    );
    result.hidden = !matches.length;
  }
  entryField.oninput = () => {
    note.textContent = '';
    render();
  };
  entryField.onkeydown = (e) => {
    if (e.key === 'Enter') result.firstChild?.click();
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      result.firstChild?.focus();
    }
    if (e.key === 'Escape') result.hidden = true;
  };
  entryField.value = ['@', '/', 'Proof for @M'][index];
  host.replaceChildren(heading('Note', '@ or /'), field.root, result, note);
  entryField.dispatchEvent(new Event('input'));
  return { destroy: dispose };
}
