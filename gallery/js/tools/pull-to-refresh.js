import { clamp } from '../../pieces/core.js';
import { mark, key, press } from '../specimen.js';
import { studio, select, pile, hint, state, reveal } from '../studio.js';
import { line, label, tile, slide } from '../workshop.js';

export const id = 'pull-to-refresh',
  name = 'Pull to refresh',
  about = 'Pull for updates';
export const use =
  'Pull the handle down and release after the message changes. A tap also refreshes the sample list.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Studio', 'Orders', 'Ideas'];
export const settings = (t) => [select(t, 'mode', 'Feed', 'studio', modes, 'Choose the starting feed.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#pull-to-refresh');
mount(demo, [], demo.dataset);
demo.addEventListener('pulltorefreshchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'pulltorefreshchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  let n = 0,
    y = 0;
  const status = state('Pull down or press'),
    feed = key(
      'Refresh ' + modes[index],
      [mark('M20 5V11H14M20 11A8 8 0 1 0 19 16'), label(modes[index])],
      load,
      'handle',
    ),
    list = pile();
  function paint() {
    list.replaceChildren(
      ...[0, 1, 2].map((i) =>
        line(
          tile(String(n + 3 - i)),
          hint(['New proof', 'Folder shared', 'Comment added', 'Edition ready'][(i + n) % 4]),
        ),
      ),
    );
  }
  function load() {
    n++;
    status.textContent = 'Updated · ' + n;
    paint();
    reveal(list);
    emit({ refresh: n });
  }
  slide(
    feed,
    'y',
    (d) => {
      y = clamp(d, 0, 0.65);
      list.style.translate = '0 ' + y * 50 + 'px';
      status.textContent = y > 0.45 ? 'Release to refresh' : 'Keep pulling';
    },
    (cancel) => {
      list.style.translate = '';
      if (!cancel && y > 0.45) load();
      else status.textContent = 'Pull down or press';
      y = 0;
    },
  );
  host.replaceChildren(feed, status, list);
  paint();
  return { destroy: dispose };
}
