import { studio, select, head, state, reveal } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { div, label, printFrame, heading, tabbed, meter } from '../workshop.js';

export const id = 'game-menu',
  name = 'Game menu',
  about = 'Load a saved game';
export const use =
  'Choose a save slot to preview the scene and progress. Resume and exit simulate the game menu.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['A', 'B', 'C'];
export const settings = (t) => [select(t, 'mode', 'Slot', 'a', modes, 'Choose the starting slot.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#game-menu');
mount(demo, pictures, demo.dataset);
demo.addEventListener('gamemenuchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'gamemenuchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const scene = div('ws-scene'),
    caption = state('');
  let active = index;
  const play = primary(onClose, ['Resume', 'Save and exit'], () => {
    const open = scene.classList.toggle('loaded');
    play.say(open ? 'Save and exit' : 'Resume');
    caption.textContent = open ? 'Playing slot ' + modes[active] : 'Progress saved in ' + modes[active];
    emit({ slot: modes[active], playing: open });
  });
  function show(i, send) {
    const current = modes[i];
    active = i;
    scene.classList.remove('loaded');
    play.say('Resume');
    scene.replaceChildren(
      printFrame(pictures[i], label('SECTOR 0' + (i + 1)), head(['Red shift', 'Cold orbit', 'Solar sea'][i])),
      meter([24, 75, 50][i]),
    );
    caption.textContent = ['24% · 1h 14m', '75% · 6h 02m', '50% · 3h 42m'][i];
    if (send) reveal(scene);
    if (send) emit({ selection: current, index: i });
  }
  const tabs = tabbed('Slot', modes, index, (i) => show(i, true));
  host.replaceChildren(heading('Save slot', 'ORBIT'), tabs, scene, caption, play);
  show(index, false);
  return { destroy: dispose };
}
