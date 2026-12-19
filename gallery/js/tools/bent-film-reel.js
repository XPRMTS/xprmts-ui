import { clamp } from '../../pieces/core.js';
import { studio, select, photo, row, hint, code, reveal, stepper } from '../studio.js';
import { div, label, slide } from '../workshop.js';

export const id = 'bent-film-reel',
  name = 'Bent film reel',
  about = 'Turn a film strip';
export const use = 'Drag the reel or tap either side to turn one frame. The arrows work one frame at a time.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['One', 'Two', 'Three', 'Four'];
export const settings = (t) => [select(t, 'mode', 'Start', 'one', modes, 'Choose the first visible frame.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#bent-film-reel');
mount(demo, pictures, demo.dataset);
demo.addEventListener('bentfilmreelchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'bentfilmreelchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const images = pictures.slice(0, 4).map((p) => div('ws-frame', photo(p)));
  const film = div('st-cut reel', images),
    caption = label(''),
    counter = code('');
  let pull = 0;
  function paint(delta) {
    images.forEach((el, i) => {
      let pos = ((i - index + 6 + delta) % 4) - 2;
      if (el.dataset.side && Math.abs(+el.dataset.side - pos) > 2) {
        el.style.transition = 'none';
        el.style.transform = 'translate(-50%,-50%) translateX(' + Math.sign(pos) * 190 + '%)';
        el.style.opacity = '0';
        void el.offsetWidth;
        el.style.transition = '';
      }
      el.dataset.side = pos;
      el.style.transform =
        'translate(-50%,-50%) translateX(' +
        pos * 95 +
        '%) rotateY(' +
        -pos * 39 +
        'deg) translateZ(' +
        -Math.abs(pos) * 11 +
        'cqi)';
      el.style.opacity = String(clamp(2 - Math.abs(pos), 0, 1));
      el.style.zIndex = Math.round(5 - Math.abs(pos) * 2);
      el.classList.toggle('front', i === index);
      el.setAttribute('aria-hidden', String(i !== index));
    });
  }
  function turn(d) {
    index = (index + d + 4) % 4;
    paint(0);
    caption.textContent = pictures[index].title;
    counter.textContent = '0' + (index + 1) + ' / 04';
    if (d) {
      reveal(caption);
      emit({ index, title: caption.textContent });
    }
  }
  slide(
    film,
    'x',
    (x) => {
      pull = clamp(x * 2, -1, 1);
      film.classList.add('moving');
      paint(pull);
    },
    (cancel) => {
      film.classList.remove('moving');
      turn(!cancel && Math.abs(pull) > 0.26 ? -Math.sign(pull) : 0);
      pull = 0;
    },
  );
  film.onclick = (e) => {
    const r = film.getBoundingClientRect();
    turn(e.clientX - r.left < r.width * 0.5 ? -1 : 1);
  };
  host.replaceChildren(
    film,
    stepper(caption, 'Previous frame', 'Next frame', turn),
    row(hint('Drag film'), counter),
  );
  turn(0);
  return { destroy: dispose };
}
