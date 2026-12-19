import { studio, select, row, pile, code, head, panel, state, reveal } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { label, tabbed } from '../workshop.js';

export const id = 'connect-a-domain',
  name = 'Connect a domain',
  about = 'Check a domain';
export const use = 'Compare prepared records with a simulated lookup. This example does not modify a domain.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['TXT', 'CNAME', 'A'];
export const settings = (t) => [select(t, 'mode', 'Record', 'txt', modes, 'Choose the starting record.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#connect-a-domain');
mount(demo, [], demo.dataset);
demo.addEventListener('connectadomainchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'connectadomainchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const before = ['studio.example · demo-17', 'www.example · studio.example', 'gallery.example · 192.0.2.1'],
    after = ['Verified', 'Alias confirmed', 'Address matched'],
    source = pile(),
    output = panel(),
    status = state('Ready');
  const conflicts = ['demo-03', 'old.example', '192.0.2.90'];
  let conflict = false;
  const retry = primary(onClose, ['Try a conflict', 'Apply sample fix'], () => {
    conflict = !conflict;
    done = conflict;
    draw();
    emit({
      item: modes[index],
      result: conflict ? 'Mismatch' : null,
      expected: before[index],
      observed: conflict ? conflicts[index] : null,
    });
  });
  let done = false;
  const action = primary(onClose, ['Check sample', 'Reset'], () => {
    done = !done;
    draw();
    emit({
      item: modes[index],
      result: done ? (conflict ? 'Mismatch' : after[index]) : null,
      expected: before[index],
      observed: done ? (conflict ? conflicts[index] : before[index].split(' · ')[1]) : null,
    });
  });
  const tabs = tabbed('Record', modes, index, (i) => {
    index = i;
    done = conflict = false;
    draw();
  });
  function draw() {
    source.replaceChildren(code('Expected'), label(before[index]));
    retry.say(conflict ? 'Apply sample fix' : 'Try a conflict');
    status.textContent = done ? (conflict ? 'Mismatch' : 'Complete') : 'Ready';
    output.hidden = !done;
    output.replaceChildren(
      code('Found · ' + (conflict ? conflicts[index] : before[index].split(' · ')[1])),
      head(conflict ? 'Check the ' + modes[index] + ' record' : after[index]),
    );
    action.say(done ? 'Reset' : 'Check sample');
    reveal(done ? output : source);
  }
  host.replaceChildren(row(code('Sample verification'), status), tabs, source, output, action, retry);
  draw();
  return { destroy: dispose };
}
