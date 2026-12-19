import { studio, select, pile, hint, code, head, panel, reveal } from '../studio.js';
import { label, tabbed } from '../workshop.js';

export const id = 'answer-page',
  name = 'Answer page',
  about = 'Read an answer';
export const use = 'Inspect supporting passages for a sample visitor answer.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Hours', 'Entry', 'Transit'];
export const settings = (t) => [select(t, 'mode', 'Source', 'hours', modes, 'Choose the starting source.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#answer-page');
mount(demo, [], demo.dataset);
demo.addEventListener('answerpagechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'answerpagechange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const topics = options.passages?.map((p) => p.topic) ?? modes;
  const records = options.passages?.map((p) => [p.title, p.quote, p.source]) ?? [
      ['Fri · 12 to 6', 'Last entry at 5:30.', 'Studio guide §1'],
      ['Admission is free', 'No booking required.', 'Studio guide §2'],
      ['Walk from Pier 4', 'Follow the river upstream.', 'Studio guide §3'],
    ],
    body = pile();
  index = Math.min(index, records.length - 1);
  function show(i, send) {
    const [first, second, third] = records[i];
    body.replaceChildren(panel(label(first), hint(second), code(third)));
    if (send) {
      reveal(body);
      emit({ index: i, item: topics[i], quote: second, source: third });
    }
  }
  const controls = tabbed('Source', topics, index, (i) => show(i, true));
  host.replaceChildren(
    head(options.question ?? 'Can I visit on Friday?'),
    hint(options.answer ?? 'Yes. The studio opens at noon, a short walk from Pier 4. Entry is free.'),
    controls,
    body,
  );
  show(index, false);
  return { destroy: dispose };
}
