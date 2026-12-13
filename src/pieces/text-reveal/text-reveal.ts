import { watchArrival, type Watching } from "../../behaviours/arrival.ts";
import { watchSeen } from "../../behaviours/seen.ts";
import { millisecondsOf } from "../../behaviours/springs.ts";
import { createMount } from "../../core/runtime/index.ts";
import { times } from "../../tokens/motion.ts";
import { mountButtons } from "../button/inside.ts";
import { impression, measure, STRIDE } from "./markup.ts";

export const defaults = {};
const LIMIT = 1400;

/** Mount on the words themselves, or mark several passages to read in order. */
export const mount = createMount(defaults, ({ root, motion, signal }) => {
  const page = root.ownerDocument;
  const view = page.defaultView ?? window;
  const still = view.matchMedia("print, (forced-colors: active)");
  const passages = [...root.querySelectorAll<HTMLElement>("[data-xpui-ink]")];
  if (!passages.length) passages.push(root);
  const words = root.querySelector<HTMLElement>(".xpui-text-reveal__page") ?? root;
  const again = root.querySelector<HTMLElement>(".xpui-text-reveal__again");
  const slider = root.querySelector<HTMLInputElement>(".xpui-text-reveal__transport input");
  const bands = [...root.querySelectorAll<HTMLElement>(".xpui-text-reveal__title > span > span")];
  const allowed = () => !signal.aborted && !motion.reduced && !still.matches;
  let arrival: Watching | undefined;
  let run: AbortController | undefined;
  let frame: number | undefined;
  /** The pass that is ready while the words wait below the screen, pressed. */
  let start: (() => void) | undefined;
  /** A new measure of waiting words, due on the next frame. */
  let remeasure: number | undefined;

  // The specimen uses the two real lines as shutters. No duplicate accessible text.
  function seek(value: number): void {
    if (!slider) return;
    root.style.setProperty("--xpui-text-position", String(value));
    slider.value = String(Math.round(value * 100));
    bands.forEach((band, index) => {
      const t = Math.max(0, Math.min(1, (value - index * 0.24) / 0.76));
      const offset = (1 - t) ** 2 * 136;
      band.style.transform = t === 1 ? "" : `translate(${(index ? -1 : 1) * offset / 5}%, ${offset}%)`;
    });
  }

  function finish(): void {
    seek(1);
    start = undefined;
    if (remeasure !== undefined) view.cancelAnimationFrame(remeasure);
    remeasure = undefined;
    run?.abort();
    run = undefined;
    if (frame !== undefined) view.cancelAnimationFrame(frame);
    frame = undefined;
  }

  /** Read every line before putting anything on the page. No frame while the words wait. */
  function prepare(replay: boolean): (() => void) | undefined {
    if (!root.isConnected) return;
    if (slider && bands.length) {
      const duration = millisecondsOf(view.getComputedStyle(root).getPropertyValue("--xpui-time-reveal")) ?? times.reveal;
      return () => {
        const begin = view.performance.now();
        const tick = (now: number) => {
          if (now - begin >= duration || !root.isConnected || !allowed()) return finish();
          seek((now - begin) / duration);
          frame = view.requestAnimationFrame(tick);
        };
        tick(begin);
      };
    }
    const type = passages.map(measure);
    const count = type.reduce((n, part) => n + part.lines.length, 0);
    if (!count || type.some(({ width, height, em }) => !width || !height || !em)) return;
    const style = view.getComputedStyle(root);
    const pace = millisecondsOf(style.getPropertyValue("--xpui-time-reveal")) ?? times.reveal;
    const duration = Math.min(LIMIT, pace * (count + 1) / 4);
    const lift = replay ? Math.min(duration / 4, pace * times.tint / times.reveal) : 0;
    const length = 1 + (count - 1) * STRIDE;
    const life = new AbortController();
    run = life;
    const sizes = new Map<Element, DOMRectReadOnly>();
    const resize = new view.ResizeObserver((entries) => {
      if (life.signal.aborted) return;
      for (const { target, contentRect } of entries) {
        const old = sizes.get(target);
        sizes.set(target, contentRect);
        const part = type.find(({ text }) => text === target);
        if ((old && (contentRect.width !== old.width || contentRect.height !== old.height))
          || (part && (part.width !== part.text.offsetWidth || part.height !== part.text.offsetHeight))) return changed();
      }
    });
    let first = 0;
    const plates = type.map((part) => {
      const start = first * STRIDE;
      first += part.lines.length;
      resize.observe(part.text);
      // Non-replaced inline elements have no ResizeObserver box of their own.
      if (part.inline && part.text.parentElement) resize.observe(part.text.parentElement);
      return { start, ...impression(part) };
    });
    life.signal.addEventListener("abort", () => {
      resize.disconnect();
      for (const plate of plates) plate.remove();
    });
    words.addEventListener("selectstart", finish, { signal: life.signal });
    let began: number;
    function draw(now: number): void {
      if (life.signal.aborted) return;
      const elapsed = Math.max(0, now - began);
      if (elapsed >= duration) return finish();
      const remaining = lift ? Math.max(0, 1 - elapsed / lift) : 0;
      const line = Math.max(0, elapsed - lift) * length / (duration - lift);
      for (const plate of plates) plate.draw(line - plate.start, remaining);
      frame = view.requestAnimationFrame(draw);
    }
    return () => {
      watchSeen(words, life.signal, (seen) => {
        if (!seen && !life.signal.aborted) finish();
      });
      began = view.performance.now();
      draw(began);
    };
  }

  /**
   * A new width during a pass ends it. While the words wait, they are measured again on the next frame and keep waiting: this
   * runs inside the ResizeObserver's own report, and a target first observed there would miss its first report (the browser
   * throws "ResizeObserver loop completed with undelivered notifications").
   */
  function changed(): void {
    if (start === undefined) return finish();
    remeasure ??= view.requestAnimationFrame(measureAgain);
  }

  function measureAgain(): void {
    remeasure = undefined;
    if (start === undefined) return;
    finish();
    start = prepare(false);
  }

  /** A second press during the pass lets it continue at its own speed. */
  function play(): void {
    if (!allowed() || frame !== undefined) return;
    // Words that arrive before their new measure is due are measured now.
    if (remeasure !== undefined) {
      view.cancelAnimationFrame(remeasure);
      measureAgain();
    }
    const begin = start ?? prepare(true);
    arrival?.release(words);
    start = undefined;
    begin?.();
  }

  function settings(): void {
    if (!allowed()) finish();
    if (again) root.toggleAttribute("data-xpui-replay", allowed());
  }
  signal.addEventListener("abort", settings);
  still.addEventListener("change", settings, { signal });
  motion.onChange(settings);
  view.addEventListener("beforeprint", finish, { signal });

  // When is the kit's: only words wholly below the screen wait, pressed, and the pass starts as they come in.
  // Words in view, above or beside the screen when it mounts are left as written.
  if (allowed()) {
    arrival = watchArrival(view as Window & typeof globalThis, signal, {
      motion,
      wait: () => {
        if (allowed()) start = prepare(false);
      },
      arrive: play,
      now: finish,
    });
    arrival.watch(words);
  }
  slider?.addEventListener("input", () => {
    if (!allowed()) return;
    const position = slider.valueAsNumber / 100;
    arrival?.release(words);
    finish();
    seek(position);
  }, { signal });
  if (again) {
    mountButtons(root, signal);
    again.addEventListener("click", play, { signal });
    settings();
  }
  return { play, finish };
});
