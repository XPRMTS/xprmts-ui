import { clamp } from '../../pieces/core.js';
import { studio, select, photo, row, code, rail } from '../studio.js';
import { div, label, tabbed } from '../workshop.js';

export const id = 'gallery-lit-frame',
  name = 'Gallery-lit frame',
  about = 'Aim the spotlight';
export const use =
  'Sweep the light across the framed print. Change its temperature to compare the same details.';
export const keys = [['Keyboard', 'Move the slider with the arrow keys.']];
const modes = ['Warm', 'Cool', 'Rose'];
export const settings = (t) => [select(t, 'mode', 'Light', 'warm', modes, 'Choose the starting light.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#gallery-lit-frame');
mount(demo, pictures, demo.dataset);
demo.addEventListener('gallerylitframechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'gallerylitframechange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const paper = photo(pictures[2]),
    stage = div('st-cut gallery', paper),
    note = code(''),
    spot = rail('Light position', 36, 100, (v) => aimLight(v, true));
  function aimLight(v, send) {
    stage.style.setProperty('--x', v + '%');
    stage.style.setProperty('--shadow', (50 - v) / 4 + 'px');
    spot.value = v;
    note.textContent = v + '%';
    if (send) emit({ light: modes[index], position: v });
  }
  function tint(i) {
    index = i;
    stage.style.setProperty('--light', ['#ffd6a1', '#bdd6ff', '#ffc2c4'][i]);
    aimLight(+spot.value, true);
  }
  function sweep(e) {
    const r = stage.getBoundingClientRect();
    aimLight(clamp(Math.round(((e.clientX - r.left) / r.width) * 100), 0, 100), true);
  }
  stage.onpointerdown = (e) => {
    stage.setPointerCapture(e.pointerId);
    sweep(e);
  };
  stage.onpointermove = (e) => {
    if (e.pointerType === 'mouse' || stage.hasPointerCapture(e.pointerId)) sweep(e);
  };
  host.replaceChildren(stage, tabbed('Light', modes, index, tint), row(label('Spotlight'), note), spot);
  tint(index);
  return { destroy: dispose };
}
