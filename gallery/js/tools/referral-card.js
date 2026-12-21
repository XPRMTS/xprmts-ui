import { copy } from '../../pieces/core.js';
import { key } from '../specimen.js';
import { studio, select, row, state } from '../studio.js';
import { captionField } from '../preview-field.js';
import { action as primary } from '../studio-action.js';
import { stat, meter } from '../workshop.js';

export const id = 'referral-card',
  name = 'Referral card',
  about = 'Invite friends';
export const use = 'Copy a sample invite. Try three referrals to unlock the selected reward.';
export const keys = [['Tab', 'Move to Referral link.'], ['Ctrl or Cmd + A, then Ctrl or Cmd + C', 'Select and copy the invite link.'], ['Space or Enter', 'Try a referral or copy the invite.']];
const modes = ['Paper', 'Proof', 'Print'];
export const settings = (t) => [select(t, 'mode', 'Reward', 'paper', modes, 'Choose the starting reward.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#referral-card');
mount(demo, [], demo.dataset);
demo.addEventListener('referralcardchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, number, dispose, onClose } = studio(host, id, 'referralcardchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const input = captionField('Referral link');
  onClose(() => input.api.destroy());
  input.input.readOnly = true;
  input.input.value = 'https://example.org/i/atelier-' + index;
  const note = state('Sample invite'),
    progress = meter(0),
    total = stat('');
  let n = 0;
  const action = primary(onClose, ['Copy invite', 'Copied', 'Select link'], async () => {
    const ok = await copy(input.input.value);
    if (!ok) input.input.select();
    action.say(ok ? 'Copied' : 'Select link');
    emit({ copied: ok });
  });
  const add = key('Try referral', 'Try referral', () => {
    n = (n + 1) % 4;
    paint();
    emit({ referrals: n });
  });
  function paint() {
    number(total, n + ' / 3');
    progress.set((n / 3) * 100);
    note.textContent = n === 3 ? 'Reward unlocked' : 3 - n + ' more for ' + modes[index];
  }
  host.replaceChildren(row(total, add), progress, note, input.root, action);
  paint();
  return { destroy: dispose };
}
