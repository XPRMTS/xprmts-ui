import { actionKey } from '../studio-action.js';
import { h } from '../../pieces/core.js';
import { key, mark, arrow, press } from '../specimen.js';
import { sampleVideo, releaseVideo } from '../clip-samples.js';
import { render, timecode } from '../film-frames.js';

export const id = 'film-strip-with-color-barcode',
  name = 'Film strip with color barcode',
  about = 'Scrub by color';
export const use =
  'Drag the playhead or tap a color to find that moment. Each stripe samples one frame. Open a video to sample it on this device. The counter uses a 24 fps timeline. Playback is silent.';
export const keys = [
  ['Arrow keys', 'Move one frame'],
  ['Home and End', 'Go to the first or last frame'],
  ['Space', 'Play or pause the strip'],
];
export const settings = (t) => [
  t.E(
    'view',
    'Timeline',
    'both',
    [
      ['both', 'Both'],
      ['film', 'Film'],
      ['color', 'Color'],
    ],
    'Show the frames, their colors or both.',
  ),
  t.B('loop', 'Loop', true, 'Restart at the beginning when the clip ends.'),
];
export const variants = [
  ['First light', { start: 7, view: 'film' }],
  ['Midday', { start: 48, view: 'color' }],
  ['Last light', { start: 75, loop: false }],
];
export const connect = `const strip = document.querySelector('#film-strip-with-color-barcode');
mount(strip, [], strip.dataset);
strip.addEventListener('scrub', e => {
  const {frame, seconds} = e.detail;
  showFrame(frame, seconds);
});`;
const total = 96;
const count = 8;
const frameAt = (fraction, length = total) => Math.round(Math.max(0, Math.min(1, fraction)) * (length - 1));
function paintStrip(frames, colors) {
  // Capture a narrow column per frame, including the sky and foreground.
  // No frame reads or changes to the strip while playing.
  const strip = colors.getContext('2d');
  const tiny = h('canvas', { width: 40, height: 30 });
  for (let i = 0; i < total; i++) {
    render(tiny, i / total);
    strip.drawImage(tiny, 17, 0, 6, 30, i, 0, 1, 12);
  }
  frames.forEach((canvas, i) => render(canvas, frameAt((i + 0.5) / count) / total));
}
const playIcon = 'M7 5l12 7-12 7z',
  pauseIcon = 'M8 5v14M16 5v14';
