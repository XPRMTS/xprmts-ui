import { createSprings, type Springs } from "../../behaviours/springs.ts";
import type { PieceContext } from "../../core/runtime/index.ts";
import type { Spring } from "../../core/spring.ts";
import { springs } from "../../tokens/motion.ts";
import { copyOf } from "./copy.ts";

/** From the lower left corner of the message's place, in px. `up` is 0 as a part of the page, and 1 as a surface of its own. */
export interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly up: number;
}
const SIDES = ["x", "y", "w", "h", "up"] as const;
const PX = { x: 1, y: 1, w: 1, h: 1 };

/** One piece of surface: the toast itself at rest, or an element of the page on its way to it or back. */
export interface Sheet {
  readonly node: HTMLElement;
  /** The element it stands for. None: it is only the toast. */
  of: HTMLElement | undefined;
  goal: Box;
  bound: "toast" | "home";
  /** How far it still has to go, in px. */
  left(): number;
  now(): Box;
  put(box: Box): void;
  go(box: Box, spring?: Spring): void;
  /** It looks like this element, in the color of what that lies on. */
  wear(element: HTMLElement): void;
  remove(): void;
}

/** The color behind an element's words: its own, or that of what it lies on. */
function groundOf(element: Element): string {
  const { getComputedStyle } = element.ownerDocument.defaultView!;
  for (let at: Element | null = element; at; at = at.parentElement) {
    const { backgroundColor } = getComputedStyle(at);
    if (backgroundColor && backgroundColor !== "transparent" && !/[,/]\s*0\)$/.test(backgroundColor)) return backgroundColor;
  }
  return "var(--xpui-ground)";
}

/** The surfaces of a toast, each on its own springs. `moved` runs on every frame of each. */
export function createSheets({ root, motion, signal }: PieceContext<object>, layer: HTMLElement, moved: (sheet: Sheet, hasLanded: boolean) => void) {
  const all = new Set<Sheet>();
  // one ear for all of them, in toast.ts: a sheet comes and goes, and what listens to `motion` stays
  const quiet = { get reduced() { return motion.reduced; }, onChange() {} };

  /** Below the ones that are there. */
  function add(of: HTMLElement | undefined, from: Box): Sheet {
    const node = root.ownerDocument.createElement("div");
    node.className = "xpui-toast__sheet";
    let run: Springs<keyof Box> | undefined;
    const sheet: Sheet = {
      node, of, goal: from, bound: "toast",
      now: () => ({ ...run!.now }),
      left: () => Math.max(...(["x", "y", "w", "h"] as const).map((side) => Math.abs(run!.now[side] - sheet.goal[side]))),
      put(box) {
        sheet.goal = box;
        run!.set(box);
      },
      go(box, spring = springs.sheet) {
        sheet.goal = box;
        run!.to(box, spring, PX);
        if (SIDES.every((side) => run!.now[side] === box[side])) moved(sheet, true); // it stands there already
      },
      wear(element) {
        node.style.setProperty("--xpui-toast-from", groundOf(element));
        node.style.setProperty("--xpui-toast-corner", root.ownerDocument.defaultView!.getComputedStyle(element).borderTopLeftRadius || "0px");
        node.style.setProperty("--xpui-toast-own", String(element.offsetHeight));
        node.querySelector(".xpui-toast__was")?.remove();
        const was = root.ownerDocument.createElement("div");
        was.className = "xpui-toast__was";
        was.setAttribute("inert", "");
        was.append(copyOf(element));
        node.prepend(was);
      },
      remove() {
        all.delete(sheet);
        node.remove();
      },
    };
    run = createSprings({ root, motion: quiet, signal }, from, (now) => {
      for (const side of SIDES) node.style.setProperty(`--xpui-toast-${side}`, String(now[side]));
      if (run && all.has(sheet)) moved(sheet, SIDES.every((side) => now[side] === sheet.goal[side]));
    });
    run.set(from);
    if (of) sheet.wear(of);
    layer.prepend(node);
    all.add(sheet);
    return sheet;
  }
  return { all, add };
}
