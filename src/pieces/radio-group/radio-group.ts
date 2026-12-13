import { onReset, onReturn } from "../../behaviours/form-reset.ts";
import { pointIn } from "../../behaviours/point.ts";
import { createSprings } from "../../behaviours/springs.ts";
import { createMount } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";
import { keepApart } from "./names.ts";
import { roomFor, type Room } from "./room.ts";
import { drawingOf, numbersOf, standing, tallsOf, type Heights } from "./rows.ts";

export const defaults = {};

/** What can have the keyboard's focus inside a row, beside its own radio button. */
const LINKS = "a, button";

/**
 * Every row holds the browser's own radio button, and without this the look hangs on `:checked` alone. This adds the highlight in
 * one piece: it reaches for the row you choose with its front edge, the other one comes after, and it lands there. It is the same
 * box with the same corners at rest, on its way and as it lands. And it adds the room for the longest addition, the word for a
 * screen reader, and what is wrong for as long as nothing is chosen.
 */
export const mount = createMount(defaults, ({ root, motion, signal }) => {
  const block = root.querySelector<HTMLElement>(".xpui-radio-group__block")!;
  const list = root.querySelector<HTMLElement>(".xpui-radio-group__rows")!;
  const said = root.querySelector<HTMLElement>(".xpui-radio-group__said")!;
  const inputs = (): HTMLInputElement[] => Array.from(list.querySelectorAll<HTMLInputElement>(".xpui-radio-group__input"));

  let { room, plate, drawn }: Partial<Room> & Pick<Room, "drawn"> = { drawn: [] };
  let heights: readonly Heights[] = [];
  const chosen = (): number => drawn.findIndex(({ row }) => row.querySelector<HTMLInputElement>(".xpui-radio-group__input")?.checked);
  /** The row that was chosen, as far as anyone has said. When the event comes, it has changed already. */
  let known = -1;

  /** Someone has tried without a choice, or a server has sent it back. It is told for as long as none is chosen. */
  const wasSent = root.getAttribute("aria-invalid") === "true";
  let isRefused = wasSent;
  function tell(): void {
    if (signal.aborted) return;
    if (isRefused && !inputs().some(({ checked }) => checked)) root.setAttribute("aria-invalid", "true");
    else root.removeAttribute("aria-invalid");
  }

  /** A row the highlight only passes has no dot: there is one choice at any moment. */
  const mark = (its: number): void => {
    for (const [i, { twin }] of drawn.entries()) twin.toggleAttribute("data-xpui-chosen", i === its);
  };

  const moves = createSprings<string>({ root, motion, signal }, {}, (now) => {
    if (!plate || signal.aborted) return;
    const { from, to, thin, rows } = drawingOf(heights, now);
    mark(known);
    for (const [name, px] of Object.entries({ from, to, thin })) plate.style.setProperty(`--xpui-radio-group-${name}`, `${px}px`);
    for (const [i, { row, twin }] of drawn.entries()) {
      const { open, seen } = rows[i]!;
      for (const one of [row, twin]) {
        const more = one.querySelector<HTMLElement>(".xpui-radio-group__more");
        if (!more) continue;
        one.style.setProperty("grid-template-rows", `auto ${open}px`);
        more.style.setProperty("opacity", String(seen));
        more.style.setProperty("visibility", seen > 0 ? "visible" : "hidden");
      }
    }
  });

  /** In the room every addition has its size, whichever is chosen. */
  function measure(): Heights[] {
    const tall = (part: HTMLElement | null): number => (part ? pointIn(part, { clientX: 0, clientY: 0 }).height : 0);
    return drawn.map(({ sizes }) => ({ head: tall(sizes.head), more: tall(sizes.more) }));
  }

  /** Without a movement: what a form or the browser has put back, and what stands differently in a page of another width. */
  function put(): void {
    if (signal.aborted) return;
    known = chosen();
    tell();
    if (!plate) return;
    heights = measure();
    moves.set(numbersOf(standing(heights, known)));
  }

  /** Sends the highlight to the row that is chosen now, from where it is and at the speed it has. */
  function go(): void {
    const next = chosen();
    if (signal.aborted) return;
    if (next === known) return tell();
    if (!plate || next < 0 || heights.every(({ head }) => head === 0)) return put();
    const end = standing(heights, next);
    if (known < 0) {
      // where nothing was chosen it opens in its own row
      const middle = end.from + heights[next]!.head / 2;
      moves.set({ from: middle, to: middle, own: 0 });
    }
    known = next;
    tell();
    const { from, to } = moves.now as { from: number; to: number };
    // the edge in front is quick, the other one comes after it: that is its weight. Each runs until less than half a pixel is left
    moves.to({ from: end.from }, end.from < from ? springs.turn : springs.sheet, { from: 1 });
    moves.to({ to: end.to }, end.to > to ? springs.turn : springs.sheet, { to: 1 });
    moves.to({ own: end.to - end.from }, springs.sheet, { own: 1 });
    const talls = tallsOf(end);
    moves.to(talls, springs.turn, Object.fromEntries(Object.keys(talls).map((name) => [name, 1])));
  }

  /** A page of another width, or a typeface that has come: only then are the rows as tall as that. */
  const size = new root.ownerDocument.defaultView!.ResizeObserver(() => {
    const now = measure();
    if (now.some(({ head, more }, i) => head !== heights[i]?.head || more !== heights[i]?.more)) put();
  });

  function drawAgain(): void {
    size.disconnect();
    room?.remove();
    plate?.remove();
    ({ room, plate, drawn } = roomFor(list, root.getAttribute("data-xpui-rows") !== "list"));
    mark(chosen()); // before anything is measured: a dot that comes later would fade in, each time the page opens
    block.append(room);
    if (plate) {
      block.append(plate);
      size.observe(room);
    } else free();
    put();
  }
  /** From here on the stylesheet says it all. */
  function free(): void {
    for (const row of list.querySelectorAll<HTMLElement>(".xpui-radio-group__row")) {
      row.style.removeProperty("grid-template-rows");
      for (const name of ["opacity", "visibility"]) row.querySelector<HTMLElement>(".xpui-radio-group__more")?.style.removeProperty(name);
    }
  }

  const trouble = root.querySelector<HTMLElement>(".xpui-radio-group__trouble");
  // "input" comes before "change", so whoever hears that finds everything right already
  list.addEventListener("input", () => {
    go();
    // what a choice adds is no part of its name: it is told once it is chosen
    said.textContent = drawn[known]?.row.querySelector(".xpui-radio-group__more")?.textContent ?? "";
  }, { signal });
  list.addEventListener("invalid", () => {
    isRefused = true;
    tell();
    said.textContent = trouble?.textContent ?? "";
  }, { signal, capture: true });

  // the highlight lies over a link in the chosen row, so it shows the keyboard's ring of that link too
  for (const type of ["focusin", "focusout"]) list.addEventListener(type, ({ target }) => {
    const link = target as HTMLElement;
    const its = drawn.find(({ row }) => row.contains(link));
    const at = its ? Array.from(its.row.querySelectorAll(LINKS)).indexOf(link) : -1;
    if (its && at >= 0) its.twin.querySelectorAll(LINKS)[at]?.toggleAttribute("data-xpui-focus", type === "focusin" && link.matches(":focus-visible"));
  }, { signal });

  onReset(root, signal, inputs, () => {
    isRefused = wasSent;
    said.textContent = "";
    put();
  });
  onReturn(root, signal, put);

  // a script may have chosen one without a word. Whoever presses then sets off from what is chosen
  for (const type of ["pointerdown", "keydown"]) list.addEventListener(type, () => void (chosen() !== known && put()), { signal, capture: true });

  // rows that come, go or say something else are drawn again, and so is another kind of rows
  const changes = new MutationObserver(drawAgain);
  changes.observe(list, { subtree: true, childList: true, characterData: true, attributeFilter: ["hidden"] });
  const kind = new MutationObserver(drawAgain);
  kind.observe(root, { attributeFilter: ["data-xpui-rows"] });
  signal.addEventListener("abort", () => {
    for (const watcher of [changes, kind, size]) watcher.disconnect();
    room?.remove();
    plate?.remove();
    free();
    said.textContent = "";
  });

  drawAgain();
  keepApart(list, inputs, signal, put);

  return {
    /** For when a script has chosen one itself, which no event tells: the highlight goes there, and what was wrong about a missing choice goes. */
    refresh: go,
  };
});
