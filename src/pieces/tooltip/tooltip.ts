import { ownId, putBack } from "../../behaviours/attributes.ts";
import { onEscape } from "../../behaviours/dismiss.ts";
import { ADRIFT, createFloating, type Side } from "../../behaviours/floating.ts";
import { fading } from "../../behaviours/opener.ts";
import { pointIn } from "../../behaviours/point.ts";
import { createSprings } from "../../behaviours/springs.ts";
import { createMount, isByKey } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";

/** `wait` in milliseconds: how long a pointer rests on a tool before its name comes. */
export const defaults = { side: "above", wait: 40 };

/** It can be read from its first frame on: what is still to come is the last of its growth. To the eye, a fade is a wait as well. */
const COMES = 0.65;

/** The way from one tool to the next, or onto the name itself, may lead over the page. */
const LEAVE_MS = 120;
/** A finger that rests this long wants to read. A shorter tap is a press. */
const HOLD_MS = 260;
/** A finger that moves further than this many px before that scrolls the page. */
const SLOP = 8;
/** How far above or below the row a finger may be that slides along it. */
const BESIDE = 48;
/** A spring takes as long again for its last hundredth, and by then there is nothing left to see. */
const GONE = 0.006;
/** How many px further off it stands above a thumb. */
const THUMB = 26;

/** Who asked for the name. */
type By = "pointer" | "key" | "thumb" | "script";

const TOOL = ".xpui-tooltip__tool";

/**
 * One name plate for a whole row of tools: it comes at the tool that is pointed at, or that the keyboard is on, and runs along
 * to the next. It takes no focus, closes nothing else, and has nothing in it that can be pressed.
 */
