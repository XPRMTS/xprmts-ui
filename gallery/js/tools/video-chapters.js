import { accepts, video_chapters as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { choices } from '../specimen.js';
import { studio, select, row } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { player } from '../workshop.js';

export const id = 'video-chapters',
  name = 'Video chapters',
  about = 'Seek by chapter';
export const use = 'Jump between three scenes of an original short. Press Play or scrub the timeline.';
export const keys = [['Tab', 'Move to Playhead.'], ['Arrow keys', 'Seek within the video.'], ['Space or Enter', 'Jump to a chapter or control playback.']];
const defaultModes = ['Drift', 'Orbit', 'Rings'];
export const settings = (t) => [
  select(t, 'mode', 'Chapter', 'drift', defaultModes, 'Choose the starting chapter.'),
];
export const variants = defaultModes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#video-chapters');
mount(demo, [], demo.dataset);
demo.addEventListener('videochapterschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Choose a local video on the page. Give three chapter names and increasing whole seconds starting at zero.',
    );
  const modes = input ? input.labels : defaultModes;
  const { emit, dispose, onClose } = studio(host, id, 'videochapterschange');

  if (input) {
    const video = document.createElement('video');
    video.controls = true;
    video.playsInline = true;
    video.style.width = '100%';
    const file = document.createElement('input');
    file.type = 'file';
    file.accept = 'video/*';
    file.setAttribute('aria-label', 'Choose a local video');
    file.hidden = true;
    const choose = primary(onClose, ['Open video', 'Change video'], () => file.click());
    const status = document.createElement('div');
    status.setAttribute('role', 'status');
    status.className = 'st-sub';
    const tabs = choices('Chapter', modes, (i) => {
      if (!Number.isFinite(video.duration)) return;
      video.currentTime = input.seconds[i];
      tabs.show(i);
      emit({ chapter: modes[i], seconds: input.seconds[i] });
    });
    let url;
    function reset() {
      video.hidden = true;
      video.pause();
      video.removeAttribute('src');
      video.load();
      if (url) URL.revokeObjectURL(url);
      url = null;
      tabs.row.querySelectorAll('button').forEach((b) => (b.disabled = true));
      status.textContent = 'Choose a local video. The file stays here.';
    }
    reset();
    file.onchange = () => {
      const clip = file.files[0];
      if (!clip) return;
      reset();
      file.value = '';
      url = URL.createObjectURL(clip);
      video.src = url;
      status.textContent = 'Reading video…';
    };
    video.onloadedmetadata = () => {
      if (!Number.isFinite(video.duration) || input.seconds[2] >= video.duration) {
        status.textContent = 'Choose a longer video or adjust the chapter times.';
        return;
      }
      tabs.row.querySelectorAll('button').forEach((b) => (b.disabled = false));
      status.textContent = 'Ready';
      video.hidden = false;
      choose.say('Change video');
      tabs.show(0);
    };
    video.onerror = () => {
      if (url) status.textContent = 'Cannot read this video. Choose another file.';
    };
    video.ontimeupdate = () => tabs.show(input.seconds.filter((s) => s <= video.currentTime).length - 1);
    const times = document.createElement('div');
    times.style.cssText =
      'display:grid;grid-template-columns:repeat(3,1fr);text-align:center;font-variant-numeric:tabular-nums';
    times.className = 'st-sub';
    for (const s of input.seconds) {
      const t = document.createElement('span');
      t.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
      times.append(t);
    }
    host.replaceChildren(file, video, tabs.row, times, status, choose);
    onClose(() => {
      video.ontimeupdate = video.onerror = video.onloadedmetadata = file.onchange = null;
      reset();
    });
    return { destroy: dispose };
  }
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
