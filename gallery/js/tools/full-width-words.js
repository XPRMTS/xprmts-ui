import { h } from '../../pieces/core.js';
import { studio, select, row, code } from '../studio.js';
import { captionField } from '../preview-field.js';
import { div, label } from '../workshop.js';

export const id = 'full-width-words',
  name = 'Full-width words',
  about = 'Fit type to the edge';
export const use = 'Type up to 14 characters. The headline adjusts to the width and font of the preview.';
export const keys = [['Keyboard', 'Type a headline in the field.']];
const modes = ['Flux', 'Wave', 'Shift'];
export const settings = (t) => [select(t, 'mode', 'Word', 'flux', modes, 'Choose the starting word.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#full-width-words');
mount(demo, [], demo.dataset);
demo.addEventListener('fullwidthwordschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, pop, dispose, onClose } = studio(host, id, 'fullwidthwordschange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const field = captionField('Headline'),
    input = field.input;
  input.maxLength = 14;
  onClose(() => field.api.destroy());
  const word = h('span'),
    stage = div('st-cut type', word),
    size = code('');
  let dead = false;
  function fit() {
    const text = input.value.trim() || modes[index];
    word.textContent = text;
    word.style.fontSize = '100px';
    const px = Math.min(
      180,
      ((stage.clientWidth - 20) * 100) / Math.max(1, word.getBoundingClientRect().width),
    );
    word.style.fontSize = Math.max(1, px) + 'px';
    size.textContent = Math.round(px) + ' px';
  }
  const observer = new ResizeObserver(fit);
  observer.observe(stage);
  onClose(() => {
    dead = true;
    observer.disconnect();
  });
  input.oninput = () => {
    fit();
    pop(word, 0.94);
    emit({ text: word.textContent });
  };
  host.replaceChildren(row(label('Headline'), size), stage, field.root);
  document.fonts.ready.then(() => {
    if (!dead) fit();
  });
  fit();
  return { destroy: dispose };
}
