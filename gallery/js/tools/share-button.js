import { accepts, share_button as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { h, copy } from '../../pieces/core.js';
import { key } from '../specimen.js';
import { studio, select, state, reveal } from '../studio.js';
import { captionField } from '../preview-field.js';
import { action as primary } from '../studio-action.js';
import { grid, heading } from '../workshop.js';

export const id = 'share-button',
  name = 'Share button',
  about = 'Share a link';
export const use =
  'Open the share controls. Copy the gallery address or compose an email in your own mail app.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Gallery', 'Recent', 'Docs'];
export const settings = (t) => [select(t, 'mode', 'Page', 'gallery', modes, 'Choose the starting page.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#share-button');
mount(demo, [], demo.dataset);
demo.addEventListener('sharebuttonchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Give an HTTPS URL without credentials, a heading and an email message.',
    );

  const { emit, dispose, onClose } = studio(host, id, 'sharebuttonchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const url = input?.url ?? 'https://ui.xprmts.com' + ['/', '/recent', '/docs'][index],
    note = state(url),
    field = captionField('Page link');
  onClose(() => field.api.destroy());
  field.input.value = url;
  field.input.readOnly = true;
  field.root.hidden = true;
  const share = primary(onClose, ['Share', 'Close'], () => {
    field.root.hidden = !field.root.hidden;
    buttons.hidden = field.root.hidden;
    share.say(field.root.hidden ? 'Share' : 'Close');
    if (!buttons.hidden) reveal(buttons);
    emit({ url });
  });
  const buttons = grid(
    key('Copy link', 'Copy link', async () => {
      const done = await copy(url);
      if (!done) field.input.select();
      note.textContent = done ? 'Copied' : 'Select and copy';
    }),
    h(
      'a',
      {
        class: 'sample-key',
        href: 'mailto:?body=' + encodeURIComponent(input ? input.message + '\n' + url : url),
      },
      'Email',
    ),
  );
  buttons.hidden = true;
  host.replaceChildren(
    heading(input?.title ?? 'XPRMTS', input ? 'Link' : modes[index]),
    note,
    field.root,
    buttons,
    share,
  );
  return { destroy: dispose };
}
