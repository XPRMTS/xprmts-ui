import { putBack } from "../../behaviours/attributes.ts";
import { createLight } from "../../behaviours/light.ts";
import { createSprings } from "../../behaviours/springs.ts";
import { onTouch } from "../../behaviours/touch.ts";
import { createMount } from "../../core/runtime/index.ts";
import { springs, times } from "../../tokens/motion.ts";
import { events } from "./constants.ts";

export { events };
export const defaults = {};

export interface Download {
  readonly signal: AbortSignal;
  progress(loaded: number, total?: number): void;
  done(): void;
  fail(words?: string): void;
}

/** Three digits at most. Rounding up could say the whole file was here. */
export function bytes(n: number): string {
  const units = ["B", "kB", "MB", "GB", "TB", "PB"];
  let i = 0;
  while (i < units.length - 1 && n >= 1000 ** (i + 1)) i++;
  const unit = 1000 ** i;
  const scale = i && n < 10 * unit ? 10 : 1;
  return `${Math.floor(n / (unit / scale)) / scale} ${units[i]}`;
}

const STATE = "data-xpui-state";

export const mount = createMount(defaults, ({ root, signal, motion }) => {
  const part = (name: string) => root.querySelector<HTMLElement>(`.xpui-download-button__${name}`)!;
  const [button, said, error] = [part("button"), part("said"), part("error")] as const;
  const faces = Array.from(part("faces").children);
  const progress = root.ownerDocument.createElement("progress");
  progress.className = "xpui-download-button__context";
  progress.setAttribute("aria-label", "Download progress");
  progress.hidden = true;
  root.append(progress);
  const block = button.querySelector<HTMLElement>(".xpui-button__block")!;
  const slice = button.querySelector<HTMLElement>(".xpui-button__slice")!;
  // The end slice can close while the first bytes come in from the other side.
  const fill = slice.cloneNode(false) as HTMLElement;
  fill.hidden = true;
  fill.className = "xpui-button__slice xpui-download-button__fill";
  fill.append(block.querySelector(".xpui-button__words")!.cloneNode(true));
  slice.parentNode!.append(fill);
  const counts = button.querySelectorAll<HTMLElement>(".xpui-download-button__count");
  const light = createLight([{ layer: block, on: "block" }, { layer: slice, on: "accent" }, { layer: fill, on: "accent" }], signal);
  putBack(signal, [[root, STATE], [button, "disabled", "data-xpui-held"],
    ...faces.map((face) => [face, "aria-hidden"] as const)]);
  button.setAttribute("data-xpui-held", "false");
  button.removeAttribute("disabled");

  let active: Download | undefined;
  let life: AbortController | undefined;
  let pause: ReturnType<typeof setTimeout> | undefined;
  let near = false;
  let held = false;
  let ceiling = 0;
  let loaded = 0; // what has arrived, and how much there will be (0 where it is not known): the number follows the fill, so it never runs ahead of it
  let total = 0;
  const moving = createSprings({ root, signal, motion }, { grown: 0, open: 0, share: 0 }, ({ grown, open, share }) => {
    button.style.setProperty("--xpui-button-grown", String(grown));
    button.style.setProperty("--xpui-button-open", String(open));
    const seen = Math.max(0, Math.min(ceiling, share));
    fill.style.setProperty("--xpui-download-button-share", String(seen));
    fill.hidden = !seen;
    fill.style.opacity = seen ? "1" : "0";
    fill.toggleAttribute("data-xpui-landed", seen === ceiling);
    if (total && root.getAttribute(STATE) === "working") amount(bytes(seen === ceiling ? loaded : Math.round(seen * total)));
  });
  function edge(): void {
    const ready = !root.hasAttribute(STATE);
    moving.to({ grown: !ready ? -7 : held ? 7 : near ? 4 : 0 }, springs.touch, { grown: 1 });
    moving.to({ open: ready && (held || near) ? 1 : 0 }, springs.track, { open: 3 });
  }
  function amount(text: string): void {
    for (const count of counts) if (count.textContent !== text) count.textContent = text;
  }
  function show(state: "" | "working" | "done" | "failed", result: string): void {
    if (state) root.setAttribute(STATE, state);
    else root.removeAttribute(STATE);
    // During the crossfade both faces can be visible. Only the new action should be announced.
    const current = part(state || "ready");
    for (const face of faces) {
      if (face === current) face.removeAttribute("aria-hidden");
      else face.setAttribute("aria-hidden", "true");
    }
    progress.hidden = state !== "working";
    if (progress.hidden) {
      progress.removeAttribute("value");
      progress.removeAttribute("max");
      progress.removeAttribute("aria-valuetext");
    }
    said.textContent = result;
    edge();
  }
  // The button is intrinsically sized. Even its widest wording fits inside this bound.
  const back = () => moving.to({ share: 0 }, springs.sheet, { share: 320 });
  function reset(stopped = false): void {
    clearTimeout(pause);
    active = undefined;
    life?.abort();
    show("", stopped ? "Download stopped." : "");
    back();
  }
  function start(): Download {
    if (active) return active;
    clearTimeout(pause);
    life?.abort();
    life = new AbortController();
    const run: Download = {
      signal: life.signal,
      progress(arrived, whole) {
        if (active !== run || !Number.isSafeInteger(arrived) || arrived < 0) return;
        const known = whole !== undefined && Number.isSafeInteger(whole) && whole > 0;
        [loaded, total] = [arrived, known ? whole : 0];
        // The gauge follows received bytes. The animated count can pass through dozens of values per chunk.
        if (known) {
          progress.setAttribute("max", String(whole));
          progress.setAttribute("value", String(Math.min(arrived, whole)));
        } else {
          progress.removeAttribute("value");
          progress.removeAttribute("max");
        }
        progress.setAttribute("aria-valuetext", bytes(arrived) + (known ? " of " + bytes(whole) : "") + " downloaded");
        ceiling = known ? Math.min(1, arrived / whole) : 0;
        moving.to({ share: ceiling }, springs.share, { share: 320 });
        if (!known) amount(bytes(arrived));
      },
      done() {
        if (active !== run) return;
        active = undefined;
        ceiling = 1;
        moving.to({ share: 1 }, springs.sheet, { share: 320 });
        show("done", "Download complete.");
      },
      fail(words) {
        if (active !== run) return;
        active = undefined;
        moving.set({ share: Math.min(ceiling, moving.now.share) });
        error.textContent = words?.trim() || "The download failed, so try again in a moment.";
        show("failed", error.textContent);
        if (motion.reduced) back();
        else pause = setTimeout(back, times.micro);
      },
    };
    if (signal.aborted) { life.abort(); return run; }
    active = run;
    [loaded, total] = [0, 0];
    amount("0 B");
    show("working", "Downloading.");
    back();
    return run;
  }

  onTouch(button, signal, {
    near(on) { near = on; edge(); },
    press(at) { held = true; button.setAttribute("data-xpui-held", "true"); light.hold(at); edge(); },
    release() { held = false; button.setAttribute("data-xpui-held", "false"); light.leave(); edge(); },
  });
  button.addEventListener("keydown", (e) => {
    if (e.repeat && (e.key === "Enter" || e.key === " ")) e.preventDefault();
  }, { signal });
  button.addEventListener("click", () => {
    const type = active ? events.stop : root.getAttribute(STATE) === "done" ? events.open : events.start;
    if (active) reset(true);
    root.dispatchEvent(new CustomEvent(type, { bubbles: true, detail: type === events.start ? start() : null }));
  }, { signal });
  motion.onChange((still) => {
    if (still && root.getAttribute(STATE) === "failed") { clearTimeout(pause); back(); }
  });
  signal.addEventListener("abort", () => {
    clearTimeout(pause);
    active = undefined;
    life?.abort();
    fill.remove();
    progress.remove();
    amount("0 B");
    said.textContent = error.textContent = "";
    for (const key of ["grown", "open"]) button.style.removeProperty(`--xpui-button-${key}`);
  });
  return {
    start, reset: () => { if (!signal.aborted) reset(); },
    progress: (loaded: number, total?: number) => active?.progress(loaded, total),
    done: () => active?.done(),
    fail: (words?: string) => active?.fail(words),
  };
});
