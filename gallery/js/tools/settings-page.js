import { studio, select, row, code, head, state } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { toggles } from '../workshop.js';

export const id = 'settings-page',
  name = 'Settings page',
  about = 'Tune notifications';
export const use = 'Choose which updates to get. Save the changes for this preview.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Studio', 'Quiet', 'All'];
export const settings = (t) => [select(t, 'mode', 'Preset', 'studio', modes, 'Choose the starting preset.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#settings-page');
mount(demo, [], demo.dataset);
demo.addEventListener('settingspagechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'settingspagechange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const stored = options.preferences;
  if (stored !== undefined && !['orders', 'proofs', 'report'].every(key => typeof stored?.[key] === 'boolean'))
    throw TypeError('Provide boolean orders, proofs and report preferences.');
  let flags = stored ? [stored.orders, stored.proofs, stored.report] : [
      [true, true, false],
      [false, false, false],
      [true, true, true],
    ][index],
    saved = [...flags];
  const info = state(''),
    summary = code('');
  function render() {
    summary.textContent = flags.filter(Boolean).length + ' of 3';
    info.textContent = flags.some((v, i) => v !== saved[i])
      ? 'Unsaved changes'
      : stored ? 'Saved preferences' : modes[index] + ' preferences';
  }
  const controls = toggles(
    ['New orders', 'Proofs', 'Weekly report'],
    ['When a print sells', 'Ready to check', 'Sunday at 9 AM'],
    flags,
    (i, v, values) => {
      flags = values;
      render();
      save.say('Save changes');
    },
  );
  const save = primary(onClose, ['Save changes', 'Saved'], () => {
    saved = [...flags];
    save.say('Saved');
    info.textContent = 'Saved in this preview';
    emit({ orders: flags[0], proofs: flags[1], report: flags[2] });
  });
  render();
  host.replaceChildren(row(head('Alerts'), summary), controls, save, info);
  return { destroy: dispose };
}
