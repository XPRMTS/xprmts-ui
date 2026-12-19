import { actionKey } from '../studio-action.js';
import { h, clamp } from '../../pieces/core.js';
import { key, mark } from '../specimen.js';
import { phrase, peaks, selection, cut, wave } from '../trim-sound.js';

export const id = 'audio-trim',
  name = 'Audio trim',
  about = 'Cut a clip';
export const use =
  'Drag the ends to trim. Drag the middle to slide the clip. Play the selection or save it as a WAV. Open a short recording to work on this device.';
export const keys = [
  ['Left and right', 'Move one edge by 0.01 seconds'],
  ['Shift + arrows', 'Move by a tenth of a second'],
  ['Home or End', 'Move to the limit'],
  ['Escape', 'Cancel a drag or stop playback'],
];
export const settings = (t) => [
  t.E(
    'part',
    'Section',
    'hook',
    [
      ['intro', 'Intro'],
      ['hook', 'Hook'],
      ['all', 'Full track'],
    ],
    'Start with this part selected.',
  ),
  t.B('repeat', 'Loop playback', false, 'Repeat the selection until you stop it.'),
];
export const variants = [
  ['Opening notes', { part: 'intro' }],
  ['Loop', { repeat: true }],
  ['Full take', { part: 'all' }],
];
export const connect = `const editor = document.querySelector('#audio-trim');
mount(editor, [], editor.dataset);
editor.addEventListener('trimchange', e => {
  const {start, end} = e.detail;
  setLoop(start, end);
});`;
const clock = (seconds) => {
  const n = Math.round(seconds * 100);
  return (
    Math.floor(n / 6000) +
    ':' +
    String(Math.floor(n / 100) % 60).padStart(2, '0') +
    '.' +
    String(n % 100).padStart(2, '0')
  );
};
let sample, levels;

