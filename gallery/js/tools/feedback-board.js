import { studio, select, row, pile, state, reveal } from '../studio.js';
import { captionField } from '../preview-field.js';
import { action as primary } from '../studio-action.js';
import { label } from '../workshop.js';

export const id = 'feedback-board',
  name = 'Feedback board',
  about = 'Find requests';
export const use = 'Search existing requests. Add a new suggestion to the current sample board.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Print', 'Shop', 'Mobile'];
export const settings = (t) => [select(t, 'mode', 'Board', 'print', modes, 'Choose the starting board.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#feedback-board');
mount(demo, [], demo.dataset);
demo.addEventListener('feedbackboardchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'feedbackboardchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const entries = [
      ['Matte stock', 'Print preview'],
      ['Gift wrap', 'Order tracking'],
      ['Bigger text', 'Tablet mode'],
    ][index],
    field = captionField('Search or add'),
    input = field.input,
    results = pile(),
    note = state('');
  onClose(() => field.api.destroy());
  function paint() {
    const term = input.value.trim().toLowerCase(),
      items = entries.filter((item) => item.toLowerCase().includes(term));
    results.replaceChildren(...items.map((item) => label(item)));
    results.hidden = !items.length;
    note.textContent = items.length + ' requests';
  }
  const action = primary(onClose, ['Post request'], () => {
    const v = input.value.trim();
    if (!v) {
      input.focus();
      return;
    }
    if (entries.some((x) => x.toLowerCase() === v.toLowerCase())) {
      note.textContent = 'Already on the board';
      return;
    }
    entries.unshift(v);
    input.value = '';
    input.dispatchEvent(new Event('input'));
    reveal(results);
    emit({ request: v });
  });
  input.oninput = paint;
  host.replaceChildren(row(label(modes[index]), note), field.root, results, action);
  paint();
  return { destroy: dispose };
}
