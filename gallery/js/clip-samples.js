// Decode a small contact sheet locally. The player and the sampler have
// separate playheads. Seeking in the sampler never changes playback.
function wait(video, event, signal) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(error, 12000);
    function clean() {
      clearTimeout(timeout);
      video.removeEventListener(event, done);
      video.removeEventListener('error', error);
      signal.removeEventListener('abort', error);
    }
    function done() {
      clean();
      resolve();
    }
    function error() {
      clean();
      reject(Error('Cannot decode clip'));
    }
    if (signal.aborted) return error();
    video.addEventListener(event, done);
    video.addEventListener('error', error);
    signal.addEventListener('abort', error);
  });
}
export function releaseVideo(el) {
  el.pause();
  el.removeAttribute('src');
  el.load();
}
export async function sampleVideo(url, signal, onFrame) {
  const el = document.createElement('video');
  el.muted = true;
  el.playsInline = true;
  el.preload = 'auto';
  const stills = [];
  try {
    const ready = wait(el, 'loadeddata', signal);
    el.src = url;
    await ready;
    if (!Number.isFinite(el.duration) || !el.duration || !el.videoWidth) throw Error('Missing duration');
    const frames = Math.max(1, Math.ceil(el.duration * 24));
    const n = Math.min(48, frames);
    const ratio = el.videoWidth / el.videoHeight;
    for (let i = 0; i < n; i++) {
      if (signal.aborted) throw Error('Cancelled');
      if (i > 0) {
        const seek = wait(el, 'seeked', signal);
        el.currentTime = (i * el.duration) / n;
        await seek;
      }
      const small = document.createElement('canvas');
      small.width = Math.max(1, Math.round(160 * Math.min(1, ratio)));
      small.height = Math.max(1, Math.round(160 * Math.min(1, 1 / ratio)));
      small.getContext('2d').drawImage(el, 0, 0, small.width, small.height);
      stills.push(small);
      onFrame(i + 1, n);
    }
    return { stills, frames };
  } finally {
    releaseVideo(el);
  }
}