export function mount(host, _pictures, options = {}) {
  host.classList.add('xpui-trim');
  const loop = String(options.repeat) === 'true';
  let track = (sample ??= phrase()),
    total = 8;
  let span = { intro: [0, 0.25], all: [0, 1] }[options.part] ?? [0.1875, 0.8125];
  let ctx,
    source,
    raf,
    drag,
    request = 0,
    destroyed = false;
  const title = h('strong', {}, 'After hours');
  const duration = h('span', { class: 'xpui-trim-length' });
  const file = h('input', { type: 'file', accept: 'audio/*', hidden: true });
  const load = key('Open audio', [mark('M12 15V4m-5 5 5-5 5 5M4 14v5h16v-5'), 'Open'], () => file.click());
  const first = h('span'),
    last = h('span');
  const bars = h('div', { class: 'xpui-trim-bars', 'aria-hidden': true });
  const bright = bars.cloneNode();
  bright.classList.add('xpui-trim-chosen');
  const playhead = h('i', { class: 'xpui-trim-needle', hidden: true });
  const edges = ['start', 'end'].map((edge) =>
    h('span', { role: 'slider', tabindex: 0, class: 'xpui-trim-edge', 'aria-label': 'Clip ' + edge }),
  );
  const windowEl = h('div', { class: 'xpui-trim-window' });
  const rail = h('div', { class: 'xpui-trim-rail' }, bars, windowEl, bright, edges, playhead);
  const trackpad = h('div', { class: 'xpui-trim-pad' }, rail);
  const play = key('Play selection', [], preview, 'xpui-trim-play');
  const reset = key('Select full track', mark('M4 10a8 8 0 1 1 2 8M4 4v6h6'), () => {
    stop();
    span = [0, 1];
    draw(true);
  });
  const save = actionKey('Save WAV', [mark('M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4'), 'Save WAV'], download, {
    done: 'Saved',
  });
  const error = h('span', { role: 'alert', hidden: true });
  const row = (cls, ...children) => h('div', { class: 'xpui-tool-row xpui-trim-' + cls }, children);
  host.replaceChildren(
    row('title', title, load),
    file,
    trackpad,
    row('time', first, duration, last),
    row('actions', play, reset, save),
    error,
  );

  function draw(emit = false) {
    const [a, b] = span;
    rail.style.setProperty('--start', 100 * a + '%');
    rail.style.setProperty('--end', 100 * b + '%');
    first.textContent = clock(a * total);
    last.textContent = clock(b * total);
    duration.textContent = ((b - a) * total).toFixed(2) + ' s';
    edges.forEach((edge, i) => {
      const min = i ? a + gap() : 0,
        max = i ? 1 : b - gap();
      edge.setAttribute('aria-valuemin', (min * total).toFixed(2));
      edge.setAttribute('aria-valuemax', (max * total).toFixed(2));
      edge.setAttribute('aria-valuenow', (span[i] * total).toFixed(2));
      edge.setAttribute('aria-valuetext', (span[i] * total).toFixed(2) + ' seconds');
    });
    reset.disabled = a === 0 && b === 1;
    if (emit)
      host.dispatchEvent(
        new CustomEvent('trimchange', { bubbles: true, detail: { start: a * total, end: b * total } }),
      );
  }
  // Handles sit outside the selection so even a tenth of a second can be cut.
  function gap() {
    return 0.1 / total;
  }
  function plot() {
    const data = track === sample ? (levels ??= peaks(track.channels, 80)) : peaks(track.channels, 80);
    bars.replaceChildren(
      ...data.map((level) => h('i', { style: 'height:' + Math.max(3, level * 100) + '%' })),
    );
    bright.replaceChildren(...Array.from(bars.children, (bar) => bar.cloneNode()));
    draw();
  }
  function problem(message = '') {
    error.hidden = !message;
    error.textContent = message;
  }
  function audio() {
    return (ctx ??= new AudioContext());
  }
  function playback(on) {
    play.setAttribute('aria-label', on ? 'Stop playback' : loop ? 'Loop selection' : 'Play selection');
    play.replaceChildren(
      mark(on ? 'M6 6h12v12H6z' : 'M6 4l13 8-13 8z'),
      on ? 'Stop' : loop ? 'Loop' : 'Play',
    );
    playhead.hidden = !on;
  }
  function stop() {
    request++;
    cancelAnimationFrame(raf);
    if (source) {
      source.onended = null;
      source.stop();
      source.disconnect();
      source = null;
    }
    playback(false);
  }
  async function preview() {
    if (source) {
      stop();
      return;
    }
    problem();
    const token = ++request;
    try {
      const ac = audio();
      await ac.resume();
      if (destroyed || request !== token) return;
      const clip = cut(track, span);
      const data = ac.createBuffer(clip.channels.length, clip.channels[0].length, clip.rate);
      clip.channels.forEach((channel, i) => data.copyToChannel(channel, i));
      const node = (source = ac.createBufferSource());
      node.buffer = data;
      node.loop = loop;
      node.connect(ac.destination);
      const began = ac.currentTime;
      node.onended = () => {
        if (source === node) stop();
      };
      node.start();
      playback(true);
      const tick = () => {
        const part = (ac.currentTime - began) / data.duration;
        const progress = loop ? part % 1 : Math.min(part, 1);
        playhead.style.left = (span[0] + progress * (span[1] - span[0])) * 100 + '%';
        raf = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      stop();
      problem('Playback unavailable. You can still save the clip.');
    }
  }
  function download() {
    const url = URL.createObjectURL(new Blob([wave(cut(track, span))], { type: 'audio/wav' }));
    h('a', { href: url, download: title.textContent.replace(/\.[^.]+$/, '') + '-clip.wav' }).click();
    save.motion.done();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  file.onchange = async () => {
    const input = file.files[0];
    file.value = '';
    if (!input) return;
    if (input.size > 12 * 1024 * 1024) {
      problem('Choose a file under 12 MB.');
      return;
    }
    stop();
    problem();
    load.disabled = true;
    load.setAttribute('aria-busy', 'true');
    try {
      const data = await audio().decodeAudioData(await input.arrayBuffer());
      if (destroyed) return;
      if (data.duration < 0.25 || data.duration > 120 || data.numberOfChannels > 2) {
        problem('Choose a mono or stereo clip between 0.25 and 120 seconds.');
        return;
      }
      stop();
      drag = null;
      track = {
        rate: data.sampleRate,
        channels: Array.from({ length: data.numberOfChannels }, (_, i) => data.getChannelData(i)),
      };
      title.textContent = title.title = input.name;
      total = data.duration;
      span = [0, 1];
      plot();
      draw(true);
    } catch {
      problem('Couldn’t read this recording. Try a WAV or MP3.');
    } finally {
      load.disabled = false;
      load.removeAttribute('aria-busy');
    }
  };
  trackpad.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0 || drag) return;
    const { left, width } = rail.getBoundingClientRect();
    const at = (e.clientX - left) / width;
    const [a, b] = span;
    const nearest = at < (a + b) / 2 ? 'start' : 'end';
    const edge = at > a + 4 / width && at < b - 4 / width ? 'range' : nearest;
    const outside = at < a - 22 / width || at > b + 22 / width;
    drag = {
      id: e.pointerId,
      span,
      edge,
      width,
      origin: e.clientX,
      value: outside ? at : edge === 'end' ? b : a,
    };
    trackpad.setPointerCapture(e.pointerId);
    trackpad.dataset.edit = edge;
    edges[edge === 'end' ? 1 : 0].focus({ preventScroll: true });
    stop();
    if (outside) trackpad.onpointermove(e);
  };
  trackpad.onpointermove = (e) => {
    if (drag?.id !== e.pointerId) return;
    span = selection(drag.span, drag.edge, drag.value + (e.clientX - drag.origin) / drag.width, gap());
    draw();
  };
  function release(cancel) {
    if (!drag) return;
    const { id, span: before } = drag;
    drag = null;
    delete trackpad.dataset.edit;
    if (trackpad.hasPointerCapture(id)) trackpad.releasePointerCapture(id);
    if (cancel) span = before;
    draw(!cancel);
  }
  trackpad.onpointerup = (e) => {
    if (e.pointerId === drag?.id) release(false);
  };
  trackpad.onlostpointercapture = (e) => {
    if (e.pointerId === drag?.id) release(true);
  };
  edges.forEach(
    (edge, i) =>
      (edge.onkeydown = (e) => {
        const by = (e.shiftKey ? 0.1 : 0.01) / total;
        const value = {
          ArrowLeft: span[i] - by,
          ArrowRight: span[i] + by,
          ArrowUp: span[i] + by,
          ArrowDown: span[i] - by,
          Home: 0,
          End: 1,
        }[e.key];
        if (value === undefined || drag) return;
        e.preventDefault();
        stop();
        span = selection(span, i ? 'end' : 'start', clamp(value, 0, 1), gap());
        draw(true);
      }),
  );
  const escape = (e) => {
    if (e.key === 'Escape' && (drag || source)) {
      e.stopPropagation();
      release(true);
      stop();
    }
  };
  host.addEventListener('keydown', escape);
  plot();
  playback(false);
  return {
    destroy() {
      save.destroy();
      destroyed = true;
      stop();
      ctx?.close();
      host.removeEventListener('keydown', escape);
    },
  };
}
