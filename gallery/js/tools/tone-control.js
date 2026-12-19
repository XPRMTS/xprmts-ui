import { studio, select, state, head, panel, reveal } from '../studio.js';
import { heading, tabbed } from '../workshop.js';

export const id = 'tone-control',
  name = 'Tone control',
  about = 'Tune a reply';
export const use = 'Compare three tones for the same pickup confirmation.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Warm', 'Direct', 'Formal'];
export const settings = (t) => [select(t, 'mode', 'Tone', 'warm', modes, 'Choose the starting tone.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#tone-control');
mount(demo, [], demo.dataset);
demo.addEventListener('tonecontrolchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'tonecontrolchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const draft = head(''),
    level = state('');
  function show(i, send) {
    const current = modes[i];
    draft.textContent =
      options[current.toLowerCase()] ??
      [
        'Your print is ready. Come by anytime!',
        'Pick up your print today.',
        'Your print is available for collection.',
      ][i];
    level.textContent =
      draft.textContent.trim().split(/\s+/).length + ' words · ' + draft.textContent.length + ' characters';
    if (send) reveal(draft);
    if (send) emit({ selection: current, index: i, text: draft.textContent });
  }
  const tabs = tabbed('Tone', modes, index, (i) => show(i, true));
  host.replaceChildren(heading(options.title ?? 'Pickup note', 'Draft'), panel(draft), level, tabs);
  show(index, false);
  return { destroy: dispose };
}
