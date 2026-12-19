import { h, run, still } from '../../pieces/core.js';
import { studio, select, photo, row, code, state } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { div, meter } from '../workshop.js';

export const id = 'image-generation',
  name = 'Image generation',
  about = 'Follow a render';
export const use =
  'Replay a sample with existing artwork. Send agentimage with the prompt, progress and preview URL to show your own generation job.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Sketch', 'Color', 'Final'];
export const settings = (t) => [select(t, 'mode', 'Pass', 'sketch', modes, 'Choose the starting pass.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#image-generation');
mount(demo, pictures, demo.dataset);
demo.addEventListener('imagegenerationchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, number, dispose, onClose } = studio(host, id, 'imagegenerationchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const img = photo(pictures[3]),
    track = meter(0),
    status = state(''),
    amount = code('');
  let value = index * 50,
    active = false;
  const paint = () => {
    img.style.filter = 'blur(' + (100 - value) * 0.12 + 'px) saturate(' + value + '%)';
    status.textContent = value === 100 ? 'Final' : value < 50 ? 'Sketch' : 'Color';
    number(amount, Math.round(value) + '%');
    track.set(value);
    action.say(active ? 'Finish' : value === 100 ? 'Replay' : 'Generate');
  };
  function done() {
    value = 100;
    active = false;
    paint();
    emit({ complete: true });
  }
  let token = 0;
  const action = primary(onClose, ['Generate', 'Finish', 'Replay'], () => {
    if (active || still.matches) {
      done();
      return;
    }
    if (value === 100) value = 0;
    active = true;
    const k = ++token;
    paint();
    run((dt) => {
      if (!active || token !== k) return false;
      value += dt * 36;
      if (value >= 100) {
        done();
        return false;
      }
      paint();
    });
  });
  onClose(() => (active = false));
  const prompt = h('strong', {}, 'Sample · ' + pictures[3].title);
  function update({ detail }) {
    token++;
    active = false;
    action.hidden = true;
    prompt.textContent = detail.prompt || 'Image generation';
    value = Math.min(100, Math.max(0, Number(detail.progress) || 0));
    track.set(value);
    number(amount, Math.round(value) + '%');
    if (detail.src) {
      img.style.filter = 'none';
      img.alt = detail.alt || prompt.textContent;
      img.src = detail.src;
      img.hidden = false;
    } else if (detail.start || !img.dataset.preview) img.hidden = true;
    img.dataset.preview = 'true';
    status.textContent = detail.error ? 'Failed' : value === 100 ? 'Final' : 'Rendering';
    if (value === 100 || detail.error)
      emit({ complete: !detail.error, src: detail.src, error: detail.error });
  }
  host.addEventListener('agentimage', update);
  onClose(() => host.removeEventListener('agentimage', update));
  host.replaceChildren(prompt, div('st-cut render', img), row(status, amount), track, action);
  paint();
  return { destroy: dispose };
}
