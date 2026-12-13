import { watchSeen } from "../../behaviours/seen.ts";
import { watchSpeed, type Level } from "../../behaviours/speed.ts";
import { createMount } from "../../core/runtime/index.ts";
import { JUMPS_AT, jumpsFor, LOOP_MS, STRENGTH } from "./rate.ts";
import { pullStage } from "./stage.ts";
import { drawnRatio, tileFor, tileSide } from "./tile.ts";

/** `strength` is the layer's opacity. At its default the look's own `grain-opacity` stands. */
export const defaults = { strength: 0.05 };

/** What the stylesheet reads from the root: the drawn tile, its side, and a strength asked for. */
const TILE = "--xpui-film-grain-tile";
const SIDE = "--xpui-film-grain-size";
const STRENGTH_PROPERTY = "--xpui-film-grain-strength";

export type GrainState = "moving" | "still" | "paused" | "off";

export const mount = createMount(defaults, ({ root, options, motion, signal }) => {
  // a piece cloned from a template has no window until it is on a page: the script's page stands in
  const doc = root.ownerDocument.defaultView ? root.ownerDocument : document;
  const win = doc.defaultView!;
  const layer = root.querySelector<HTMLElement>(".xpui-film-grain__layer") ?? root.appendChild(Object.assign(doc.createElement("span"), { className: "xpui-film-grain__layer" }));
  const asksForLess = win.matchMedia("(prefers-reduced-data: reduce)");
  const forced = win.matchMedia("(forced-colors: active)");
  const connection = (win.navigator as { connection?: EventTarget & { saveData?: boolean } }).connection;

  const strength = Number.isFinite(options.strength) ? Math.min(STRENGTH.most, Math.max(STRENGTH.least, options.strength)) : defaults.strength;
  if (strength !== defaults.strength) root.style.setProperty(STRENGTH_PROPERTY, String(strength));

  /**
   * The tile that is shown: the page's pixel ratio, the ratio it was drawn at (never above 3), its side, and `hold`, which
   * aborts to let go of it.
   */
  let tile: { ratio: number; readonly drawn: number; readonly n: number; readonly hold: AbortController } | undefined;
  let loading: { readonly drawn: number; readonly life: AbortController } | undefined;
  /** A tile the browser could not make is tried once more. */
  let tried = false;
  /** The one Web Animation that moves the layer: the compositor runs it, so no script runs between jumps. */
  let animation: Animation | undefined;
  /** The level that animation was made for, and the animation that has been told to end with its loop so that the next level can begin. */
  let madeFor: Level = "full";
  let ending: Animation | undefined;
  /** The place the held frame stands in, while the guard says `still`: the layer's own transform, with no animation. */
  let holding = false;
  /** What the speed guard may time: open while the grain is to move, also while it is held still by the guard, so that the guard can bring it back. */
  let stopTiming: (() => void) | undefined;
  const speed = watchSpeed(root, signal, motion);
  /** Whether the animation is to run. A pause waits for the first frame, so this can change while one waits. */
  let wanted = false;
  let isSeen = true;
  let state: GrainState = "off";

  const ratioNow = (): number => win.devicePixelRatio || 1;
  const savesData = (): boolean => connection?.saveData === true || asksForLess.matches;
  /** A look whose `grain-motion` is `none`, as the studio's: the grain stands still there. */
  const holdsStill = (): boolean => win.getComputedStyle(root).getPropertyValue("--xpui-grain-motion").trim() === "none";

  /**
   * Pauses where it is. Never before the animation's first frame: WebKit counts the time of a pause that came while the animation
   * was still pending, and a resume then jumps ahead by that time. So it waits for `ready`, and does nothing if the grain was
   * wanted again by then.
   */
  function pause(): void {
    wanted = false;
    const held = animation;
    if (!held) return;
    if (!held.pending) held.pause();
    else void held.ready.then(() => animation === held && !wanted && held.pause(), () => {}); // cancelled: nothing to pause
  }

  /** Stands still, with nothing running. */
  function drop(): void {
    wanted = false;
    animation?.cancel();
    animation = undefined;
    ending = undefined;
    letGo();
    stopTiming?.();
    stopTiming = undefined;
  }

  /** The layer is back to where the stylesheet puts it. */
  function letGo(): void {
    if (holding) layer.style.removeProperty("transform");
    holding = false;
  }

  /** The jumps of a level on the tile that is shown. Every level has the same first one. */
  function jumpsOf(level: Level): { offset: number; transform: string; easing: string }[] {
    const { ratio: at, drawn: made, n } = tile!;
    const whole = (tilePixels: number): number => Math.round((tilePixels * at) / made) / at; // CSS px that are whole device pixels
    const count = JUMPS_AT[level];
    return jumpsFor(n, count).map(({ x, y }, i) => ({ offset: i / count, transform: `translate3d(${whole(x)}px, ${whole(y)}px, 0)`, easing: "steps(1, end)" }));
  }

  /** Begins the jumps of a level, or holds the first frame of them. Where the layer was left, in the first frame, it stays. */
  function begin(level: Level): void {
    const frames = jumpsOf(level);
    const before = animation;
    ending = undefined;
    madeFor = level;
    if (level === "still") {
      layer.style.setProperty("transform", frames[0]!.transform);
      holding = true;
      animation = undefined;
    } else {
      animation = layer.animate([...frames, { ...frames[0]!, offset: 1 }], { duration: LOOP_MS, iterations: Infinity });
      letGo();
    }
    before?.cancel(); // after the new one is there, in the same frame: the layer never stands anywhere in between
  }

  /**
   * A new level begins only where the loop ends. Every loop ends where it began, in the same place at every level, so the layer
   * does not move at the change: it is told to end with the loop it is in, and when it has, the next level goes on from the same
   * place. Never in the middle of a loop, and never by cutting the one that runs.
   */
  function leave(old: Animation): void {
    if (ending === old) return;
    ending = old;
    old.effect?.updateTiming({ iterations: Math.floor((Number(old.currentTime) || 0) / LOOP_MS) + 1, fill: "forwards" });
    old.finished.then(
      () => {
        if (signal.aborted || animation !== old || ending !== old) return;
        // it stands in its first frame: that place is kept as it is handed on
        layer.style.setProperty("transform", jumpsOf(madeFor)[0]!.transform);
        holding = true;
        old.cancel();
        animation = undefined;
        ending = undefined;
        settle();
      },
      () => {}, // cancelled: someone else has the layer now
    );
  }

  async function load(ratio: number): Promise<void> {
    const drawn = drawnRatio(ratio);
    loading?.life.abort();
    const life = new AbortController();
    loading = { drawn, life };
    const address = await tileFor(doc, ratio, AbortSignal.any([signal, life.signal]));
    if (life.signal.aborted || signal.aborted) return;
    loading = undefined;
    if (!address) {
      // the browser could not make the tile: once more, and after that the next event asks again
      if (!tried) {
        tried = true;
        void load(ratio);
      }
      return;
    }
    tried = false;
    const n = tileSide(ratio);
    root.style.setProperty(TILE, `url(${address})`);
    root.style.setProperty(SIDE, `${n / drawn}px`); // one tile is exactly n device pixels
    const before = tile;
    tile = { ratio, drawn, n, hold: life };
    before?.hold.abort(); // the tile that was shown is let go once the new one is in place, and nobody else holds it: it is revoked
    drop(); // the jumps are in whole device pixels of this tile
    settle();
  }

  function settle(): void {
    if (signal.aborted) return;
    if (savesData() || forced.matches) {
      // nothing is drawn, nothing is composited, and a page that never wants grain never makes the tile
      loading?.life.abort();
      loading = undefined;
      drop();
      root.removeAttribute("data-xpui-on");
      state = "off";
      return;
    }
    const ratio = ratioNow();
    const drawn = drawnRatio(ratio);
    if (tile?.drawn !== drawn) {
      if (loading?.drawn !== drawn) void load(ratio);
      if (!tile) return;
    } else if (tile.ratio !== ratio) {
      // the same tile at another ratio (above 3 it is stretched): the jumps are made again
      tile.ratio = ratio;
      drop();
    }
    root.setAttribute("data-xpui-on", "");
    if (motion.reduced || holdsStill()) {
      drop();
      state = "still";
      return;
    }
    if (!isSeen || doc.visibilityState === "hidden") {
      pause();
      stopTiming?.();
      stopTiming = undefined;
      state = "paused";
      return;
    }
    wanted = true;
    // the guard times frames while the grain is to move, whatever the level: at its plainest it is the only way back up
    stopTiming ??= speed.run();
    const level = speed.level;
    if (!animation) {
      if (level === "still" && holding) madeFor = level;
      else begin(level);
    } else if (level !== madeFor) leave(animation);
    else if (ending) {
      ending = undefined; // the level is the same again: the loop goes on
      animation.effect?.updateTiming({ iterations: Infinity, fill: "none" });
    }
    if (animation && animation.playState !== "running" && animation.playState !== "finished") animation.play();
    state = level === "still" ? "still" : "moving";
  }

  watchSeen(root, signal, (seen) => {
    isSeen = seen;
    settle();
  });
  motion.onChange(settle);
  speed.onChange(settle);
  doc.addEventListener("visibilitychange", settle, { signal });
  for (const query of [asksForLess, forced]) query.addEventListener("change", settle, { signal });
  connection?.addEventListener("change", settle, { signal });
  // a page that switches its look: the studio's says `grain-motion: none`, which holds the grain still, and the others let it move
  const looks = new MutationObserver(settle);
  for (const at of new Set<Node>([doc.documentElement, root.getRootNode()])) looks.observe(at, { attributeFilter: ["data-xpui-look"], subtree: true });
  // a new pixel ratio (zoom, another screen) needs a new tile, so that the grain stays one device pixel sharp
  let ratioQuery: MediaQueryList | undefined;
  const watchRatio = (): void => {
    ratioQuery?.removeEventListener("change", onRatio);
    ratioQuery = win.matchMedia(`(resolution: ${ratioNow()}dppx)`);
    ratioQuery.addEventListener("change", onRatio, { signal });
  };
  const onRatio = (): void => {
    watchRatio();
    settle();
  };
  watchRatio();

  const pull = root.getAttribute("data-xpui-covers") === "stage" ? pullStage({ root, motion, signal }) : undefined;

  signal.addEventListener("abort", () => {
    looks.disconnect();
    loading?.life.abort();
    tile?.hold.abort();
    tile = undefined;
    drop();
    root.removeAttribute("data-xpui-on");
    for (const property of [TILE, SIDE, STRENGTH_PROPERTY]) root.style.removeProperty(property);
    state = "off";
  });

  settle();
  return {
    /** `moving`, `still` (shown, and nothing moves: less motion, or a look that holds it still), `paused` (nobody sees it) or `off` (Save-Data, forced colors, or the tile is not drawn yet). */
    state: (): GrainState => state,
    /** On the start page's split stage: where the cut is, 0.15 to 0.85 of the width, as a pointer would pull it. Without a share it goes back to the middle. Anywhere else it does nothing. */
    pull: (share?: number): void => pull?.(share),
  };
});
