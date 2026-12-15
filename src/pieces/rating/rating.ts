import { onReset, onReturn } from "../../behaviours/form-reset.ts";
import { createSprings } from "../../behaviours/springs.ts";
import { onTouch, SEEN_MS } from "../../behaviours/touch.ts";
import { createMount, isByKey } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";

export const defaults = {};

/** A preview changes only the drawing. The slider keeps the score until a press or the end of a slide. */
export const mount = createMount(defaults, (context) => {
  const { root, signal } = context;
  const input = root.querySelector<HTMLInputElement>(".xpui-rating__input");
  if (!input) return { preview() {} }; // the average is complete in its markup
  const steps = root.querySelector<HTMLElement>(".xpui-rating__steps")!;
  const step = Number(input.getAttribute("step")) === 1 ? 1 : 0.5;
  const numbers = [...root.querySelectorAll<HTMLElement>(".xpui-rating__score span")];
  const signs = [...root.querySelectorAll(".xpui-rating__sign")].map((sign) => ({
    empty: sign.querySelector<SVGPathElement>(".xpui-rating__empty")!,
    fire: sign.querySelector<SVGGElement>(".xpui-rating__fire")!,
    heart: sign.querySelector<SVGPathElement>(".xpui-rating__heart")!,
  }));

  // A whole flame is 16 by 20, a half 12 by 12. Both grow from the same foot.
  const travel = Object.fromEntries(signs.map((_, i) => [i, 16]));
  const lights = createSprings<string>(context, {}, (now) => {
    signs.forEach(({ empty, fire, heart }, i) => {
      const level = now[i]!;
      const lit = Math.min(1, level * 2);
      empty.style.opacity = String(Math.max(0, 1 - Math.max(0, level - 0.5) * 2));
      fire.style.opacity = String(lit * now.strength!);
      fire.style.transform = `scale(${(8 + 8 * level) / 16}, ${(4 + 16 * level) / 20})`;
      heart.style.opacity = String(now[`tip${i}`]!);
    });
  });

  let shown: HTMLElement | undefined;
  let last: Record<string, number> = {};
  function draw(score: number, pointing: boolean, first = false): void {
    const next: Record<string, number> = { strength: pointing ? 0.68 : 1 };
    const number = numbers[score / step];
    if (number === shown && next.strength === last.strength) return;
    signs.forEach((_, i) => {
      next[i] = Math.max(0, Math.min(1, score - i));
      next[`tip${i}`] = pointing && i === Math.ceil(score) - 1 ? 0.8 : 0;
    });
    if (first) lights.set(next);
    else {
      const changed = Object.entries(next).filter(([key, value]) => last[key] !== value);
      lights.to(Object.fromEntries(changed), pointing ? springs.touch : springs.turn, travel);
    }
    last = next;
    if (number !== shown && number) {
      if (shown) shown.style.opacity = "0";
      number.style.opacity = "1";
      shown = number;
    }
  }

  const preview = (score?: number): void => {
    if (signal.aborted) return;
    const over = score !== undefined && Number.isFinite(score) && !input.matches(":disabled");
    draw(over ? Math.min(5, Math.max(0, Math.round(score / step) * step)) : Number(input.value), over);
  };
  const restore = (): void => preview();
  const sync = (first = false): void => {
    const value = Number(input.value);
    const words = value ? `${value} of 5` : "No rating";
    if (input.getAttribute("aria-valuetext") !== words) input.setAttribute("aria-valuetext", words);
    draw(value, false, first);
  };
  const choose = (score: number): void => {
    if (input.matches(":disabled")) return;
    const value = Number(input.value);
    const next = score === value ? 0 : score;
    if (next !== value) {
      input.value = String(next);
      input.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    }
    if (!signal.aborted) input.focus({ preventScroll: true });
  };

  // The range owns the arrows, Home, End and accessible increments. Space clears the current score.
  input.addEventListener("input", () => sync(), { signal });
  input.addEventListener("change", () => sync(), { signal });
  input.addEventListener("focus", () => { if (isByKey(input)) restore(); }, { signal });
  input.addEventListener("keydown", (event) => {
    if (event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
    restore();
    if (event.key !== " " && event.key !== "Delete") return;
    event.preventDefault();
    if (!event.repeat) choose(0);
  }, { signal });
  onReset(root, signal, () => [input], () => sync());
  onReturn(root, signal, () => sync());

  // The browser does the hit testing. No box to measure, even if the page turns or changes size mid-slide.
  const at = (event: Event): number => Number((event.target as Element).getAttribute("data-xpui-score"));
  let under = 0;
  let down: { id: number; score: number } | undefined;
  let slid = -Infinity;
  steps.addEventListener("pointerover", (event) => {
    if (!event.isPrimary) return;
    under = at(event);
    if (under && event.pointerType !== "touch") preview(under);
  }, { signal });
  steps.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    slid = -Infinity;
    under = at(event);
    down = { id: event.pointerId, score: under };
  }, { signal });
  onTouch(steps, signal, {
    press: () => preview(under),
    drag: () => preview(under),
    release: (done) => { if (!done) restore(); },
  }, []);
  steps.addEventListener("pointerleave", () => { down = undefined; restore(); }, { signal });
  steps.addEventListener("pointercancel", () => { down = undefined; restore(); }, { signal });
  steps.addEventListener("mousedown", (event) => event.preventDefault(), { signal });
  // A slide between two different halves may have no click. A tap also works with a click alone.
  steps.addEventListener("pointerup", (event) => {
    if (down?.id !== event.pointerId) return;
    const score = at(event);
    const moved = score > 0 && score !== down.score;
    down = undefined;
    if (moved) {
      slid = event.timeStamp;
      choose(score);
    }
  }, { signal });
  steps.addEventListener("click", (event) => {
    const score = at(event);
    if (score && event.timeStamp - slid > SEEN_MS) choose(score);
    slid = -Infinity;
  }, { signal });

  sync(true);
  root.setAttribute("data-xpui-ready", "");
  signal.addEventListener("abort", () => {
    root.removeAttribute("data-xpui-ready");
    input.removeAttribute("aria-valuetext");
  });
  return { preview };
});
