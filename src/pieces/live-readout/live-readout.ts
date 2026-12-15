import { putBack } from "../../behaviours/attributes.ts";
import { createMount } from "../../core/runtime/index.ts";
import { mount as mountNumber } from "../rolling-number/rolling-number.ts";
import { mountStatusLights } from "../status-light/inside.ts";

export const defaults = {};

/** Milliseconds a screen reader is left in peace after it was told a number. The newest one waits, the ones between are never read. */
const PEACE = 10_000;

export type ReadoutState = "live" | "stopped" | "trouble";
/** What the light shows for each. */
export const LIGHTS = { live: "online", stopped: "offline", trouble: "away" } as const satisfies Record<ReadoutState, string>;
const STATE = "data-xpui-state";
const HELD = "data-xpui-held";
const WORDS = { live: "", stopped: "Stopped", trouble: "Trouble" } as const;

/** Up, down or level: what the words say that it did. */
export const trendOf = (change: string): "up" | "down" | "level" => (/^\s*\+/.test(change) ? "up" : /^\s*[-−]/.test(change) ? "down" : "level");
/** The light never says it alone: without words of the page's own there is one of ours. */
export const wordsOf = (change: string, state: ReadoutState): string => change || WORDS[state];

/** What a screen reader hears. */
export const saidOf = (label: string, number: string, unit: string, says: string): string => `${label}: ${number}${unit && ` ${unit}`}${says && `, ${says}`}`;

export const mount = createMount(defaults, ({ root, signal }) => {
  const page = root.ownerDocument;
  const part = (name: string): HTMLElement | null => root.querySelector(`.xpui-live-readout__${name}`);
  const [label, number, unit, change, said] = ["label", "number", "unit", "change", "said"].map(part);
  const [line, button] = [part("line"), part("hold")];
  const digitsIn = (element: HTMLElement | null | undefined): HTMLElement | null => element?.querySelector<HTMLElement>(".xpui-rolling-number") ?? null;
  const digits = digitsIn(number);
  const rolls = digits ? mountNumber(digits) : undefined;
  const small = digitsIn(part("running"));
  /** The small number, from the first time that somebody holds the large one. */
  let runs: ReturnType<typeof mountNumber> | undefined;
  const [light] = mountStatusLights(root, signal);
  const text = (element: HTMLElement | null | undefined): string => element?.textContent?.trim() ?? "";
  const read = (): ReadoutState => (["stopped", "trouble"] as const).find((state) => state === root.getAttribute(STATE)) ?? "live";
  let waits: ReturnType<typeof setTimeout> | undefined;
  let news = false;
  let isHeld = false;
  const shown = (): string => rolls?.value() ?? text(number);
  /** The newest number, also while an older one is held. */
  let latest = shown();

  function say(): void {
    waits = undefined;
    if (!news || isHeld) return; // whoever holds a number is reading it
    news = false;
    const words = saidOf(text(label), latest, text(unit), text(change));
    if (said && said.textContent !== words) said.textContent = words; // the same words again would be heard again
    waits = setTimeout(say, PEACE);
  }

  function show(value: string): void {
    if (rolls) rolls.set(value);
    else if (number) number.textContent = value;
  }

  function hold(on: boolean): void {
    if (on === isHeld || signal.aborted) return;
    isHeld = on;
    if (on && small) {
      if (runs) runs.set(latest);
      else {
        small.querySelector(".xpui-rolling-number__said")!.textContent = latest;
        runs = mountNumber(small);
      }
    }
    if (on) root.setAttribute(HELD, "");
    else root.removeAttribute(HELD);
    button?.setAttribute("aria-pressed", String(on));
    if (on) return;
    show(latest); // all that it has missed, in one movement
    if (waits === undefined) say();
  }

  putBack(signal, [[button, "aria-pressed", "hidden"]]);
  button?.removeAttribute("hidden");
  button?.addEventListener("click", () => hold(!isHeld), { signal });
  button?.addEventListener("keydown", (event) => void (event.repeat && event.key === "Enter" && event.preventDefault()), { signal });
  // its digits are strips that roll, and nobody can mark those: the keys for copying take the number that is held
  page.addEventListener("copy", (event) => {
    const at = page.activeElement;
    if (!isHeld || !root.isConnected || event.defaultPrevented || page.getSelection()?.isCollapsed === false || (at && at !== page.body && !root.contains(at))) return;
    event.clipboardData?.setData("text/plain", shown());
    event.preventDefault();
  }, { signal });

  signal.addEventListener("abort", () => {
    clearTimeout(waits);
    isHeld = false;
    root.removeAttribute(HELD);
    show(latest);
    rolls?.destroy();
    runs?.destroy();
  });

  return {
    /**
     * Shows a number as you have written it, and how it changed. The words belong to their number: without new ones there are none.
     * Nothing comes in any more: `set(null, "Stopped at 11:20", "stopped")`. The number stays, and the next one makes it live again.
     */
    set(value: string | number | null, how = "", state: ReadoutState = "live"): void {
      if (signal.aborted) return;
      if (value !== null) latest = String(value);
      if (isHeld) runs?.set(latest);
      else show(latest);
      if (change) change.textContent = wordsOf(how, state);
      line?.setAttribute("data-xpui-trend", trendOf(how));
      if (state === "live") root.removeAttribute(STATE);
      else root.setAttribute(STATE, state);
      light?.set(LIGHTS[state]);
      news = true;
      if (waits === undefined) say();
    },
    /** Keeps the large number still, as a press on it does, or lets it go. */
    hold,
    /** The newest there is, also while an older number is held. */
    now: (): { number: string; change: string; state: ReadoutState } => ({ number: latest, change: text(change), state: read() }),
  };
});
