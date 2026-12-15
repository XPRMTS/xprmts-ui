import type { Hung } from "./hang.ts";

/** A letter that a hand can brush. `slot` is its place in the line, which never moves. `long`: a whole word, hung by its first letter. */
export interface Brushed extends Hung { readonly slot: HTMLElement; readonly long: boolean; box: DOMRect | undefined }

const least = 100; // degrees a second, however slowly the hand comes
const most = 140;

/** A hand that passes takes a loose letter along by its foot, and then lets it go. */
export function brush(line: HTMLElement, signal: AbortSignal, { size, loose, wake }: { size(): number; loose(): readonly Brushed[]; wake(): void }): void {
  let last: { x: number; y: number; time: number } | undefined;
  const inside = new Set<Brushed>();

  const touch = ({ clientX: x, clientY: y, timeStamp: time }: PointerEvent): void => {
    const em = size();
    const recent = last && time - last.time < 100 ? last : undefined;
    const seconds = recent ? Math.max(0.004, (time - recent.time) / 1000) : 0.016;
    const [across, down] = recent ? [(x - recent.x) / seconds / em, (y - recent.y) / seconds / em] : [0, 0];
    last = { x, y, time };
    for (const letter of loose()) {
      const box = (letter.box ??= letter.slot.getBoundingClientRect()); // read once per visit, never per move
      const room = 0.14 * em;
      if (x < box.left - room || x > box.right + room || y < box.top || y > box.bottom + room) {
        inside.delete(letter);
        continue;
      }
      // its foot goes with the hand. A whole word hangs out to the side, so it goes up and down
      const arm = letter.long ? Math.max(1, (x - box.left) / em) : Math.max(0.4, (y - box.top) / em);
      let push = (letter.long ? down : -across) / arm * 29;
      const slow = letter.long ? 50 : least;
      if (!inside.has(letter) && Math.abs(push) < slow) push = (letter.long ? y < (box.top + box.bottom) / 2 : x > (box.left + box.right) / 2) ? slow : -slow;
      inside.add(letter);
      const limit = letter.long ? 120 : most;
      letter.speed += (Math.max(-limit, Math.min(limit, push)) - letter.speed) * Math.min(1, seconds * 24);
    }
    if (inside.size) wake();
  };
  line.addEventListener("pointermove", touch, { signal });
  line.addEventListener("pointerdown", touch, { signal }); // a finger that only taps never moves
  line.addEventListener("pointerleave", () => {
    last = undefined;
    for (const letter of loose()) letter.box = undefined;
    inside.clear();
  }, { signal });
}
