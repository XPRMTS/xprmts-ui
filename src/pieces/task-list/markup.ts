import { pointIn } from "../../behaviours/point.ts";
import { createSprings } from "../../behaviours/springs.ts";
import type { Point } from "../../behaviours/touch.ts";
import type { PieceContext } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";

const clamp = (n: number): number => Math.max(0, Math.min(1, n));

/** Lay the inline fragments end to end in the same order as box-decoration-break: slice.
 * A press beside the words lands at the closer end of the nearest line. */
function place(words: HTMLElement, press?: Point) {
  const lines = [...words.getClientRects()].filter((line) => line.width > 0);
  const length = lines.reduce((sum, line) => sum + line.width, 0);
  if (!press || !length) return { from: 0.5, length };
  const rtl = words.ownerDocument.defaultView!.getComputedStyle(words).direction === "rtl";
  const { x, y, width, height } = pointIn(words, press);
  const left = Math.min(...lines.map((line) => line.left));
  const top = Math.min(...lines.map((line) => line.top));
  const across = x / width * (Math.max(...lines.map((line) => line.left + line.width)) - left);
  const down = y / height * (Math.max(...lines.map((line) => line.bottom)) - top);
  let along = 0, near = Infinity, from = 0;
  for (const line of rtl ? lines.reverse() : lines) {
    const away = Math.abs((line.top + line.bottom) / 2 - top - down);
    if (away < near) {
      const within = clamp((across - (line.left - left)) / line.width);
      from = (along + within * line.width) / length;
      near = away;
    }
    along += line.width;
  }
  return { from, length };
}

export function strike(context: PieceContext<object>, words: HTMLElement) {
  const line = "--xpui-task-list-line";
  const start = "--xpui-task-list-from";
  const ink = createSprings(context, { share: 0 }, ({ share }) => {
    words.style.setProperty(line, `${clamp(share) * 100}%`);
  });
  context.signal.addEventListener("abort", () => {
    words.style.removeProperty(line);
    words.style.removeProperty(start);
  });
  return (done: boolean, still: boolean, press?: Point) => {
    const share = Number(done);
    if (still) return ink.set({ share });
    const { length, from } = place(words, press);
    // Keep both tips where they are if the line is already moving. Undo retraces the original press.
    if (press && (ink.now.share === 0 || ink.now.share === 1)) words.style.setProperty(start, `${from * 100}%`);
    else if (done && ink.now.share === 0) words.style.removeProperty(start);
    ink.to({ share }, springs.sheet, { share: length });
  };
}

export interface Row {
  readonly label: HTMLElement;
  readonly box: HTMLInputElement;
  rank: number;
  next: number;
  waiting: boolean;
  readonly over: Set<number>;
}

/** A second finger may be resting here when the first one lifts. */
export function pin({ label, over, box }: Row, signal: AbortSignal, flush: () => void): void {
  for (const type of ["pointerenter", "pointerdown"] as const)
    label.addEventListener(type, (event) => over.add(event.pointerId), { signal });
  const leave = (event: PointerEvent): void => { over.delete(event.pointerId); flush(); };
  label.addEventListener("pointerleave", leave, { signal });
  label.addEventListener("pointercancel", leave, { signal });
  label.addEventListener("pointerup", (event) => { if (event.pointerType === "touch") leave(event); }, { signal });
  box.addEventListener("blur", () => flush(), { signal });
}

function ease(value: number): number {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
}

/** Only the row leaving its place is reinserted. Its neighbours, including the next Tab stop, stay connected. */
export function arrange(context: PieceContext<object>, list: HTMLElement, rows: Row[]) {
  const { signal, motion } = context;
  let moving: { row: Row; was: number; end: number; px: number; paint: (at: number) => void; clear: () => void } | undefined;
  const slide = createSprings(context, { at: 0 }, draw);

  function draw({ at }: { at: number }): void {
    if (!moving) return;
    if (at !== moving.end) return moving.paint(at);
    moving.clear();
    moving = undefined;
    flush();
  }

  function flush(still = false): void {
    if (signal.aborted) return;
    for (const row of [...rows]) {
      if (row.next === row.rank || row.waiting || row.over.size || row.label.matches(":focus-within")) continue;
      if (moving && (moving.row !== row || moving.was !== row.next)) continue;
      const was = row.rank;
      const before = rows.indexOf(row);
      const after = rows.filter((one) => one !== row && one.rank < row.next).length;
      row.rank = row.next;
      if (before === after) continue;
      const sign = Math.sign(after - before);
      const others = rows.filter((_, i) => (i - before) * sign > 0 && (i - after) * sign <= 0);
      const { label } = row;
      if (!moving && !still && !motion.reduced) {
        const height = (item: Row): number => parseFloat(list.ownerDocument.defaultView!.getComputedStyle(item.label).height);
        const gap = sign * height(row);
        const travel = sign * others.reduce((sum, item) => sum + height(item), 0);
        slide.set({ at: 0 });
        moving = {
          row, was, end: 1, px: Math.max(Math.abs(gap), Math.abs(travel)) * 3,
          paint(at) {
            // Dip below the surface, then come up in the new place. Only empty space crosses other titles.
            const away = ease(at / 0.25);
            const room = ease((at - 0.25) / 0.5);
            const here = ease((at - 0.75) / 0.25);
            const left = this.end - room;
            label.style.opacity = String(1 - away + here);
            label.style.pointerEvents = away === 1 && here === 0 ? "none" : "";
            label.style.transform = `translateY(${-travel * left + sign * 7 * (away + here - 2 * room)}px)`;
            for (const other of others) other.label.style.transform = `translateY(${gap * left}px)`;
          },
          clear() {
            label.style.opacity = label.style.transform = label.style.pointerEvents = "";
            for (const other of others) other.label.style.transform = "";
          },
        };
      } else if (moving) {
        moving.was = was;
        moving.end = 1 - moving.end;
      }
      rows.splice(before, 1);
      rows.splice(after, 0, row);
      label.remove();
      if (after) rows[after - 1]!.label.after(label);
      else list.prepend(label);
      if (moving) {
        moving.paint(slide.now.at);
        slide.to({ at: moving.end }, springs.glide, { at: moving.px });
        if (moving && slide.now.at === moving.end) draw(slide.now);
        return;
      }
    }
  }

  signal.addEventListener("abort", () => moving?.clear());
  return flush;
}
