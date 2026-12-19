import { h } from '../pieces/core.js';
import { key, mark } from './specimen.js';
import { row, state, icons } from './studio.js';
import { promptField } from './preview-field.js';
import { submitOnEnter } from './agent-ui.js';
import { models, levels } from './agent-review.js';
import * as kit from '../pieces/library.js';

// Use the same opener, top-layer positioning and drag-to-choose behavior as Menu.
function menu(label, items, initial, onClose) {
  const root = h('div', {
    html: String(
      kit.menu.menuMarkup({
        name: label,
        label: '',
        side: 'above',
        align: label === 'Model' ? 'center' : 'end',
        className: 'agent-menu',
        items: items.map(({ id, name }) => ({ label: name, value: id })),
      }),
    ),
  }).firstElementChild;
  const button = root.querySelector('.xpui-menu__opener');
  const face = h('span', { class: 'agent-choice' });
  const model = label === 'Model';
  const symbol = h('span', {
    class: model ? 'compose-iris' : 'compose-level',
    'aria-hidden': true,
    html: model
      ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.35">' +
        Array.from(
          { length: 6 },
          (_, i) => '<ellipse cx="12" cy="12" rx="10.5" ry="5" transform="rotate(' + i * 30 + ' 12 12)"/>',
        ).join('') +
        '</svg>'
      : '<i></i><i></i><i></i>',
  });
  button.querySelector('.xpui-button__label').prepend(symbol, face);
  function draw(target, choice) {
    target.dataset.choice = choice.id;
    if (!model)
      Array.from(target.children).forEach((bar, i) =>
        bar.toggleAttribute('data-on', i <= items.indexOf(choice)),
      );
  }
  const choices = Array.from(root.querySelectorAll('.xpui-menu__item'));
  choices.forEach((el, i) => {
    const item = items[i];
    const description = item.description || item.scope;
    el.setAttribute('role', 'menuitemradio');
    el.setAttribute('aria-label', item.name);
    if (description) {
      el.setAttribute('aria-description', description);
      el.querySelector('.xpui-menu__label').append(h('small', {}, description));
    }
    const art = symbol.cloneNode(true);
    draw(art, item);
    const row = el.querySelector('.xpui-menu__row');
    row.prepend(art);
    row.append(mark(icons.check));
  });
  let current;
  function set(value) {
    current = items.find((item) => item.id === value) || items[0];
    face.textContent = current.name;
    draw(symbol, current);
    button.setAttribute('aria-label', label + ', ' + current.name);
    button.setAttribute('aria-description', current.description || current.scope || '');
    choices.forEach((el, i) => el.setAttribute('aria-checked', String(items[i] === current)));
  }
  set(initial);
  const api = kit.menu.mount(root);
  onClose(() => api.destroy());
  root.addEventListener('xpui-menu-choose', (e) => set(e.detail.value));
  return {
    root,
    set,
    get value() {
      return current.id;
    },
    get name() {
      return current.name;
    },
  };
}

export function iconButton(onClose, label, content, click, className, kind = 'bare') {
  const button = h('div', {
    html: String(
      kit.button.buttonMarkup({
        label: '',
        icon: 'only',
        kind,
        className,
        extra: { 'aria-label': label },
      }),
    ),
  }).firstElementChild;
  button.querySelector('.xpui-button__label').append(content);
  button.addEventListener('click', click);
  button.title = label;
  const api = kit.button.mount(button);
  onClose(() => api.destroy());
  return button;
}
export function composer({ onClose, label, sendLabel, submit, options = {}, rows = 1, onFileChange }) {
  const editor = promptField(label, rows, options.text || '');
  const input = editor.input;
  onClose(() => editor.api.destroy());
  const status = state(''),
    files = h('div', { class: 'agent-files', hidden: true });
  const file = h('input', { type: 'file', hidden: true, 'aria-label': 'Choose file' });
  const attach = iconButton(
    onClose,
    'Attach file',
    mark('M20.5 11.5 12 20a6 6 0 0 1-8.5-8.5l9-9a4 4 0 0 1 5.66 5.66l-9 9a2 2 0 0 1-2.83-2.83L14.5 6.2'),
    () => file.click(),
    'agent-attach',
  );
  const model = menu(
    'Model',
    options.models?.length ? options.models : models,
    options.model || 'craft',
    onClose,
  );
  const effort = menu('Effort', levels, options.effort || 'medium', onClose);
  const glyph = h(
    'span',
    { class: 'agent-flight', 'aria-hidden': true },
    mark(icons.up),
    mark(icons.up),
    h('i'),
  );
  const send = iconButton(onClose, sendLabel, glyph, submit, 'agent-submit', 'main');
  const settings = h('div', { class: 'compose-settings' }, model.root, effort.root);
  const bar = row(attach, settings, send);
  const box = h('div', { class: 'agent-compose' }, editor.root, bar);
  let attached,
    running = false;
  function setFile(value) {
    attached = value;
    file.value = '';
    files.hidden = !value;
    files.replaceChildren();
    if (value)
      files.append(
        mark('M6 3h8l4 4v14H6ZM13 3v6h5'),
        h('span', { title: value.name }, value.name),
        key('Remove attachment', mark(icons.close), () => {
          setFile();
          input.focus();
        }),
      );
    sync();
    onFileChange?.(value);
  }
  function sync() {
    if (rows === 1) {
      input.style.height = 'auto';
      if (input.value) input.style.height = 'calc(' + input.scrollHeight + 'px + var(--compose-footer))';
    }
    send.disabled = !running && !input.value.trim() && !attached;
  }
  function read() {
    return {
      text: input.value.trim(),
      model: model.value,
      effort: effort.value,
      files: attached ? [attached] : [],
    };
  }
  function restore(draft, focus = true) {
    input.value = draft.text;
    model.set(draft.model);
    effort.set(draft.effort);
    setFile(draft.files[0]);
    if (focus) input.focus();
  }
  file.onchange = () => {
    if (file.files[0]) setFile(file.files[0]);
  };
  input.addEventListener('input', sync);
  input.addEventListener('paste', (e) => {
    if (e.clipboardData?.files[0]) {
      e.preventDefault();
      setFile(e.clipboardData.files[0]);
    }
  });
  box.ondragover = (e) => {
    if (e.dataTransfer.types.includes('Files')) e.preventDefault();
  };
  box.ondrop = (e) => {
    if (e.dataTransfer.files.length) {
      e.preventDefault();
      setFile(e.dataTransfer.files[0]);
    }
  };
  submitOnEnter(input, () => {
    if (!running) submit();
  });
  function busy(value) {
    running = value;
    send.setAttribute('aria-label', value ? 'Stop' : sendLabel);
    send.title = value ? 'Stop' : sendLabel;
    send.toggleAttribute('data-stopping', value);
    sync();
  }
  sync();
  return {
    input,
    send,
    box,
    files,
    file,
    status,
    read,
    restore,
    sync,
    busy,
    get labels() {
      return [model.name, effort.name];
    },
    clear() {
      input.value = '';
      setFile();
    },
  };
}
