// Search, Text input and these embedded editors all use the same Form field.
import * as kit from '../pieces/library.js';

let serial = 0;
export function previewField(options) {
  const root = document.createElement('div');
  root.className = 'xpui-form-field p';
  const id = 'preview-field-' + ++serial;
  root.innerHTML = String(kit.textInput.textInputInside({ id, name: id, help: '', ...options }));
  const input = root.querySelector('input');
  const api = kit.field.mount(root);
  return { root, input, api };
}

export function captionField(label, optional = true) {
  const field = previewField({ label, optional, placeholder: label });
  field.root.dataset.xpuiLabel = 'hidden';
  field.input.maxLength = 64;
  field.input.autocomplete = 'off';
  return field;
}

// A multiline composer uses the same label, caret, focus and help as Text area.
// Let the surrounding action row own the character count.
export function promptField(label, rows, value = '') {
  const template = document.createElement('template');
  template.innerHTML = String(
    kit.textArea.textAreaInside({
      id: 'preview-field-' + ++serial,
      label,
      rows,
      value,
      optional: true,
      help: '',
    }),
  );
  const root = document.importNode(template.content.firstElementChild, true);
  root.dataset.xpuiLabel = 'hidden';
  root.classList.add('p');
  const input = root.querySelector('textarea');
  return { root, input, api: kit.field.mount(root) };
}
