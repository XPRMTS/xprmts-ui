import { onReset, onReturn } from "../../behaviours/form-reset.ts";
import { createSprings, millisecondsOf } from "../../behaviours/springs.ts";
import { createMount } from "../../core/runtime/index.ts";
import { defineSpring } from "../../core/spring.ts";
import { times } from "../../tokens/motion.ts";
import { countWords, fillOf } from "./fill.ts";

export const defaults = {
  /** Milliseconds from one box to the next when the box for all sets them off. */
  stepMs: 24,
  /** What stands beside the box for all. */
  count: "{on} of {all}",
};

const across = defineSpring(900, 1);
/** A long list is over as soon as a short one: nobody waits for the last row. */
const LONGEST_MS = 240;

interface Crossing {
  readonly to: number;
  /** Sends the fill there from where it is, after a while if it is not its turn yet. */
  go(to: number, wait?: number): void;
  put(to: number): void;
}

/**
 * Every box is the browser's own, and at rest its look hangs on `:checked` alone, whoever ticked it. This adds two things:
 * the fill on its way across, and the box that stands for all the others, which is as full as the list is.
 */
export const mount = createMount(defaults, ({ root, options, motion, signal }) => {
  /** The boxes whose fill is on its way. */
  const crossings = new Map<HTMLInputElement, Crossing>();
  /** How full each was last told to be: when the event comes, a box has changed already. */
  const known = new WeakMap<HTMLInputElement, number>();

  const isOn = (box: HTMLInputElement): number => (box.checked ? 1 : 0);
  const boxes = (): HTMLInputElement[] => Array.from(root.querySelectorAll<HTMLInputElement>(".xpui-checkbox__input"));
  const boxForAll = (): HTMLInputElement | null => root.querySelector<HTMLInputElement>("[data-xpui-all] > .xpui-checkbox__input");
  /** On the drawing beside it, not on the row: in every frame a browser works out anew only what is inside. */
  const styleOf = (box: HTMLInputElement): CSSStyleDeclaration => (box.nextElementSibling as HTMLElement).style;
  /** The others, without the ones that are off: those don't count and don't change. In a list that is off they still don't. */
  function counted(all: HTMLInputElement): HTMLInputElement[] {
    const off = all.matches(":disabled") ? "[disabled]" : ":disabled";
    return boxes().filter((box) => box !== all && !box.matches(off));
  }

  /** What is drawn at rest: nothing of ours, but for the box for all. The stylesheet can't count. */
  function rest(box: HTMLInputElement, at: number): void {
    const style = styleOf(box);
    if (box === boxForAll()) style.setProperty("--xpui-checkbox-at", String(at));
    else style.removeProperty("--xpui-checkbox-at");
  }

  function cross(box: HTMLInputElement, from: number): Crossing {
    let to = from;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // one ear for all of them, below: a crossing comes and goes, and what listens to `motion` stays
    const quiet = { get reduced() { return motion.reduced; }, onChange() {} };
    const fill = createSprings({ root, motion: quiet, signal }, { at: from }, draw);

    function draw({ at }: { readonly at: number }): void {
      if (crossings.get(box) !== crossing) return;
      if (at === to) {
        crossings.delete(box);
        return rest(box, to);
      }
      styleOf(box).setProperty("--xpui-checkbox-at", String(at));
    }

    const crossing: Crossing = {
      get to() {
        return to;
      },
      go(next, wait = 0) {
        clearTimeout(timer);
        to = next;
        if (wait === 0 || motion.reduced) fill.to({ at: to }, across);
        else timer = setTimeout(() => crossing.go(next), wait);
        draw(fill.now); // until it is its turn it stands as it was
      },
      put(next) {
        clearTimeout(timer);
        fill.set({ at: (to = next) });
      },
    };
    crossings.set(box, crossing);
    return crossing;
  }

  function go(box: HTMLInputElement, to: number, wait?: number): void {
    const from = known.get(box) ?? to;
    known.set(box, to);
    const crossing = crossings.get(box) ?? (from === to ? undefined : cross(box, from));
    if (crossing) crossing.go(to, wait);
    else rest(box, to);
  }
  /** Without a movement: how it opens, and what a form or the browser has put back. */
  function put(box: HTMLInputElement, to: number): void {
    known.set(box, to);
    crossings.get(box)?.put(to);
    rest(box, to);
  }

  /** The box for all follows the others. It never says more than they do. */
  function count(show = go): void {
    const all = boxForAll();
    if (!all) return;
    const others = counted(all);
    const on = others.filter(({ checked }) => checked).length;
    all.checked = on > 0 && on === others.length;
    all.indeterminate = on > 0 && !all.checked;
    show(all, fillOf(on, others.length));
    const words = root.querySelector(".xpui-checkbox__count");
    const said = countWords(options.count, on, others.length);
    if (words && words.textContent !== said) words.textContent = said;
  }

  /** One after another down the list, so that it reads as one movement. */
  function goAll(changed: readonly HTMLInputElement[]): void {
    const asked = root.ownerDocument.defaultView?.getComputedStyle(root).getPropertyValue("--xpui-time-micro") ?? "";
    const pace = (millisecondsOf(asked) ?? times.micro) / times.micro; // as fast as the page wants things
    const step = Math.min(Math.max(0, options.stepMs), LONGEST_MS / changed.length) * pace;
    for (const [i, box] of changed.entries()) go(box, isOn(box), step * i);
  }

  function putAll(): void {
    const all = boxForAll();
    for (const box of boxes()) if (box !== all) put(box, isOn(box));
    count(put);
  }

  function refresh(): void {
    if (signal.aborted) return;
    const all = boxForAll();
    const changed = boxes().filter((box) => box !== all && known.get(box) !== isOn(box));
    goAll(changed);
    tell(changed);
    count();
  }

  // "input" comes first, so whoever hears "change" finds every box right already
  root.addEventListener("input", ({ target }) => {
    const box = boxes().find((one) => one === target);
    if (!box) return;
    if (box === boxForAll()) {
      const changed = counted(box).filter((other) => other.checked !== box.checked);
      for (const other of changed) {
        known.set(other, isOn(other));
        other.checked = box.checked;
      }
      goAll(changed);
      tell(changed);
    } else {
      known.set(box, 1 - isOn(box));
      go(box, isOn(box));
    }
    count();
  }, { signal });

  // a Space that went down somewhere else and is still held when the focus arrives here: it was never meant for this box
  let pressed: EventTarget | null = null;
  root.addEventListener("keydown", (event) => {
    const { key, repeat, target } = event;
    if (key !== " " || !boxes().some((one) => one === target)) return;
    if (!repeat) pressed = target;
    else if (pressed !== target) event.preventDefault();
  }, { signal });
  root.addEventListener("focusout", () => void (pressed = null), { signal });

  /** Once it was refused, or the browser counts it as wrong, a screen reader is told so for as long as it is true. */
  const refused = globalThis.CSS?.supports("selector(:user-invalid)") ? "[aria-invalid], :user-invalid" : "[aria-invalid]";
  function tell(changed: readonly HTMLInputElement[]): void {
    for (const box of changed) if (box.matches(refused)) box.setAttribute("aria-invalid", String(!box.checked));
  }
  const tellOne = ({ target }: Event): void => tell(boxes().filter((box) => box === target));
  root.addEventListener("change", tellOne, { signal });
  root.addEventListener("invalid", tellOne, { signal, capture: true });

  /** How each came, also one that came later: a reset goes back to that. */
  const sent = new WeakMap<HTMLInputElement, string | null>();
  function learn(): void {
    for (const box of boxes()) if (!sent.has(box)) sent.set(box, box.getAttribute("aria-invalid"));
  }

  onReset(root, signal, boxes, (back) => {
    for (const box of back) {
      const invalid = sent.get(box) ?? null;
      if (invalid === null) box.removeAttribute("aria-invalid");
      else box.setAttribute("aria-invalid", invalid);
    }
    putAll();
  });
  onReturn(root, signal, () => {
    putAll();
    tell(boxes());
  });

  motion.onChange(() => {
    for (const crossing of crossings.values()) crossing.go(crossing.to);
  });
  // an iPhone shows `:active` only where something listens for a finger
  root.addEventListener("touchstart", () => {}, { signal, passive: true });

  const changes = new MutationObserver(() => {
    learn();
    count();
  });
  changes.observe(root, { subtree: true, childList: true, attributeFilter: ["disabled"] });
  signal.addEventListener("abort", () => {
    changes.disconnect();
    for (const [box, { to }] of crossings) put(box, to);
  });

  learn();
  putAll();

  return {
    /** For when a script has ticked or emptied boxes itself, which no event tells: shows it, and counts again. */
    refresh,
  };
});
