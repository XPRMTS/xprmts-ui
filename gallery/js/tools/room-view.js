import { h, clamp } from '../../pieces/core.js';
import { studio, select, photo, state, reveal, stepper } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { div, label, tabbed } from '../workshop.js';

export const id = 'room-view',
  name = 'Room view',
  about = 'Try art on your wall';
export const use =
  'Choose a print and drag it onto the wall. Try a room photo from this device. Size is approximate. The image stays in your browser.';
export const keys = [['Keyboard', 'Focus the wall. Arrow keys move the print.']];
const modes = ['Medium', 'Large', 'Small'];
export const settings = (t) => [select(t, 'mode', 'Size', 'medium', modes, 'Choose the starting size.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#room-view');
mount(demo, pictures, demo.dataset);
demo.addEventListener('roomviewchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'roomviewchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  let work = 1,
    url,
    dead = false,
    x = 50,
    y = 38;
  const paper = photo(pictures[work]),
    wall = div('st-cut wall', div('bench-seat'), paper),
    file = h('input', { type: 'file', hidden: true, accept: 'image/jpeg,image/png,image/webp' }),
    caption = label(''),
    notice = state('Drag the print to place it');
  const action = primary(onClose, ['Use room photo', 'Reset room'], () => {
    if (!url) {
      file.click();
      return;
    }
    clear();
    notice.textContent = 'Drag the print to place it';
    place(50, 38);
  });
  function clear() {
    if (url) URL.revokeObjectURL(url);
    url = null;
    wall.style.backgroundImage = '';
    wall.classList.remove('custom');
    action.say('Use room photo');
  }
  onClose(() => {
    dead = true;
    if (url) URL.revokeObjectURL(url);
  });
  file.onchange = async () => {
    const selected = file.files[0];
    file.value = '';
    if (!selected) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(selected.type)) {
      notice.textContent = 'Choose a JPEG, PNG or WebP';
      return;
    }
    const next = URL.createObjectURL(selected),
      img = new Image();
    img.src = next;
    try {
      await img.decode();
      if (dead) {
        URL.revokeObjectURL(next);
        return;
      }
      clear();
      url = next;
      wall.style.backgroundImage = 'url("' + next + '")';
      wall.classList.add('custom');
      action.say('Reset room');
      notice.textContent = 'Room photo · local only';
    } catch {
      URL.revokeObjectURL(next);
      notice.textContent = 'Try another image';
    }
  };
  function place(a, b) {
    const dx = (paper.offsetWidth * 50) / (wall.clientWidth || 1),
      dy = (paper.offsetHeight * 50) / (wall.clientHeight || 1);
    x = clamp(a, dx, 100 - dx);
    y = clamp(b, dy, 100 - dy);
    paper.style.left = x + '%';
    paper.style.top = y + '%';
  }
  function size(i) {
    index = i;
    paper.style.width = [30, 41, 20][i] + '%';
    wall.setAttribute('aria-label', 'Move ' + modes[i].toLowerCase() + ' print. Use arrow keys.');
    place(x, y);
  }
  function send() {
    emit({ index: work, x, y, size: modes[index] });
  }
  function turn(d) {
    work = (work + 4 + d) % 4;
    const pic = pictures[work];
    paper.src = pic.src;
    paper.alt = pic.alt;
    caption.textContent = pic.title;
    if (d) {
      reveal(paper);
      send();
    }
  }
  wall.tabIndex = 0;
  wall.setAttribute('role', 'group');
  wall.onkeydown = (e) => {
    const d = { ArrowLeft: [-3, 0], ArrowRight: [3, 0], ArrowUp: [0, -3], ArrowDown: [0, 3] }[e.key];
    if (!d) return;
    e.preventDefault();
    place(x + d[0], y + d[1]);
    send();
  };
  function move(e) {
    const r = wall.getBoundingClientRect();
    place((100 * (e.clientX - r.left)) / r.width, (100 * (e.clientY - r.top)) / r.height);
  }
  wall.onpointerdown = (e) => {
    if (e.button || !e.isPrimary) return;
    wall.setPointerCapture(e.pointerId);
    move(e);
  };
  wall.onpointermove = (e) => {
    if (wall.hasPointerCapture(e.pointerId)) move(e);
  };
  wall.onpointerup = send;
  const sizes = tabbed('Print size', modes, index, (i) => {
    size(i);
    send();
  });
  host.replaceChildren(
    wall,
    stepper(caption, 'Previous print', 'Next print', turn),
    sizes,
    action,
    file,
    notice,
  );
  turn(0);
  size(index);
  const observer = new ResizeObserver(() => place(x, y));
  observer.observe(wall);
  onClose(() => observer.disconnect());
  return { destroy: dispose };
}
