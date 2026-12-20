import { accepts, patient_details as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { studio, select, stack, row, pile, hint, code, head, panel, reveal } from '../studio.js';
import { line, label, tile, tabbed } from '../workshop.js';

export const id = 'patient-details',
  name = 'Patient details',
  about = 'Patient card';
export const use = 'Switch between fictional records to check upcoming visits and preferred contact methods.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const defaultModes = ['Alex', 'Jess', 'Noor'];
export const settings = (t) => [
  select(t, 'mode', 'Profile', 'alex', defaultModes, 'Choose the starting profile.'),
];
export const variants = defaultModes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#patient-details');
mount(demo, [], demo.dataset);
demo.addEventListener('patientdetailschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Use three fictional aliases with ages, times, visit types and contact preferences. Keep private records out of downloads.',
    );
  const modes = input ? input.labels : defaultModes;
  const { emit, dispose } = studio(host, id, 'patientdetailschange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const page = pile();
  function show(i, send) {
    const current = modes[i];
    page.replaceChildren(
      line(
        tile(current[0]),
        stack(current + ' · ' + (input?.ages[i] ?? [32, 41, 28][i]) + ' years', 'Sample record'),
      ),
      panel(
        code('Next visit'),
        head(input?.times[i] ?? ['Mon 10:00', 'Tue 14:30', 'Fri 09:00'][i]),
        hint(input?.visits[i] ?? ['Intake', 'Follow-up', 'Check-in'][i]),
      ),
      row(hint('Contact'), label(input?.contact[i] ?? ['Phone', 'Email', 'Text'][i])),
    );
    if (send) reveal(page);
    if (send) emit({ selection: current, index: i });
  }
  const tabs = tabbed('Profile', modes, index, (i) => show(i, true));
  host.replaceChildren(tabs, page);
  show(index, false);
  return { destroy: dispose };
}
