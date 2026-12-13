import type { PieceContext } from "../core/runtime/index.ts";
import { springs } from "../tokens/motion.ts";
import { createSprings } from "./springs.ts";

type Edges<Name extends string> = Readonly<Record<Name, number>>;

export interface GlideParts<Name extends string> {
  /** The class of the plate. */
  readonly plate: string;
  /** The property of the root that one of its edges is written to. */
  readonly edge: (name: Name) => string;
  /** The choices. Another size of one of them while the plate is on its way, and it is there at once. */
  readonly parts: readonly HTMLElement[];
  /** Which one the browser says is chosen. -1 as long as none is. */
  readonly chosen: () => number;
  /** The edges of one of them, in the piece's own pixels. */
  readonly placeOf: (index: number) => Edges<Name>;
  /** The plate is in somebody's hand: it lands only once it is let go. */
  readonly isHeld?: () => boolean;
  /** The plate is about to show: what stands on it is put there now. */
  readonly dress?: (plate: HTMLElement) => void;
}

export interface Glide<Name extends string> {
  /** Where the plate is, or goes. */
  readonly at: number;
  readonly goal: Edges<Name>;
  /** On to another one, or back to the same after a drag. */
  go(to: number): void;
  /** The plate lies down where the choice is, exactly over what the stylesheet draws there. */
  lift(): void;
  /** After a finger: to edges that are no choice's. */
  follow(goal: Edges<Name>): void;
  /** What has changed without a word, by a form or by the page, is where the next movement starts. */
  look(): void;
}

/**
 * The mark of the chosen one, on its way from one choice to another. At rest the stylesheet alone draws it, from what the browser
 * says is checked: so a form that is put back, or a page that checks another one, needs nothing from here. On a change a plate
 * lies down exactly over it, glides and lands exactly over the next one, and the stylesheet takes over again. In between the
 * root has `data-xpui-moving`.
 */
export function createGlide<Name extends string>(
  { root, motion, signal }: Pick<PieceContext<object>, "root" | "motion" | "signal">,
  { plate: className, edge, parts, chosen, placeOf, isHeld = () => false, dress }: GlideParts<Name>,
  nowhere: Edges<Name>,
): Glide<Name> {
  const names = Object.keys(nowhere) as Name[];
  const plate = root.ownerDocument.createElement("span");
  plate.className = className;
  plate.ariaHidden = "true";

  let at = chosen();
  let goal = nowhere;
  let isLifted = false; // it lies where the choice is, and is about to leave

  const isMoving = (): boolean => root.hasAttribute("data-xpui-moving");
  const isThere = (now: Edges<Name>): boolean => !isHeld() && !isLifted && names.every((name) => now[name] === goal[name]);
  const movement = createSprings({ root, motion, signal }, nowhere, (now) => {
    for (const name of names) root.style.setProperty(edge(name), `${now[name]}px`);
    // a form put back on the way, or a page that refuses the choice: on to the one that counts, from where it is
    if (isMoving() && !isLifted && !isHeld() && chosen() !== at) return go(chosen());
    if (isThere(now)) land();
  });

  function lift(): void {
    if (isMoving() || at < 0) return;
    goal = placeOf(at); // here, and only here, it is measured
    dress?.(plate);
    root.setAttribute("data-xpui-moving", "");
    isLifted = true;
    movement.set(goal);
    isLifted = false;
  }

  /** Nothing moves any more. From here on the stylesheet draws it alone. */
  function land(): void {
    root.removeAttribute("data-xpui-moving");
    for (const name of names) root.style.removeProperty(edge(name));
    plate.replaceChildren();
  }

  function follow(to: Edges<Name>): void {
    goal = to;
    movement.to(goal, springs.track);
  }

  function go(to: number): void {
    if (at < 0 || to < 0) {
      at = to;
      return;
    }
    lift();
    at = to;
    follow(placeOf(to));
    if (isThere(movement.now)) land(); // let go exactly where it lies, nothing moves and nobody draws
  }

  // a tap, an arrow key, a label elsewhere on the page: the browser says it in one way
  root.addEventListener("change", () => go(chosen()), { signal });
  const look = (): void => {
    if (!isMoving()) at = chosen();
  };
  for (const type of ["pointerdown", "keydown"] as const) root.addEventListener(type, look, { signal, capture: true });

  root.prepend(plate);
  // another width, or other words or their font, while it is on its way: it is there at once
  const sizes = new (root.ownerDocument.defaultView!.ResizeObserver)(() => {
    if (!isMoving() || isHeld()) return; // the next move of a finger takes the new width
    goal = placeOf(at);
    movement.set(goal);
  });
  for (const part of [root, ...parts]) sizes.observe(part);

  signal.addEventListener("abort", () => {
    sizes.disconnect();
    land();
    plate.remove();
  });

  return {
    get at() {
      return at;
    },
    get goal() {
      return goal;
    },
    go,
    lift,
    follow,
    look,
  };
}
