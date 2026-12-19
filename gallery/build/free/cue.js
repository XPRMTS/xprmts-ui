import { createPlayer, samples } from '../../js/cues.js';

const shared = Symbol.for('xpui.cues.player.v1');

export function soundButton(cue, name, render) {
  return (host) => {
    const element = host.getRootNode().host;
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Play ' + name.toLowerCase();
    const trace = document.createElement('span');
    trace.setAttribute('aria-hidden', 'true');
    const pcm = render(cue, 12000);
    const bars = Array.from({ length: 48 }, (_, i) => {
      const part = pcm.subarray((i * pcm.length) / 48, ((i + 1) * pcm.length) / 48);
      return part.reduce((max, value) => Math.max(max, Math.abs(value)), 0);
    });
    const peak = Math.max(...bars);
    for (const value of bars) {
      const bar = document.createElement('i');
      bar.style.height = Math.max(6, Math.sqrt(value / peak) * 100) + '%';
      trace.append(bar);
    }
    const status = document.createElement('span');
    status.setAttribute('role', 'status');
    button.append(trace);
    host.append(button, status);
    let sweep;
    function play() {
      if (!host.isConnected) return false;
      const player = (document[shared] ??= createPlayer(() => true, render));
      const started = player.play(cue);
      status.textContent = started ? '' : 'Audio unavailable';
      sweep?.cancel();
      if (started && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        sweep = trace.animate([{ opacity: 0.35 }, { opacity: 1 }], {
          duration: Math.max(160, pcm.length / 12),
        });
      }
      host.dispatchEvent(new CustomEvent('cueplay', { bubbles: true, detail: { cue, started } }));
      return started;
    }
    button.onclick = element.play = play;
    return {
      destroy() {
        sweep?.cancel();
        delete element.play;
      },
    };
  };
}

export function waveform(classic) {
  return (name, rate) =>
    ['open', 'close', 'tick'].includes(name) ? classic(name, rate) : samples(name, rate);
}
