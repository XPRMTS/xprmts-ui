import { createSprings } from "../../behaviours/springs.ts";
import { pointIn } from "../../behaviours/point.ts";
import type { PieceContext } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";

const CUT = "--xpui-film-grain-cut";
/** The cut stays between these shares of the width, so both halves always show something. */
const LEAST = 0.15;
const MOST = 0.85;

/**
 * The split stage of the library's start page: the plain ground on one side of the cut, the same ground with the grain on the
 * other. A real pointer pulls the cut after it, on the spring that follows a finger, and when it leaves the cut goes back to the
 * middle. A finger and the keyboard get it at rest. The height never changes: only the share the two halves have.
 * Less movement: the cut lands at once. Returns what moves it by hand: a share, or nothing for the middle.
 */
export function pullStage({ root, motion, signal }: Pick<PieceContext<object>, "root" | "motion" | "signal">): (share?: number) => void {
  const cut = createSprings({ root, motion, signal }, { share: 0.5 }, ({ share }) => root.style.setProperty(CUT, `${(share * 100).toFixed(3)}%`));
  const isRight = (): boolean => root.ownerDocument.defaultView?.getComputedStyle(root).direction === "rtl";

  function go(share: number | undefined): void {
    const { width } = pointIn(root, { clientX: 0, clientY: 0 });
    cut.to({ share: Math.min(MOST, Math.max(LEAST, share ?? 0.5)) }, springs.track, { share: width });
  }
  // a mouse or a pen. A finger does not pull: it is scrolling
  const near = (event: PointerEvent): void => {
    if (event.pointerType === "touch") return;
    const { x, width } = pointIn(root, event);
    const from = width > 0 ? x / width : 0.5;
    go(isRight() ? 1 - from : from);
  };
  const leave = (event: PointerEvent): void => void (event.pointerType !== "touch" && go(undefined));
  root.addEventListener("pointermove", near, { signal });
  root.addEventListener("pointerleave", leave, { signal });
  root.addEventListener("pointercancel", leave, { signal });
  signal.addEventListener("abort", () => root.style.removeProperty(CUT));
  return (share) => go(share);
}