export function mount(host, _pictures, options = {}) {
  host.classList.add('xpui-film');
  host.dataset.view = options.view || 'both';
  let at = options.start ?? 29,
    raf = 0,
    playing = false;
  let clip, request, url;
  const video = h('video', { playsinline: true, hidden: true, class: 'xpui-film-screen' });
  video.muted = true;
  video.loop = String(options.loop) !== 'false';
  const clock = h('span', { class: 'xpui-film-time' });
  const work = h('canvas', {
    class: 'xpui-film-screen',
    width: 864,
    height: 648,
    role: 'img',
    'aria-label': 'A sun rises and sinks behind rolling contours.',
  });
  const colors = h('canvas', { class: 'xpui-film-colors', width: total, height: 12, 'aria-hidden': true });
  const frames = Array.from({ length: count }, () =>
    h('canvas', { width: 144, height: 108, 'aria-hidden': true }),
  );
  const film = h('div', { class: 'xpui-film-frames' }, frames);
  const slider = h('input', {
    type: 'range',
    min: 0,
    max: total - 1,
    step: 1,
    value: at,
    'aria-label': 'Frame',
  });
  const line = h('span', { class: 'xpui-film-cursor', 'aria-hidden': true });
  const still = h('canvas', { width: 192, height: 144 });
  const cue = h('span', { class: 'xpui-film-cue', 'aria-hidden': true }, still, h('span'));
  const bar = h('div', { class: 'xpui-film-bar' }, film, colors, line, slider, cue);
  let hovered;
  slider.onpointermove = (e) => {
    if (e.pointerType !== 'mouse' || e.buttons) return;
    const r = slider.getBoundingClientRect();
    const frame = frameAt((e.clientX - r.left) / r.width, clip?.frames);
    if (hovered === frame) return;
    hovered = frame;
    const progress = frame / Math.max(1, (clip?.frames ?? total) - 1);
    bar.style.setProperty('--hover', 100 * progress + '%');
    bar.toggleAttribute('data-hover', true);
    if (clip) {
      const sample = clip.stills[frameAt(progress, clip.stills.length)];
      still.width = sample.width;
      still.height = sample.height;
      still.getContext('2d').drawImage(sample, 0, 0);
    } else render(still, frame / total);
    cue.lastChild.textContent = timecode(frame / 24);
  };
  slider.onpointerdown = slider.onpointerleave = () => {
    hovered = null;
    bar.removeAttribute('data-hover');
  };
  const previous = arrow('Previous frame', -1, () => seek(at - 1));
  const next = arrow('Next frame', 1, () => seek(at + 1));
  const play = actionKey('Play', mark(playIcon), toggle, { icon: 'only' });
  const file = h('input', { hidden: true, type: 'file', accept: 'video/*', 'aria-label': 'Video file' });
  const open = key('Open video', [mark('M3 6h11v12H3zM14 10l7-4v12l-7-4'), 'Open video'], () => file.click());
  open.title = 'Open a video on this device';
  const status = h('span', { class: 'sample-label', role: 'status', hidden: true });
  const loop = key(
    'Loop',
    [mark('M4 10V8a3 3 0 0 1 3-3h13l-3-3m3 3-3 3M20 14v2a3 3 0 0 1-3 3H4l3-3m-3 3 3 3'), 'Loop'],
    () => {
      video.loop = !video.loop;
      press(loop, video.loop);
    },
  );
  press(loop, video.loop);
  const actions = h('div', { class: 'xpui-tool-row xpui-film-actions' }, open, loop);
  const controls = h('div', { class: 'xpui-tool-row' }, previous, play, next, clock);
  host.replaceChildren(work, video, bar, controls, actions, file, status);
  file.onchange = async () => {
    const videoFile = file.files[0];
    if (!videoFile) return;
    stop();
    file.value = '';
    request?.abort();
    request = new AbortController();
    const { signal } = request;
    const src = URL.createObjectURL(videoFile);
    status.hidden = false;
    status.textContent = 'Opening video…';
    try {
      const result = await sampleVideo(
        src,
        signal,
        (n, size) => (status.textContent = 'Sampling ' + n + ' of ' + size),
      );
      if (signal.aborted) return;
      stop();
      if (url) URL.revokeObjectURL(url);
      url = src;
      clip = result;
      video.src = src;
      video.setAttribute('aria-label', videoFile.name);
      video.hidden = false;
      work.hidden = true;
      slider.max = clip.frames - 1;
      const { stills } = clip;
      colors.width = stills.length;
      stills.forEach((small, i) => colors.getContext('2d').drawImage(small, i, 0, 1, colors.height));
      frames.forEach((frame, i) => {
        const source = stills[frameAt((i + 0.5) / count, stills.length)];
        const scale = Math.max(frame.width / source.width, frame.height / source.height);
        const w = source.width * scale,
          h = source.height * scale;
        frame.getContext('2d').drawImage(source, (frame.width - w) / 2, (frame.height - h) / 2, w, h);
      });
      status.hidden = true;
      draw(0);
    } catch {
      if (!signal.aborted) status.textContent = 'Try another video. This file could not open.';
    } finally {
      if (src !== url) URL.revokeObjectURL(src);
    }
  };
  paintStrip(frames, colors);

  function draw(n, emit = true) {
    const length = clip?.frames ?? total;
    at = Math.max(0, Math.min(length - 1, n));
    if (!clip) render(work, at / total);
    else if (!playing) video.currentTime = at / 24;
    slider.value = at;
    previous.disabled = at === 0;
    next.disabled = at === length - 1;
    clock.textContent = timecode(at / 24);
    slider.setAttribute('aria-valuetext', 'Frame ' + (at + 1) + ' of ' + length);
    bar.style.setProperty('--at', (100 * at) / Math.max(1, length - 1) + '%');
    if (emit)
      host.dispatchEvent(
        new CustomEvent('scrub', { bubbles: true, detail: { frame: at, seconds: at / 24 } }),
      );
  }
  function stop() {
    cancelAnimationFrame(raf);
    if (clip) video.pause();
    playing = false;
    host.removeAttribute('data-playing');
    play.setAttribute('aria-label', 'Play');
    play.say(mark(playIcon));
  }
  function toggle() {
    if (playing) {
      stop();
      return;
    }
    if (at === (clip?.frames ?? total) - 1) draw(0);
    playing = true;
    host.toggleAttribute('data-playing', true);
    play.setAttribute('aria-label', 'Pause');
    play.say(mark(pauseIcon));
    if (clip)
      video.play().catch(() => {
        if (playing) {
          stop();
          status.hidden = false;
          status.textContent = 'This video could not play.';
        }
      });
    const start = performance.now(),
      begin = at;
    function step(now) {
      if (!playing) return;
      if (clip) {
        const frame = Math.min(clip.frames - 1, Math.floor(video.currentTime * 24));
        if (frame !== at) draw(frame);
        if (video.ended) {
          stop();
          return;
        }
        raf = requestAnimationFrame(step);
        return;
      }
      const tick = begin + Math.floor(Math.max(0, now - start) * 0.024);
      if (tick >= total && !video.loop) {
        draw(total - 1);
        stop();
        return;
      }
      if (tick % total !== at) draw(tick % total);
      raf = requestAnimationFrame(step);
    }
    raf = requestAnimationFrame(step);
  }
  function seek(n) {
    if (playing) stop();
    draw(n);
  }
  slider.oninput = () => seek(Number(slider.value));
  slider.onkeydown = (e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) toggle();
    }
  };
  function away() {
    if (document.hidden) stop();
  }
  const watch = new IntersectionObserver((entries) => {
    if (!entries[0].isIntersecting && playing) stop();
  });
  watch.observe(host);
  document.addEventListener('visibilitychange', away);
  draw(at, false);
  return {
    destroy() {
      play.destroy();
      stop();
      watch.disconnect();
      document.removeEventListener('visibilitychange', away);
      request?.abort();
      if (url) {
        releaseVideo(video);
        URL.revokeObjectURL(url);
      }
    },
  };
}
