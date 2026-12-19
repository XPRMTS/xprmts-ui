import { h } from '../../pieces/core.js';
import { mark, key } from '../specimen.js';
import { studio, select, photo, row, code, state, reveal } from '../studio.js';
import { div, tabbed } from '../workshop.js';

export const id = 'file-attachment',
  name = 'File attachment',
  about = 'Inspect files';
export const use = 'Preview a print attachment. Save file downloads the selected image.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Proof', 'Cover', 'Crop'];
export const settings = (t) => [select(t, 'mode', 'File', 'proof', modes, 'Choose the starting file.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#file-attachment');
mount(demo, pictures, demo.dataset);
demo.addEventListener('fileattachmentchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'fileattachmentchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const image = photo(pictures[index]),
    title = state(''),
    size = code(''),
    link = h('a', { class: 'sample-key' }, 'Save file', mark('M12 3V16M7 11L12 16L17 11M4 21H20'));
  function show(i, send) {
    const current = modes[i];
    const pic = pictures[i];
    image.src = pic.src;
    image.alt = pic.alt;
    title.textContent = current + ' · ' + pic.name;
    size.textContent = pic.width + ' × ' + pic.height;
    link.href = pic.src;
    link.download = current + (pic.src.startsWith('data:') ? '.svg' : '.webp');
    if (send) reveal(image);
    if (send) emit({ selection: current, index: i });
  }
  const tabs = tabbed('File', modes, index, (i) => show(i, true));
  host.replaceChildren(div('st-cut ws-file', image), tabs, title, row(size, link));
  show(index, false);
  return { destroy: dispose };
}
