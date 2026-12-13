import { onReset, onReturn } from "../../behaviours/form-reset.ts";
import { pointIn } from "../../behaviours/point.ts";
import { createSprings } from "../../behaviours/springs.ts";
import { createMount } from "../../core/runtime/index.ts";
import { defineSpring } from "../../core/spring.ts";
import { keepApart } from "./names.ts";
import { roomFor, type Drawn } from "./room.ts";
import { numbersOf, shownAt, standing, topsOf, type Heights, type Standing } from "./rows.ts";

export const defaults = {};

/** Calm, and without going past its end. */
const GLIDE = defineSpring(560, 1);

/** On its way: how tall everything is, and where it will stand. */
interface Move {
  readonly heights: readonly Heights[];
  end: Standing;
}

/**
 * Every row holds the browser's own radio button, and at rest the look hangs on `:checked` alone. This adds the way there:
 * one plate glides to your choice under the words, and the row it leaves and the one it comes to change their colour.
 */
export const mount = createMount(defaults, ({ root, motion, signal }) => {
  const block = root.querySelector<HTMLElement>(".xpui-radio-group__block")!;
  const list = root.querySelector<HTMLElement>(".xpui-radio-group__rows")!;
  const said = root.querySelector<HTMLElement>(".xpui-radio-group__said")!;
  const inputOf = (row: HTMLElement): HTMLInputElement | null => row.querySelector<HTMLInputElement>(".xpui-radio-group__input");
  const inputs = (): HTMLInputElement[] => Array.from(list.querySelectorAll<HTMLInputElement>(".xpui-radio-group__input"));

  /** The highlight on its way. It lies on the surface and under every row. */
  const plate = root.ownerDocument.createElement("span");
  plate.className = "xpui-radio-group__plate";
  list.append(plate);

  let room: HTMLElement | undefined;
  let drawn: readonly Drawn[] = [];
  let move: Move | undefined;
  /** On the way, the row whose words are in the colour of a choice. */
  let lit = -1;
  const chosen = (): number => drawn.findIndex(({ row }) => inputOf(row)?.checked);
  /** The row that was chosen, as far as anyone has said. When the event comes, it has changed already. */
  let known = -1;

  /** Someone has tried without a choice, or a server has sent it back. It is told for as long as none is chosen. */
  const wasSent = root.getAttribute("aria-invalid") === "true";
  let isRefused = wasSent;
  const tell = (): void => (isRefused && chosen() < 0 ? root.setAttribute("aria-invalid", "true") : root.removeAttribute("aria-invalid"));

  const cut = createSprings<string>({ root, motion, signal }, {}, draw);

  function draw(now: Readonly<Record<string, number>>): void {
    if (!move) return;
    const { heights, end } = move;
    if (Object.entries(numbersOf(end)).every(([name, value]) => now[name] === value)) return rest();
    const tops = topsOf(heights.map((_, i) => now[`tall${i}`]!));
    const heads = topsOf(heights.map(({ head }) => head)); // on the way the page lays out only these
    const [from, to] = [now["from"]!, now["to"]!];
    for (const [i, { row, more }] of drawn.entries()) {
      row.style.translate = `0 ${tops[i]! - heads[i]!}px`;
      const top = tops[i]! + heights[i]!.head;
      if (more) more.style.opacity = String(shownAt((Math.min(to, tops[i + 1]!) - Math.max(from, top)) / heights[i]!.more));
    }
    // how much taller the surface is than what is laid out
    list.style.setProperty("--xpui-radio-group-taller", `${tops.at(-1)! - heads.at(-1)!}px`);
    Object.assign(plate.style, { translate: `0 ${from}px`, height: `${to - from}px` });
    light(from < tops[known]! + heights[known]!.head && to > tops[known]! ? known : -1);
  }

  /** The words of the new choice turn as soon as the plate comes under them. Those of the old one turn back at once, or they would stand light on light. */
  function light(next: number): void {
    if (next === lit) return;
    drawn[lit]?.row.removeAttribute("data-xpui-lit");
    drawn[next]?.row.setAttribute("data-xpui-lit", "");
    lit = next;
  }

  /** From here on the stylesheet says it all. */
  function rest(): void {
    if (!move) return;
    move = undefined;
    cut.set(cut.now); // whatever is still on its way stops
    block.removeAttribute("data-xpui-moving");
    light(-1);
    list.style.removeProperty("--xpui-radio-group-taller");
    plate.style.translate = plate.style.height = "";
    for (const { row, more } of drawn) {
      row.style.translate = "";
      if (more) more.style.opacity = "";
    }
  }

  /** In the room every addition has its size, whichever is chosen. */
  function measure(): Heights[] {
    const tall = (part: HTMLElement | null): number => (part ? pointIn(part, { clientX: 0, clientY: 0 }).height : 0);
    return drawn.map(({ sizes }) => ({ head: tall(sizes.head), more: tall(sizes.more) }));
  }

  /** Sends the highlight to the row that is chosen now, from where it is. */
  function go(): void {
    const next = chosen();
    if (next === known || signal.aborted) return;
    const before = known;
    known = next;
    tell();
    if (next < 0 || motion.reduced) return rest();
    const heights = move?.heights ?? measure();
    if (heights.every(({ head }) => head === 0)) return; // nobody sees it now
    const end = standing(heights, next);
    if (move) move.end = end;
    else {
      move = { heights, end };
      block.setAttribute("data-xpui-moving", "");
      const start = standing(heights, before);
      const middle = end.from + heights[next]!.head / 2;
      // where nothing was chosen it opens in its own row
      cut.set(numbersOf(before < 0 ? { ...start, from: middle, to: middle } : start));
    }
    cut.to(numbersOf(end), GLIDE);
  }
  /** Without a movement: what a form or the browser has put back. */
  function put(): void {
    known = chosen();
    tell();
    rest();
  }

  function drawAgain(): void {
    rest();
    if (!list.querySelector(".xpui-radio-group__plate")) list.append(plate); // a page that writes all rows anew takes it along
    room?.remove();
    ({ room, drawn } = roomFor(list));
    block.append(room);
    put();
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

  onReset(root, signal, inputs, () => {
    isRefused = wasSent;
    said.textContent = "";
    put();
  });
  onReturn(root, signal, put);

  // a script may have chosen one without a word. Whoever presses then sets off from what they see
  for (const type of ["pointerdown", "keydown"]) list.addEventListener(type, () => void (chosen() !== known && put()), { signal, capture: true });

  // rows that come, go or say something else are drawn again
  const changes = new MutationObserver(drawAgain);
  changes.observe(list, { subtree: true, childList: true, characterData: true, attributeFilter: ["hidden"] });
  signal.addEventListener("abort", () => {
    changes.disconnect();
    rest();
    plate.remove();
    room?.remove();
    said.textContent = "";
  });

  drawAgain();
  keepApart(list, inputs, signal, put);

  return {
    /** For when a script has chosen one itself, which no event tells: the highlight goes there. */
    refresh: go,
  };
});
