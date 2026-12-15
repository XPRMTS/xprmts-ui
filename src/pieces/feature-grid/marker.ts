import { createSwelling } from "../../behaviours/caret-picture.ts";
import { along, clamp, WIDE, type Edge } from "../../behaviours/caret-shape.ts";
import { pointIn } from "../../behaviours/point.ts";
import { createSprings } from "../../behaviours/springs.ts";
import type { PieceContext } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";

export interface Marker {
  /** The letters or the caret have changed: the marker goes to where the caret stands now. */
  measure(): void;
  /** The marker comes out of the field's edge while someone types, and flows back into it when they have stopped. */
  show(on: boolean): void;
}

/**
 * The house caret marker (src/behaviours/caret.ts) on a field that is drawn, not typed in: its edge is thicker above and below the
 * caret and goes with it. The browser has no caret to ask here, so the caret's place is where `bar` stands, and it is the same
 * picture (`createSwelling`) in the same springs. Nothing happens where a page has no shadow tree or canvas to draw it with.
 */
export function createMarker({ root, motion, signal }: Pick<PieceContext<object>, "root" | "motion" | "signal">, box: HTMLElement, bar: HTMLElement): Marker | undefined {
  const page = box.ownerDocument;
  const view = page.defaultView;
  if (!view || typeof box.attachShadow !== "function") return undefined;

  const host = page.createElement("span");
  host.className = "xpui-caret";
  host.setAttribute("aria-hidden", "true");
  const inside = host.attachShadow({ mode: "closed" }); // no style of the page reaches it
  const swelling = createSwelling(host, inside, signal);
  box.append(host);

  let edge: Edge = { width: 0, height: 0, radius: 0 };
  let up = false;
  const moves = createSprings({ root, motion, signal }, { from: 0, to: 0, up: 0 }, ({ from, to, up: height }) => {
    swelling.draw({ from: Math.min(from, to), to: Math.max(from, to), up: height }, [1, 1]);
  });

  /** Lays the drawing over the field's border box, to the fraction of a pixel. True if what was in it is gone. */
  function lay(): boolean {
    const style = view!.getComputedStyle(box);
    const rim = parseFloat(style.borderTopWidth) || 1;
    const { left, top } = host.getBoundingClientRect();
    const { x, y, width, height } = pointIn(box, { clientX: left, clientY: top });
    host.style.setProperty("left", `${(parseFloat(host.style.left) || 0) - x}px`);
    host.style.setProperty("top", `${(parseFloat(host.style.top) || 0) - y}px`);
    host.style.setProperty("width", `${width}px`);
    host.style.setProperty("height", `${height}px`);
    const radius = parseFloat(style.borderTopLeftRadius) || 0;
    edge = { width, height, radius: Math.min(radius, width / 2, height / 2) };
    return swelling.lay(edge, { inside: rim, outside: 0 }, box.getBoundingClientRect());
  }

  function measure(): void {
    const isGone = lay();
    if (isGone) moves.set({}); // it may be where it was, and then nothing below draws
    const { left, right, top } = bar.getBoundingClientRect();
    const x = pointIn(box, { clientX: view!.getComputedStyle(bar).direction === "rtl" ? right : left, clientY: top }).x;
    const at = along(edge, clamp(x, 0, edge.width));
    const [from, to] = [at - WIDE / 2, at + WIDE / 2];
    const { now } = moves;
    if (now.up < 0.05) moves.set({ from, to });
    else {
      moves.to({ from }, from < now.from ? springs.track : springs.settle, { from: 1 });
      moves.to({ to }, to > now.to ? springs.track : springs.settle, { to: 1 });
    }
  }

  return {
    measure,
    show(on) {
      if (on === up) return;
      up = on;
      moves.to({ up: on ? 1 : 0 }, on ? springs.settle : springs.glide);
    },
  };
}
