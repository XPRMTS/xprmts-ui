import type { Brushed } from "./brush.ts";
import { prefix } from "./markup.ts";

/** The angles at which they come to rest. What is not here is nailed on. */
const angles: Record<string, number> = { first: 8, second: 10, loose: 9, out: 9, whole: 9, lost: 9 };

/** `goal` is its place in the right spelling, and `by` how far away that is. */
export interface Letter extends Brushed { readonly kind: string; readonly face: HTMLElement; readonly goal: HTMLElement | undefined; by: number }

/** The letters on the sign, each with the place where it belongs. A letter that only the right spelling has comes last. */
export function lettersIn(large: HTMLElement): Letter[] {
  const kindOf = (node: Element) => node.getAttribute("data-xpui-kind") ?? "";
  const slots = (row = "") => Array.from(large.querySelectorAll<HTMLElement>(`.${prefix}row${row && `[data-xpui-kind="${row}"]`} .${prefix}slot`));
  const goals = slots("right");
  const take = (kind: string) => {
    const at = goals.findIndex((slot) => kindOf(slot) === kind);
    return at < 0 ? undefined : goals.splice(at, 1)[0];
  };
  const all = goals.length ? [...slots("now"), ...goals.filter((slot) => kindOf(slot) === "in")] : slots();
  return all.map((slot) => {
    const face = slot.firstElementChild as HTMLElement;
    const kind = kindOf(face);
    const rest = angles[kind] ?? 0;
    return {
      kind, face, slot, rest, angle: rest, speed: 0, by: 0, box: undefined,
      goal: kind === "out" || kind === "in" ? undefined : take(kind === "loose" ? "stay" : kind),
      long: kind === "whole" || kind === "lost",
    };
  });
}
