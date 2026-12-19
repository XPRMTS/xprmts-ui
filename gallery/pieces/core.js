export const still = matchMedia('(prefers-reduced-motion: reduce)');
export const touch = matchMedia('(hover: none)');
export const params = new URLSearchParams(location.search);
export const COUNT = Number(params.get('count')) || 5;
export const pace = { v: 1 }; // the page's speed: 1 is the kit's own
export const T = (ms) => ms / pace.v;
const live = new Set();
let raf = 0,
  last = 0;
function tick(t) {
  const dt = Math.min(0.06, Math.max(0.001, (t - last) / 1000));
  last = t;
  for (const f of [...live]) if (f(dt * pace.v, t, dt) === false) live.delete(f);
  raf = live.size ? requestAnimationFrame(tick) : 0;
}
export function run(f) {
  live.add(f);
  if (!raf) {
    last = performance.now();
    raf = requestAnimationFrame(tick);
  }
}
// critically damped, closed form: takes over from where it is, at the speed it has, and never bounces
export class Spring {
  constructor(x = 0, w = 18) {
    this.x = this.to = x;
    this.v = 0;
    this.w = w;
  }
  step(dt) {
    if (still.matches) {
      this.set(this.to);
      return false;
    }
    const w = this.w,
      d = this.x - this.to,
      e = Math.exp(-w * dt),
      c = this.v + w * d;
    this.x = this.to + (d + c * dt) * e;
    this.v = (this.v - w * c * dt) * e;
    if (Math.abs(this.x - this.to) < 0.0015 * Math.max(1, Math.abs(this.to)) && Math.abs(this.v) < 0.02) {
      this.set(this.to);
      return false;
    }
    return true;
  }
  set(x) {
    this.x = this.to = x;
    this.v = 0;
  }
}
// the kit's one sign for "needs attention" (family.md, 14:20): the whole block with the mark cut out of it
export const sign =
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M4 0h8a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H4a4 4 0 0 1-4-4V4a4 4 0 0 1 4-4z M7 3v6h2V3z M7 11v2h2v-2z"/></svg>';
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || (v === false && !k.startsWith('aria-'))) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v === true ? (k.startsWith('aria-') ? 'true' : '') : v);
  }
  el.append(...kids.flat(9).filter((k) => k != null && k !== false));
  return el;
}
const I = (d) =>
  `<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const icon = {
  search: I('<circle cx="9" cy="9" r="5.2"/><path d="m13 13 3.6 3.6"/>'),
  copy: I(
    '<rect x="7" y="7" width="9.5" height="9.5" rx="2.2"/><path d="M4.5 12.6A1.6 1.6 0 0 1 3.5 11V5.2a1.7 1.7 0 0 1 1.7-1.7H11a1.6 1.6 0 0 1 1.6 1"/>',
  ),
  open: I('<path d="M4.5 10h11M11 5.5l4.5 4.5-4.5 4.5"/>'),
  close: I('<path d="m5.5 5.5 9 9m0-9-9 9"/>'),
  back: I('<path d="M15.5 10h-11M9 5.5 4.5 10 9 14.5"/>'),
  check: I('<path d="m4.5 10.5 3.6 3.6 7.4-8"/>'),
  undo: I('<path d="M4.5 8.2h7a4 4 0 0 1 0 8H8M7.6 5 4.4 8.2l3.2 3.2"/>'),
};
// copy really writes the clipboard; the control itself says so
export async function copy(text, btn, word = 'Copied') {
  let ok = true;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    ok = false;
  }
  window.__copied = text;
  if (!btn) return ok;
  const slot = btn.querySelector('[data-say]') || btn,
    was = btn.dataset.was || (btn.dataset.was = slot.textContent);
  slot.textContent = ok ? word : 'Press Ctrl+C';
  btn.classList.add('said');
  clearTimeout(btn._t);
  btn._t = setTimeout(() => {
    slot.textContent = was;
    btn.classList.remove('said');
  }, 1400);
  return ok;
}
