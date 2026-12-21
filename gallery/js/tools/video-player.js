import { h } from '../../pieces/core.js';
import { choices, key } from '../specimen.js';
import { studio, select, row, pile } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { heading, player } from '../workshop.js';

export const id = 'video-player',
  name = 'Video player',
  about = 'Play a short';
export const use =
  'Play the built-in short or choose a local video for the native player. The file stays on this device.';
export const keys = [['Tab', 'Move to Playhead.'], ['Arrow keys', 'Move through the video.'], ['Space or Enter', 'Choose a chapter, play the video or open a file.']];
const modes = ['Drift', 'Orbit', 'Rings'];
export const settings = (t) => [select(t, 'mode', 'Chapter', 'drift', modes, 'Choose the starting chapter.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#video-player');
mount(demo, [], demo.dataset);
demo.addEventListener('videoplayerchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'videoplayerchange');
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
  const file = h('input', { type: 'file', accept: 'video/*', hidden: true }),
    screen = h('video', { controls: true, playsinline: true, hidden: true });
  const browse = key('Open video', 'Open video', () => {
    if (!screen.hidden) {
      reset();
      return;
    }
    file.click();
  });
  function reset() {
    screen.pause();
    if (screen.src) URL.revokeObjectURL(screen.src);
    screen.removeAttribute('src');
    screen.hidden = true;
    sample.hidden = false;
    browse.textContent = 'Open video';
    browse.setAttribute('aria-label', 'Open video');
  }
  file.onchange = () => {
    const f = file.files[0];
    if (!f) return;
    movie.play(false);
    playing = false;
    play.say('Play');
    screen.src = URL.createObjectURL(f);
    screen.hidden = false;
    sample.hidden = true;
    browse.textContent = 'Back to sample';
    browse.setAttribute('aria-label', 'Back to sample');
    file.value = '';
  };
  onClose(reset);
  const sample = pile(movie.surface, movie.track, play);
  host.replaceChildren(heading('Orbit', '00:12'), sample, screen, file, browse, chapters.row);
  screen.onloadedmetadata = () => {
    chapters.row.hidden = true;
  };
  screen.onerror = () => {
    if (!screen.hidden) reset();
  };
  browse.addEventListener('click', () => (chapters.row.hidden = false));
  movie.paint();
  return { destroy: dispose };
}