export const mount = createMount(defaults, ({ root, options, motion, signal }) => {
  const plate = root.querySelector<HTMLElement>(".xpui-tooltip__plate")!;
  const word = plate.querySelector<HTMLElement>(".xpui-tooltip__word")!;
  const key = plate.querySelector<HTMLElement>(".xpui-tooltip__key")!;
  const tools = [...root.querySelectorAll<HTMLElement>(TOOL)];
  const page = root.ownerDocument;
  const stands = !plate.hasAttribute("popover"); // in a place of its own, and never over the page

  // `title` is there for a page without JavaScript. The browser would show it as well, on top of this one
  const says = new Map(tools.map((tool) => [tool, tool.getAttribute("title") ?? tool.getAttribute("aria-label") ?? ""]));
  const written = [word, key].map((part) => [part, part.textContent] as const);
  putBack(signal, [[root, "data-xpui-at"], [plate, "id"], ...tools.map((tool) => [tool, "title", "aria-label", "aria-describedby", "data-xpui-named"] as const)]);
  for (const tool of tools) {
    tool.removeAttribute("title");
    if (!tool.hasAttribute("aria-label") && !tool.textContent?.trim()) tool.setAttribute("aria-label", says.get(tool)!); // it was the only name there was
  }
  ownId(plate);

  let named: HTMLElement | undefined;
  let by: By = "script";
  let timer: ReturnType<typeof setTimeout> | undefined; // until it comes, or until it goes
  let shown: AbortController | undefined; // for as long as Escape is for it
  let isOver = false; // a pointer is on the row
  let press: { readonly x: number; readonly y: number } | undefined; // of a finger
  let held = false; // and that finger only wanted to read

  const way = createSprings({ root, motion, signal }, { x: 0, y: 0 }, ({ x, y }) => {
    root.style.setProperty("--xpui-tooltip-x", `${x}px`);
    root.style.setProperty("--xpui-tooltip-y", `${y}px`);
  });
  const fade = createSprings(fading({ root, motion, signal }), { open: 0 }, ({ open }) => {
    root.style.setProperty("--xpui-tooltip-open", String(open));
    if (named || open > GONE || !root.hasAttribute("data-xpui-at")) return;
    root.removeAttribute("data-xpui-at");
    floating?.hide();
    if (open > 0) fade.set({ open: 0 });
  });

  // it hangs from this frame, which goes from tool to tool
  const frame = page.createElement("span");
  const floating = stands
    ? undefined
    : createFloating({ opener: frame, panel: plate, signal }, { side: options.side as Side, align: "center", gap: "--xpui-tooltip-gap" }, ({ side }) => root.setAttribute("data-xpui-at", side));
  if (floating) {
    frame.className = "xpui-tooltip__frame";
    root.append(frame);
  }

  /**
   * In a place of its own it keeps inside the row's width. The room above or below the row is the stylesheet's, so it stands
   * right there when the spacing changes: only what is different from the nearest tools is written. It is held at the side of the
   * row, so one with two lines grows away from it.
   */
  let stood = 0; // how far down that is
  function standAt({ offsetLeft, offsetTop, offsetWidth }: HTMLElement, lift: number): void {
    const left = Math.max(0, Math.min(offsetLeft + (offsetWidth - plate.offsetWidth) / 2, root.offsetWidth - plate.offsetWidth));
    const isBelow = options.side === "below";
    const away = isBelow ? tools.at(-1)!.offsetTop - offsetTop - lift : offsetTop - tools[0]!.offsetTop - lift;
    stood = isBelow ? -away : away;
    Object.assign(plate.style, { inset: "auto", left: `${left}px`, [isBelow ? "top" : "bottom"]: `calc(100% - var(--xpui-tooltip-tall) - ${away}px)` });
    root.setAttribute("data-xpui-at", options.side);
  }

  function place(tool: HTMLElement, lift: number): void {
    if (!floating) return standAt(tool, lift);
    const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = tool;
    Object.assign(frame.style, { left: `${offsetLeft}px`, top: `${offsetTop - lift}px`, width: `${offsetWidth}px`, height: `${offsetHeight + 2 * lift}px` });
    floating.show();
  }

  function unname(): void {
    named?.removeAttribute("data-xpui-named");
    if (named && named.getAttribute("aria-describedby") === plate.id) named.removeAttribute("aria-describedby");
    named = undefined;
  }

  /** The name has its new words and its new width at once, so that they always fit. Only the place moves. */
  function name(tool: HTMLElement, how: By): void {
    clearTimeout(timer);
    const words = says.get(tool)!;
    if (words === "") return hide();
    if (how !== "script") watchEscape();
    const isSame = tool === named && (how === "thumb") === (by === "thumb");
    by = how;
    if (signal.aborted || isSame) return;
    const { style } = plate;
    const runs = root.hasAttribute("data-xpui-at");
    const down = (): number => (stands ? stood : parseFloat(style.top));
    const from = { x: parseFloat(style.left) + way.now.x, y: down() + way.now.y };
    unname();
    named = tool;
    word.textContent = words;
    key.textContent = tool.getAttribute("data-xpui-key") ?? "";
    tool.setAttribute("data-xpui-named", "");
    // where the tool is called something else, this says more about it
    if (words !== tool.getAttribute("aria-label") && !tool.hasAttribute("aria-describedby")) tool.setAttribute("aria-describedby", plate.id);
    place(tool, how === "thumb" ? THUMB : 0);
    if (runs) {
      way.set({ x: from.x - parseFloat(style.left) || 0, y: from.y - down() || 0 });
      way.to({ x: 0, y: 0 }, springs.track);
    } else way.set({ x: 0, y: 0 });
    if (how === "key") fade.set({ open: 1 });
    else {
      if (fade.now.open < COMES) fade.set({ open: COMES });
      fade.to({ open: 1 }, springs.touch);
    }
  }

  function hide(): void {
    clearTimeout(timer);
    held = false;
    shown?.abort();
    shown = undefined;
    if (!named) return;
    unname();
    fade.to({ open: 0 }, springs.track);
  }

  /** Not for one that only stands there: the key is for something else on the page then. */
  function watchEscape(): void {
    if (shown || signal.aborted) return;
    shown = new AbortController();
    onEscape(plate, AbortSignal.any([shown.signal, signal]), hide);
  }

  const toolOf = (event: Event): HTMLElement | undefined => tools.find((tool) => tool === (event.target as Element).closest?.(TOOL));

  root.addEventListener("pointerover", (event) => {
    if (event.pointerType === "touch") return;
    clearTimeout(timer); // also on the plate itself: whoever wants to read it can go there
    isOver = true;
    const tool = toolOf(event);
    if (!tool) return;
    const how = isByKey(tool) ? "key" : "pointer";
    if (named) name(tool, how);
    else timer = setTimeout(() => name(tool, how), options.wait);
  }, { signal });
  root.addEventListener("pointerleave", (event) => {
    if (event.pointerType === "touch") return;
    clearTimeout(timer);
    isOver = false;
    timer = setTimeout(() => {
      const focused = tools.find(isByKey);
      if (focused) name(focused, "key");
      else hide();
    }, LEAVE_MS);
  }, { signal });

  root.addEventListener("focusin", (event) => {
    const tool = toolOf(event);
    if (tool && isByKey(tool)) name(tool, "key");
  }, { signal });
  root.addEventListener("focusout", ({ relatedTarget }) => {
    if (by === "key" && !tools.includes(relatedTarget as HTMLElement)) hide();
  }, { signal });

  // a finger has no way to point. It rests on a tool to read its name, and can slide along the row; a short tap is a press
  root.addEventListener("pointerdown", (event) => {
    clearTimeout(timer); // whoever presses knows what it is
    if (event.pointerType !== "touch") return;
    if (held) hide();
    const tool = toolOf(event);
    if (!tool || !event.isPrimary) return;
    press = pointIn(root, event);
    timer = setTimeout(() => {
      held = true;
      name(tool, "thumb");
    }, HOLD_MS);
  }, { signal });
  page.addEventListener("pointermove", (event) => {
    if (!press || !event.isPrimary) return;
    const { x, y } = pointIn(root, event);
    if (!held) {
      if (Math.hypot(x - press.x, y - press.y) > SLOP) clearTimeout(timer);
      return;
    }
    const tool = tools.find(({ offsetLeft: left, offsetTop: top, offsetWidth, offsetHeight }) => x >= left && x <= left + offsetWidth && y >= top - BESIDE && y <= top + offsetHeight + BESIDE);
    if (tool) name(tool, "thumb");
  }, { signal });
  for (const type of ["pointerup", "pointercancel"] as const) {
    page.addEventListener(type, (event) => {
      if (!press || !event.isPrimary) return;
      press = undefined;
      clearTimeout(timer);
      if (held) timer = setTimeout(hide, LEAVE_MS);
    }, { signal });
  }
  root.addEventListener("touchmove", (event) => held && event.cancelable && event.preventDefault(), { signal, passive: false });
  root.addEventListener("contextmenu", (event) => press && event.preventDefault(), { signal });
  // before the page hears it: letting go after reading presses nothing. One of the tools may be a bin
  root.addEventListener("click", (event) => {
    if (!held || event.detail === 0) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, { signal, capture: true });

  // a key that a name shows works while the focus is on the row, or while the pointer is and the focus is nowhere
  page.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.isComposing || event.repeat || event.ctrlKey || event.metaKey || event.altKey || !event.key) return;
    const { activeElement } = page;
    if (!root.contains(activeElement) && !(isOver && activeElement === page.body)) return;
    const tool = tools.find((one) => one.getAttribute("aria-keyshortcuts")?.toLowerCase() === event.key.toLowerCase());
    if (!tool) return;
    event.preventDefault();
    tool.click();
  }, { signal });

  plate.addEventListener(ADRIFT, hide, { signal });

  signal.addEventListener("abort", () => {
    clearTimeout(timer);
    frame.remove();
    for (const [part, text] of written) part.textContent = text;
    for (const property of ["--xpui-tooltip-open", "--xpui-tooltip-x", "--xpui-tooltip-y"]) root.style.removeProperty(property);
    for (const property of ["inset", "left", "top", "bottom"]) plate.style.removeProperty(property);
  });

  const first = tools.find((tool) => tool.hasAttribute("data-xpui-named"));
  if (stands && first) {
    name(first, "script");
    way.set({ x: 0, y: 0 });
    fade.set({ open: 1 });
  }

  return {
    /** Names the tool with that value, as a pointer does, and presses nothing. Without one, the name goes. */
    point(value?: string): void {
      const tool = value === undefined ? undefined : tools.find((one) => one.getAttribute("data-xpui-value") === value);
      if (tool) name(tool, "script");
      else hide();
    },
  };
});
