import { createSprings } from "../../behaviours/springs.ts";
import { onTouch } from "../../behaviours/touch.ts";
import { createMount } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";
import { mount as mountNumber } from "../rolling-number/rolling-number.ts";
import { lengthsOf } from "./lengths.ts";
import type { Trend } from "./markup.ts";

export const defaults = {};

/**
 * A number with its name and how it changed, all at the left edge. Pointing at it, the keyboard being on it, or a tap puts the
 * earlier value beside the number, whole and eased in over a few pixels, and the present bar takes the accent. Two bars of true length
 * stand under the words at rest, in grey. Nothing else moves, and nothing covers anything.
 */
export const mount = createMount(defaults, ({ root, motion, signal }) => {
  const find = <Part extends HTMLElement>(name: string): Part => root.querySelector<Part>(`.xpui-stat-card__${name}`)!;
  const press = find<HTMLButtonElement>("press");
  const [words, change, earlierNumber, earlierDate] = ["words", "change", "earlier-number", "earlier-date"].map(find) as [HTMLElement, HTMLElement, HTMLElement, HTMLElement];
  const digits = mountNumber(root.querySelector<HTMLElement>(".xpui-rolling-number")!);

  const bars = find("bars");

  let isNear = false;
  let isPinned = false;
  let isHinted = false;
  const room = createSprings({ root, motion, signal }, { open: 0 }, ({ open }) => {
    if (open === 0) root.style.removeProperty("--xpui-stat-card-open");
    else root.style.setProperty("--xpui-stat-card-open", String(open));
  });
  /** The earlier value comes over 12px and the accent comes with it: the movement ends when under half a pixel is left. */
  function settle(): void {
    const wanted = isNear || isPinned || isHinted;
    room.to({ open: wanted ? 1 : 0 }, springs.touch, { open: Math.max(12, root.clientWidth || 256) });
  }
  onTouch(press, signal, {
    near(on) {
      isNear = on;
      settle();
    },
  });
  press.addEventListener(
    "click",
    () => {
      isPinned = !isPinned;
      press.setAttribute("aria-pressed", String(isPinned));
      settle();
    },
    { signal },
  );
  signal.addEventListener("abort", () => {
    root.style.removeProperty("--xpui-stat-card-open");
  });

  return {
    /** Rolls to a new number, as you have written it, with how it changed in words. `earlier` is the value it stands beside. */
    set(number: string | number, how?: string, options: { readonly trend?: Trend; readonly earlier?: { readonly number: string; readonly date: string } } = {}): void {
      if (signal.aborted) return;
      digits.set(number);
      if (how !== undefined) words.textContent = how;
      if (options.trend) change.setAttribute("data-xpui-trend", options.trend);
      if (options.earlier) {
        earlierNumber.textContent = options.earlier.number;
        earlierDate.textContent = options.earlier.date;
      }
      const length = lengthsOf(digits.value(), earlierNumber.textContent ?? "");
      bars.style.setProperty("--xpui-stat-card-now", String(length.now));
      bars.style.setProperty("--xpui-stat-card-was", String(length.was));
    },
    /** What it shows. */
    now: (): { number: string; change: string; earlier: string } => ({ number: digits.value(), change: words.textContent ?? "", earlier: `${earlierNumber.textContent}, ${earlierDate.textContent}` }),
    /** Shows the earlier value, or puts it away, as if the card were pointed at. */
    hint(on: boolean): void {
      isHinted = on;
      settle();
    },
  };
});
