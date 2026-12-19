import { h } from '../../pieces/core.js';
import { key } from '../specimen.js';
import { studio, select, row, hint, code, panel, state, reveal } from '../studio.js';
import { captionField } from '../preview-field.js';
import { action as primary } from '../studio-action.js';
import { label, tabbed } from '../workshop.js';

export const id = 'link-preview',
  name = 'Link preview',
  about = 'Inspect a URL';
export const use = 'Paste a web address and preview its parts without fetching the destination.';
export const keys = [['Keyboard', 'Press Enter to submit the field.']];
const modes = ['Full', 'Small', 'Text'];
export const settings = (t) => [select(t, 'mode', 'Style', 'full', modes, 'Choose the starting style.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#link-preview');
mount(demo, [], demo.dataset);
demo.addEventListener('linkpreviewchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'linkpreviewchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );

  const field = captionField('URL'),
    input = field.input;
  onClose(() => field.api.destroy());
  const title = label('Preview link'),
    reply = state(''),
    tabs = tabbed('Style', modes, index, (i) => {
      index = i;
      reply.textContent = '';
    });
  const action = primary(onClose, ['Preview'], submit);
  function submit() {
    const text = input.value.trim(),
      mode = modes[index];
    if (!text) {
      reply.textContent = 'Enter url';
      input.focus();
      return;
    }
    try {
      const link = new URL(text);
      if (!['http:', 'https:'].includes(link.protocol)) throw Error();
      const node = h(
        'a',
        { href: link.href, rel: 'noopener noreferrer', target: '_blank', class: 'sample-key' },
        link.hostname,
      );
      if (index === 0) reply.replaceChildren(panel(code(link.protocol), node, hint(link.pathname)));
      else if (index === 1) reply.replaceChildren(row(node, code(link.protocol)));
      else reply.replaceChildren(node);
    } catch {
      reply.textContent = 'Use an https or http link';
    }
    reveal(reply);
    emit({ text, mode });
  }
  input.onkeydown = (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      submit();
    }
  };

  host.replaceChildren(title, tabs, field.root, action, reply);
  return { destroy: dispose };
}
