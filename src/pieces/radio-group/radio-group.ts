import { onReset, onReturn } from "../../behaviours/form-reset.ts";
import { createLight, type Light } from "../../behaviours/light.ts";
import { pointIn } from "../../behaviours/point.ts";
import { createSprings } from "../../behaviours/springs.ts";
import { onTouch, type Point } from "../../behaviours/touch.ts";
import { createMount } from "../../core/runtime/index.ts";
import { defineSpring } from "../../core/spring.ts";
import { copyRows, type Drawn } from "./copy.ts";
import { keepApart } from "./names.ts";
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
 * the highlight glides to your choice in one piece, and the words change colour where it passes.
 */
export const mount = createMount(defaults, ({ root, motion, signal }) => {
  const block = root.querySelector<HTMLElement>(".xpui-radio-group__block")!;
  const list = root.querySelector<HTMLElement>(".xpui-radio-group__rows")!;
  const said = root.querySelector<HTMLElement>(".xpui-radio-group__said")!;
  const inputOf = (row: HTMLElement): HTMLInputElement | null => row.querySelector<HTMLInputElement>(".xpui-radio-group__input");
  const inputs = (): HTMLInputElement[] => Array.from(list.querySelectorAll<HTMLInputElement>(".xpui-radio-group__input"));

  let copy: HTMLElement;
  let drawn: readonly Drawn[] = [];
  let move: Move | undefined;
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
    const ends = topsOf(end.talls);
    const heads = topsOf(heights.map(({ head }) => head)); // how they lie in the copy
    for (const [i, { row, head, more }] of drawn.entries()) {
      row.style.translate = `0 ${tops[i]! - ends[i]!}px`;
      head.style.translate = `0 ${tops[i]! - heads[i]!}px`;
      if (!more) continue;
      const top = tops[i]! + heights[i]!.head;
      more.style.translate = `0 ${top - heads.at(-1)!}px`;
      more.style.opacity = String(shownAt((Math.min(now["to"]!, tops[i + 1]!) - Math.max(now["from"]!, top)) / heights[i]!.more));
    }
    // how much shorter the surface is than it will be
    list.style.setProperty("--xpui-radio-group-short", `${ends.at(-1)! - tops.at(-1)!}px`);
    const margin = "var(--xpui-radio-group-margin)";
    copy.style.clipPath = `inset(calc(${margin} + ${now["from"]!}px) ${margin} calc(100% - ${margin} - ${now["to"]!}px) round var(--xpui-radio-group-inner))`;
  }

  /** From here on the stylesheet says it all. */
  function rest(): void {
    if (!move) return;
    move = undefined;
    cut.set(cut.now); // whatever is still on its way stops
    block.removeAttribute("data-xpui-moving");
    list.style.removeProperty("--xpui-radio-group-short");
    copy.style.clipPath = "";
    for (const { row, head, more } of drawn) {
      row.style.translate = head.style.translate = "";
      if (more) more.style.translate = more.style.opacity = "";
    }
  }

  /** In the copy every addition has its size, whichever is chosen. */
  function measure(): Heights[] {
    const tall = (part: HTMLElement | undefined): number => (part ? pointIn(part, { clientX: 0, clientY: 0 }).height : 0);
    return drawn.map(({ head, more }) => ({ head: tall(head), more: tall(more) }));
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
    if (move) {
      move.end = end;
      cut.set({}); // the rows are laid out for the new choice already, and stay where they were
    } else {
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
    copy?.remove();
    ({ copy, drawn } = copyRows(list));
    block.append(copy);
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

  const lights = new WeakMap<HTMLElement, Light>();
  let touched: Element | null = null;
  let held: Drawn | undefined;
  const labelOf = ({ row }: Drawn): HTMLElement => row.querySelector<HTMLElement>(".xpui-radio-group__head")!;
  const isOn = (label: HTMLElement, { clientX, clientY }: Point): boolean => {
    const { left, right, top, bottom } = label.getBoundingClientRect();
    return clientX >= left && clientX < right && clientY >= top && clientY < bottom;
  };
  function letGo(): void {
    if (!held) return;
    lights.get(held.face)?.leave();
    held.row.removeAttribute("data-xpui-held");
    held = undefined;
  }
  list.addEventListener("pointerdown", ({ target }) => void (touched = target as Element | null), { signal, capture: true });
  // a script may have chosen one without a word. Whoever presses then sets off from what they see
  for (const type of ["pointerdown", "keydown"]) list.addEventListener(type, () => void (chosen() !== known && put()), { signal, capture: true });
  onTouch(list, signal, {
    press(at) {
      const one = at && drawn.find((each) => labelOf(each).contains(touched));
      const input = one && inputOf(one.row);
      // a link in the words is pressed by itself
      if (!input || input.checked || input.matches(":disabled") || touched?.closest("a, button")) return;
      held = one;
      one.row.setAttribute("data-xpui-held", "");
      if (!lights.has(one.face)) lights.set(one.face, createLight([{ layer: one.face }], signal));
      lights.get(one.face)!.hold(at);
    },
    drag(at) {
      if (!held) return;
      if (isOn(labelOf(held), at)) lights.get(held.face)!.follow(at);
      else letGo();
    },
    release: letGo,
  }, []);

  // rows that come, go or say something else are drawn again. The light in a row is ours
  const changes = new MutationObserver((records) => {
    if (records.some(({ target }) => !drawn.some(({ face }) => face === target))) drawAgain();
  });
  changes.observe(list, { subtree: true, childList: true, characterData: true, attributeFilter: ["hidden"] });
  signal.addEventListener("abort", () => {
    changes.disconnect();
    letGo();
    rest();
    copy.remove();
    said.textContent = "";
  });

  drawAgain();
  keepApart(list, inputs, signal, put);

  return {
    /** For when a script has chosen one itself, which no event tells: the highlight goes there. */
    refresh: go,
  };
});
