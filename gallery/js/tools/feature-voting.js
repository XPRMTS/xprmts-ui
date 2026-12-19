import { mark, key, press } from '../specimen.js';
import { studio, select, stack, icons, row, pile, code } from '../studio.js';
import { label } from '../workshop.js';

export const id = 'feature-voting',
  name = 'Feature voting',
  about = 'Vote on features';
export const use = 'Vote for features. Press a selected row again to withdraw your vote.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Studio', 'Store', 'App'];
export const settings = (t) => [select(t, 'mode', 'List', 'studio', modes, 'Choose the starting list.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#feature-voting');
mount(demo, [], demo.dataset);
demo.addEventListener('featurevotingchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, number, pop, dispose } = studio(host, id, 'featurevotingchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const sets = [
      ['Batch export', 'Soft proofs', 'Layer names'],
      ['Gift notes', 'Local pickup', 'Wish lists'],
      ['Offline mode', 'Widgets', 'Dark icons'],
    ],
    voted = new Set(),
    total = code('');
  const features = options.features ?? sets[index].map((name, i) => ({ name, votes: [43, 38, 21][i] }));
  const limit = options.budget ?? 2;
  const remaining = code('');
  function draw() {
    total.textContent = voted.size + ' selected';
    remaining.textContent =
      voted.size === limit
        ? 'Remove a vote to choose another.'
        : limit - voted.size + ' of ' + limit + ' votes left';
    list.forEach((button, i) => (button.disabled = voted.size === limit && !voted.has(i)));
  }
  const list = features.map(({ name, votes: base }, i) => {
    const value = label('');
    const b = key(
      null,
      [mark('M6 15L12 9L18 15'), value, stack(name, 'Vote')],
      () => {
        voted.has(i) ? voted.delete(i) : voted.add(i);
        press(b, voted.has(i));
        number(value, base + Number(voted.has(i)));
        draw();
        pop(b, 0.98);
        emit({
          voted: [...voted],
          names: [...voted].map((i) => features[i].name),
          remaining: limit - voted.size,
        });
      },
      'st-wide',
    );
    number(value, base);
    press(b, false);
    return b;
  });
  draw();
  host.replaceChildren(row(label(modes[index]), total), pile(list), remaining);
  return { destroy: dispose };
}
