import { h } from '../../pieces/core.js';
import { studio, select, row, rail, reveal } from '../studio.js';
import { tabbed } from '../workshop.js';

export const id = 'translation',
  name = 'Translation',
  about = 'Test text fit';
export const use =
  'Compare a prepared translation with its English source. Adjust the text width to see where each version wraps.';
export const keys = [
  ['Space or Enter', 'Select a language.'],
  ['Arrows', 'Adjust the text width.'],
];
const modes = ['French', 'Spanish', 'Italian'];
export const settings = (t) => [
  select(t, 'mode', 'Language', 'french', modes, 'Choose the starting language.'),
];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#translation');
mount(demo, [], demo.dataset);
demo.addEventListener('translationchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'translationchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const source = h('p', { lang: 'en' }, options.english ?? 'The doors open at seven.');
  const result = h('p', { 'aria-live': 'polite' });
  const lines = [h('span'), h('span')];
  const language = h('b');
  const area = h(
    'div',
    { class: 'fit-sample' },
    row(h('b', {}, 'English'), lines[0]),
    source,
    row(language, lines[1]),
    result,
  );
  const output = h('span');
  const width = rail(
    'Text width',
    86,
    100,
    (value) => {
      area.style.width = value + '%';
    },
    52,
  );
  const ruler = h('div', { class: 'fit-ruler' }, row(h('span', {}, 'Text width'), output), width);
  function show(i, send) {
    const current = modes[i];
    language.textContent = current;
    result.lang = ['fr', 'es', 'it'][i];
    result.textContent =
      options[current.toLowerCase()] ??
      ['Les portes ouvrent à sept heures.', 'Las puertas abren a las siete.', 'Le porte aprono alle sette.'][
        i
      ];
    if (send) {
      reveal(result);
      emit({ selection: current, index: i, text: result.textContent });
    }
  }
  const observer = new ResizeObserver(() => {
    const pixels = source.clientWidth + ' px';
    output.textContent = pixels;
    width.setAttribute('aria-valuetext', pixels);
    [source, result].forEach((el, i) => {
      const n = Math.round(el.clientHeight / parseFloat(getComputedStyle(el).lineHeight));
      lines[i].textContent = n + (n === 1 ? ' line' : ' lines');
    });
  });
  const tabs = tabbed('Language', modes, index, (i) => show(i, true));
  host.replaceChildren(tabs, ruler, h('div', { class: 'fit-frame' }, area));
  area.style.width = width.value + '%';
  show(index, false);
  observer.observe(source);
  observer.observe(result);
  return {
    destroy() {
      observer.disconnect();
      dispose();
    },
  };
}
