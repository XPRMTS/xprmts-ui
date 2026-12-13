import { onReset, onReturn } from "../../behaviours/form-reset.ts";
import { pointIn } from "../../behaviours/point.ts";
import { createSprings } from "../../behaviours/springs.ts";
import { createMount } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";
import { keepApart } from "./names.ts";
import { moreOf, plateFor, roomFor, saidBy, sizesOf, twinOf, type Drawn, type Plate } from "./room.ts";
import { drawingOf, numbersOf, standing, tallsOf, type Heights } from "./rows.ts";

export const defaults = {};

/** What turns its colour on a row by an ease of its own. */
const TURNS = ".xpui-radio-group__face, .xpui-radio-group__note, .xpui-radio-group__ring, .xpui-radio-group__dot";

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

  let room: HTMLElement | undefined;
  let drawn: readonly Drawn[] = [];
  let hasPlate = false; // a list has none
  let plate: Plate | undefined; // in the page only while it moves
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
  const mark = (its = known): void => plate?.twins.forEach((twin, i) => twin.toggleAttribute("data-xpui-chosen", i === its));

  const moves = createSprings<string>({ root, motion, signal }, {}, draw);
  function draw(now: Readonly<Record<string, number>>): void {
    if (!hasPlate || signal.aborted) return;
    const { from, to, thin, rows } = drawingOf(heights, now);
    for (const [i, { row }] of drawn.entries()) {
      const { open, seen } = rows[i]!;
      for (const one of plate ? [row, plate.twins[i]!] : [row]) {
        const more = moreOf(one);
        if (!more) continue;
        one.style.setProperty("grid-template-rows", `auto ${open}px`);
        more.style.setProperty("opacity", String(seen));
        more.style.setProperty("visibility", seen > 0 ? "visible" : "hidden");
      }
    }
    if (!plate) return;
    plate.draw();
    for (const [name, px] of Object.entries({ from, to, thin })) plate.element.style.setProperty(`--xpui-radio-group-${name}`, `${px}px`);
    if (Object.entries(numbersOf(standing(heights, known))).every(([name, end]) => now[name] === end)) drop();
  }
  /** It has arrived: from here on the row itself is seen. */
  function drop(): void {
    plate?.element.remove();
    plate = undefined;
  }
  /** It sets off, just over the row that was seen until now and with the dot of that one, which goes as the new one comes. */
  function lift(from: number): void {
    if (plate) return;
    plate = plateFor(list, drawn);
    mark(from);
    draw(moves.now);
    block.append(plate.element);
    plate.settle();
  }
  /** The row that was chosen goes back to the bare surface out of the tone of a press, and not out of the highlight's. */
  function leave(left: HTMLElement | undefined): void {
    if (!left || !hasPlate || drawn[known]?.row === left) return;
    left.setAttribute("data-xpui-left", "true");
    const { defaultView } = root.ownerDocument;
    for (const part of left.querySelectorAll(TURNS)) void defaultView!.getComputedStyle(part).transitionProperty; // so that it stands there now
    left.removeAttribute("data-xpui-left");
  }

  /** In the room every addition has its size, whichever is chosen. */
  function measure(): Heights[] {
    const tall = (part: HTMLElement | null): number => (part ? pointIn(part, { clientX: 0, clientY: 0 }).height : 0);
    return drawn.map((one) => {
      const [head, more] = sizesOf(one);
      return { head: tall(head), more: tall(more) };
    });
  }

  /** Without a movement: what a form or the browser has put back, and what stands differently in a page of another width. */
  function put(): void {
    if (signal.aborted) return;
    const left = drawn[known]?.row;
    known = chosen();
    leave(left);
    tell();
    if (!hasPlate) return;
    heights = measure();
    moves.set(numbersOf(standing(heights, known)));
  }

  /** Sends the highlight to the row that is chosen now, from where it is and at the speed it has. */
  function go(): void {
    const next = chosen();
    if (signal.aborted) return;
    if (next === known) return tell();
    if (!hasPlate || next < 0 || motion.reduced || heights.every(({ head }) => head === 0)) return put();
    const end = standing(heights, next);
    if (known < 0) {
      // where nothing was chosen it opens in its own row
      const middle = end.from + heights[next]!.head / 2;
      moves.set({ from: middle, to: middle, own: 0 });
    }
    const left = known;
    known = next;
    lift(left);
    leave(drawn[left]?.row);
    mark();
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
  const size = new root.ownerDocument.defaultView!.ResizeObserver(fit);
  function fit(): void {
    const now = measure();
    if (now.some(({ head, more }, i) => head !== heights[i]?.head || more !== heights[i]?.more)) put();
  }

  function drawAgain(): void {
    size.disconnect();
    room?.remove();
    drop();
    hasPlate = root.getAttribute("data-xpui-rows") !== "list";
    ({ room, drawn } = roomFor(list));
    known = -1; // the rows are others
    block.append(room);
    if (hasPlate) {
      block.setAttribute("data-xpui-glides", "true");
      size.observe(room);
    } else free();
    put();
  }
  /** From here on the stylesheet says it all. */
  function free(): void {
    block.removeAttribute("data-xpui-glides");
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
    const one = drawn[known];
    said.textContent = one ? saidBy(one.row) : "";
  }, { signal });
  list.addEventListener("invalid", () => {
    isRefused = true;
    tell();
    said.textContent = trouble?.textContent ?? "";
  }, { signal, capture: true });

  onReset(root, signal, inputs, () => {
    isRefused = wasSent;
    said.textContent = "";
    put();
  });
  onReturn(root, signal, put);

  // a script may have chosen one without a word. Whoever presses then sets off from what is chosen
  for (const type of ["pointerdown", "keydown"]) list.addEventListener(type, () => void (chosen() !== known && put()), { signal, capture: true });

  /**
   * Rows that come or go are drawn again. Where one says something else, only its copies are made again, and the highlight stays
   * as it is, unless the row has another height by now: a link or a number that draws itself in a row sets nothing off.
   */
  const changes = new MutationObserver((all) => {
    const isRow = ({ target }: MutationRecord): boolean => target === list || target.parentNode === list;
    if (all.some(isRow)) return drawAgain();
    for (const [i, one] of drawn.entries()) {
      if (!all.some(({ target }) => one.row.contains(target))) continue;
      const measured = twinOf(one.row);
      one.measured.replaceWith(measured);
      one.measured = measured;
      plate?.renew(i);
    }
    if (plate) {
      mark();
      draw(moves.now);
      plate.settle();
    }
    if (hasPlate) fit();
  });
  changes.observe(list, { subtree: true, childList: true, characterData: true, attributeFilter: ["hidden"] });
  const kind = new MutationObserver(drawAgain);
  kind.observe(root, { attributeFilter: ["data-xpui-rows"] });
  signal.addEventListener("abort", () => {
    for (const watcher of [changes, kind, size]) watcher.disconnect();
    room?.remove();
    drop();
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
