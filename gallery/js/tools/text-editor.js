import { captionField, previewField } from '../preview-field.js';
import { h } from '../../pieces/core.js';
import { key, press } from '../specimen.js';
import { studio, photo, select, row, code, head } from '../studio.js';

export const id = 'text-editor',
  name = 'Text editor',
  about = 'Style a headline';
export const use =
  'Select words to emphasize them or style the whole poster headline. The poster updates as you type.';
export const keys = [['Tab', 'Move to Poster line.'], ['Typing', 'Edit the line of text.'], ['Space or Enter', 'Toggle Bold, Italic or Underline.']];
export const settings = (t) => [
  select(t, 'mode', 'Type', 'bold', ['Bold', 'Italic', 'Underline'], 'Choose the starting type.'),
];
export const variants = [
  ['Bold', { mode: 'bold' }],
  ['Italic', { mode: 'italic' }],
  ['Underline', { mode: 'underline' }],
];
export const connect = `const demo = document.querySelector('#text-editor');
mount(demo, pictures, demo.dataset);
demo.addEventListener('texteditorchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, pop, dispose, onClose } = studio(host, id, 'texteditorchange');
  const field = captionField('Poster line'),
    text = head(''),
    formats = ['Bold', 'Italic', 'Underline'];
  onClose(() => field.api.destroy());
  field.input.value = 'Meet me at dusk';
  field.input.maxLength = 52;
  const active = new Set([Math.max(0, ['bold', 'italic', 'underline'].indexOf(options.mode))]);
  let emphasis;
  const keys = formats.map((s, i) =>
    key(
      s,
      s[0],
      () => {
        const { selectionStart: start, selectionEnd: end } = field.input;
        if (start !== end) {
          if (emphasis?.start !== start || emphasis?.end !== end)
            emphasis = { start, end, marks: new Set(active) };
          const { marks } = emphasis;
          if (marks.has(i)) marks.delete(i);
          else marks.add(i);
        } else {
          emphasis = undefined;
          if (active.has(i)) active.delete(i);
          else active.add(i);
        }
        draw(true);
        pop(keys[i], 0.94);
      },
      'st-on st-icon',
    ),
  );
  function span(value, marks) {
    const node = h('span', {}, value);
    node.style.fontWeight = marks.has(0) ? 730 : 430;
    node.style.fontStyle = marks.has(1) ? 'italic' : 'normal';
    node.style.textDecoration = marks.has(2) ? 'underline' : 'none';
    return node;
  }
  function reflect() {
    const selected =
      emphasis && field.input.selectionStart === emphasis.start && field.input.selectionEnd === emphasis.end;
    keys.forEach((b, i) => press(b, (selected ? emphasis.marks : active).has(i)));
  }
  function draw(send) {
    const value = field.input.value;
    const { start, end, marks } = emphasis ?? {};
    if (marks)
      text.replaceChildren(
        span(value.slice(0, start), active),
        span(value.slice(start, end), marks),
        span(value.slice(end), active),
      );
    else text.replaceChildren(span(value || '…', active));
    reflect();
    if (send)
      emit({
        text: value,
        formats: [...active].map((i) => formats[i]),
        range: marks ? { start, end, formats: [...marks].map((i) => formats[i]) } : null,
      });
  }
  field.input.addEventListener('selectionchange', reflect);
  field.input.addEventListener('input', () => {
    emphasis = undefined;
    draw(true);
  });
  host.replaceChildren(
    h('div', { class: 'st-cut poster' }, photo(pictures[2]), text),
    field.root,
    row(code('Style'), h('div', { class: 'st-row' }, keys)),
  );
  draw(false);
  return { destroy: dispose };
}
