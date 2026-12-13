/**
 * The grain's tile: one seamless square of two-sided grain (light specks that lift a dark ground, dark specks that sink a
 * light one), drawn once per pixel ratio and shared by every grain on the page. It is drawn in idle time, a few rows at a
 * time, so that no task is long, also at a pixel ratio of 3 on a slow phone.
 */

/** The tile's side in CSS px, before it is rounded to whole device pixels. */
const SIDE = 256;
/** Rows per slice: about half a millisecond at 768 px wide on a processor four times slower. */
const ROWS = 8;
/** A slice is given up after this long, whatever the browser says is left. */
const SLICE_MS = 4;
/** Dark specks are this much weaker than light ones, so that one tile is quiet on a light ground and keeps black black on a dark one. */
const DARK = 0.6;
/** What it takes to reach full strength, in standard deviations: every pixel is touched a little, the strong ones most. */
const RAMP = 2.2;

/** The same grain on every load. mulberry32. */
function random(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The most the tile is drawn sharper than: a ratio of 3 is a 768 px tile (2.4 MB). Above that (browser zoom of 300% or more, a
 * 4x screen) the same tile is stretched, a little softer, and its jumps are rounded to whole device pixels. Without a cap a
 * zoom of 500% would draw a 2560 px tile, 26 MB, in one go.
 */
export const MAX_RATIO = 3;

/** The pixel ratio the tile is drawn at. */
export const drawnRatio = (ratio: number): number => Math.min(MAX_RATIO, ratio);

/** The side of the tile in device pixels at a pixel ratio. */
export const tileSide = (ratio: number): number => Math.max(8, Math.round(SIDE * drawnRatio(ratio)));

/** Draws the tile, `n` device pixels on a side. A generator: each `yield` is a place to stop. */
function* draw(doc: Document, n: number, ratio: number): Generator<void, HTMLCanvasElement> {
  const next = random(7);
  let a = new Float32Array(n * n);
  let b = new Float32Array(n * n);
  for (let y = 0; y < n; y++) {
    for (let i = y * n, end = i + n; i < end; i++) a[i] = next() * 2 - 1;
    if (y % ROWS === ROWS - 1) yield;
  }
  // clumps about 1.3 CSS px wide: [1 2 1] passes along and then across, wrapping at the edges so the tile has no seam
  for (let pass = Math.max(1, Math.round(ratio)); pass > 0; pass--) {
    for (let y = 0; y < n; y++) {
      const row = y * n;
      for (let x = 0; x < n; x++) b[row + x] = (a[row + ((x + n - 1) % n)]! + 2 * a[row + x]! + a[row + ((x + 1) % n)]!) * 0.25;
      if (y % ROWS === ROWS - 1) yield;
    }
    for (let y = 0; y < n; y++) {
      const up = ((y + n - 1) % n) * n, row = y * n, down = ((y + 1) % n) * n;
      for (let x = 0; x < n; x++) a[row + x] = (b[up + x]! + 2 * b[row + x]! + b[down + x]!) * 0.25;
      if (y % ROWS === ROWS - 1) yield;
    }
  }
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i]! * a[i]!;
  yield;
  const spread = Math.sqrt(sum / a.length) || 1;
  b = new Float32Array(0); // not needed any more
  const canvas = doc.createElement("canvas");
  canvas.width = canvas.height = n;
  const pen = canvas.getContext("2d")!;
  const picture = pen.createImageData(n, n);
  const d = picture.data;
  for (let y = 0; y < n; y++) {
    for (let i = y * n, end = i + n; i < end; i++) {
      const g = a[i]! / spread; // about normal, with a spread of 1
      const o = i * 4;
      d[o] = d[o + 1] = d[o + 2] = g > 0 ? 255 : 0;
      d[o + 3] = Math.round(Math.min(1, Math.abs(g) / RAMP) * 255 * (g > 0 ? 1 : DARK));
    }
    if (y % ROWS === ROWS - 1) yield;
  }
  a = new Float32Array(0);
  for (let y = 0; y < n; y += ROWS * 4) {
    pen.putImageData(picture, 0, 0, 0, y, n, ROWS * 4);
    yield;
  }
  return canvas;
}

interface Job {
  /** The tile as an address for CSS, or nothing when everyone who wanted it has gone, or the browser could not make it. */
  readonly address: Promise<string | undefined>;
  users: number;
  /** Gives the drawing up, if it is not done. Whether it was given up. */
  stop(): boolean;
  /** Lets the address go: the tile is not held any more. */
  release(): void;
}

/** What is being drawn or is drawn, by window and side: a page with several grains, or with a grain drawn again, draws a tile once. */
const jobs = new WeakMap<object, Map<number, Job>>();

function start(window: Window, doc: Document, n: number, ratio: number, forget: () => void): Job {
  const steps = draw(doc, n, drawnRatio(ratio));
  const later = (go: (left?: IdleDeadline) => void): number =>
    window.requestIdleCallback ? window.requestIdleCallback(go, { timeout: 100 }) : window.setTimeout(() => go());
  const cancel = (handle: number): void => (window.cancelIdleCallback ? window.cancelIdleCallback(handle) : window.clearTimeout(handle));
  let handle = 0;
  let finished = false;
  let url: string | undefined;
  let stopped: (() => void) | undefined;
  const job: Job = {
    users: 0,
    stop() {
      if (finished) return false;
      cancel(handle);
      steps.return(undefined as never);
      stopped?.();
      return true;
    },
    release() {
      if (url) URL.revokeObjectURL(url);
      url = undefined;
    },
    address: new Promise<string | undefined>((resolve) => {
      stopped = () => resolve(undefined);
      const go = (left?: IdleDeadline): void => {
        const until = performance.now() + Math.min(SLICE_MS, left ? Math.max(1, left.timeRemaining()) : SLICE_MS);
        for (;;) {
          const step = steps.next();
          if (step.done) {
            finished = true;
            step.value.toBlob((blob) => {
              if (blob && job.users > 0) resolve((url = URL.createObjectURL(blob)));
              else {
                // nobody is left to want it, or the browser could not make it: the next one who asks draws it again
                forget();
                resolve(undefined);
              }
            }, "image/png");
            return;
          }
          if (performance.now() >= until) break;
        }
        handle = later(go);
      };
      handle = later(go);
    }),
  };
  return job;
}

/**
 * The tile for a pixel ratio, in idle time. Nothing, when `signal` aborts first and nobody else wants it: then it is not drawn
 * any further. A tile that is drawn is held until the last who asked for it lets go (their `signal` aborts): then its address
 * is revoked and the next one who asks draws it again. So a page that is zoomed through five ratios holds one tile, not five.
 */
export function tileFor(doc: Document, ratio: number, signal: AbortSignal): Promise<string | undefined> {
  if (signal.aborted) return Promise.resolve(undefined);
  const window = doc.defaultView!;
  const n = tileSide(ratio);
  const mine = jobs.get(window) ?? new Map<number, Job>();
  jobs.set(window, mine);
  let job = mine.get(n);
  if (!job) {
    const made: Job = start(window, doc, n, ratio, () => void (mine.get(n) === made && mine.delete(n)));
    job = made;
    mine.set(n, made);
  }
  const has = job;
  has.users++;
  signal.addEventListener("abort", () => {
    if (--has.users > 0) return;
    if (!has.stop()) has.release();
    if (mine.get(n) === has) mine.delete(n);
  });
  return has.address;
}
