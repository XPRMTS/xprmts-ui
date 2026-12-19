import { choices } from '../specimen.js';
import { studio, select, row } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { player } from '../workshop.js';

export const id = 'video-chapters',
  name = 'Video chapters',
  about = 'Seek by chapter';
export const use = 'Jump between three scenes of an original short. Press Play or scrub the timeline.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Drift', 'Orbit', 'Rings'];
export const settings = (t) => [select(t, 'mode', 'Chapter', 'drift', modes, 'Choose the starting chapter.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#video-chapters');
mount(demo, [], demo.dataset);
demo.addEventListener('videochapterschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'videochapterschange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  let playing = false;
  const play = primary(onClose, ['Play', 'Pause', 'Replay'], () => {
    playing = !playing;
    movie.play(playing);
    play.say(playing ? 'Pause' : 'Play');
    emit({ playing });
  });
  const chapters = choices('Chapter', modes, (i) => {
    movie.jump(i * 4);
    emit({ chapter: modes[i] });
  });
  const movie = player(host, onClose, index, (i, end) => {
    chapters.show(i);
    if (end) {
      playing = false;
      play.say('Replay');
    }
  });
  host.replaceChildren(movie.surface, chapters.row, movie.track, play);
  movie.paint();
  return { destroy: dispose };
}
