import { ownId, putBack } from "../../behaviours/attributes.ts";
import { pointIn } from "../../behaviours/point.ts";
import type { Point } from "../../behaviours/touch.ts";
import { createMount } from "../../core/runtime/index.ts";
import { times } from "../../tokens/motion.ts";
import { events as menuEvents, mount as mountMenu } from "../menu/menu.ts";

export const defaults = { holdMs: 500 };

/** What it tells the page, on its root. `value` is the choice, `file` the `data-xpui-value` of the file it was made on. */
export const events = { choose: "xpui-right-click-menu-choose" } as const;

/** A finger that moves further than this many px is scrolling the page, not pressing. */
const SLOP = 10;
/** The key also sends a contextmenu event in some browsers, a moment after its keydown: the menu is open by then. */
const KEY_MS = 700;
const FILE = ".xpui-right-click-menu__file";

/**
 * A list of things that each have a menu, where they are pointed at: the browser's own right click, a finger that rests,
 * and Shift+F10 or the menu key on the focused one. The menu is the library's menu, hung from a point that moves to the place.
 */
export const mount = createMount(defaults, ({ root, options, signal }) => {
  const host = root.querySelector<HTMLElement>(".xpui-menu")!;
  const opener = host.querySelector<HTMLElement>(".xpui-menu__opener")!;
  const panel = host.querySelector<HTMLElement>(".xpui-menu__panel")!;
  const page = root.ownerDocument;
  const menu = mountMenu(host);
  signal.addEventListener("abort", menu.destroy);
  const hint = root.querySelector<HTMLElement>(".xpui-right-click-menu__hint")!;
  const filesList = [...root.querySelectorAll<HTMLElement>(FILE)];
  putBack(signal, [[opener, "inert"], [panel, "aria-label"], [hint, "id"], ...filesList.map((one) => [one, "aria-describedby"] as const)]);
  const hintId = ownId(hint); // two copies on one page have the same id
  for (const one of filesList) one.setAttribute("aria-describedby", hintId);
  opener.setAttribute("inert", ""); // it is only the point that the menu hangs from: the file has the focus, and gets it back

  let file: HTMLElement | undefined; // the one that was pressed, lit while the menu is there
  let keyedAt = -Infinity;
  let held = false; // a finger opened it, and is still down or has just come up: the mouse events it sends after it are not presses
  let press: { readonly pointer: number; readonly from: Point; readonly wait: ReturnType<typeof setTimeout> } | undefined;

  const fileOf = (target: EventTarget | null): HTMLElement | null => (target as Element | null)?.closest?.<HTMLElement>(FILE) ?? null;

  /** `byKey`: the first choice has the focus at once. By hand nothing is lit until the pointer is on one. */
  function openAt(target: HTMLElement, at: Point, byKey = false): void {
    menu.close();
    const { x, y } = pointIn(host, at);
    host.style.setProperty("--xpui-right-click-menu-x", `${x}px`);
    host.style.setProperty("--xpui-right-click-menu-y", `${y}px`);
    file?.removeAttribute("data-xpui-target");
    host.style.setProperty("--xpui-right-click-menu-row-y", `${target.offsetTop}px`);
    host.style.setProperty("--xpui-right-click-menu-row-h", `${target.offsetHeight}px`);
    file = target;
    file.setAttribute("data-xpui-target", "");
    panel.setAttribute("aria-label", `Options for ${target.firstElementChild!.textContent}`);
    target.focus({ preventScroll: true }); // where the focus goes back to
    menu.open();
    if (byKey) menu.point(host.querySelector(".xpui-menu__item")?.getAttribute("data-xpui-value") ?? undefined);
  }

  root.addEventListener("contextmenu", (event) => {
    const target = fileOf(event.target);
    if (host.contains(event.target as Node)) return event.preventDefault(); // no menu on the menu
    if (!target) return; // the browser's own
    event.preventDefault();
    // a finger that rests is on its way to this: the timer has no more to do, and the mouse events after it are not presses
    if ((event as PointerEvent).pointerType === "touch") {
      clearTimeout(press?.wait);
      held = true;
    }
    // a finger that has rested has opened it already; so has the key
    if (event.timeStamp - keyedAt < KEY_MS || (menu.isOpen && (event as PointerEvent).pointerType === "touch")) return;
    openAt(target, event);
  }, { signal });

  root.addEventListener("keydown", (event) => {
    const target = fileOf(event.target);
    if (!target || target !== event.target || event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.key !== "ContextMenu" && !(event.key === "F10" && event.shiftKey)) return;
    event.preventDefault();
    keyedAt = event.timeStamp;
    const { left, bottom } = target.getBoundingClientRect();
    openAt(target, { clientX: left + 24, clientY: bottom }, true); // under the file, which stays lit above the rest
  }, { signal });

  // a finger that rests opens it; one that moves first is scrolling, and nothing has been taken from it
  const stop = (): void => {
    clearTimeout(press?.wait);
    press = undefined;
  };
  root.addEventListener("pointerdown", (event) => {
    const target = fileOf(event.target);
    stop();
    if (!target || event.pointerType !== "touch" || !event.isPrimary) return;
    const from = { clientX: event.clientX, clientY: event.clientY };
    press = {
      pointer: event.pointerId,
      from,
      wait: setTimeout(() => {
        held = true;
        if (!menu.isOpen) openAt(target, from);
      }, options.holdMs),
    };
  }, { signal });
  // a finger that rested is followed, in some browsers, by mouse events with a press in them (`detail` above 0): one on the file would take
  // the focus from the menu. A key or a script that clicks sends 0, and is never held back. Nor is anything once 320ms have passed
  page.addEventListener("pointerdown", () => (held = false), { signal, capture: true });
  page.addEventListener("keydown", () => (held = false), { signal, capture: true });
  for (const type of ["mousedown", "mouseup", "click"]) {
    page.addEventListener(type, (event) => held && (event as MouseEvent).detail > 0 && (event.preventDefault(), event.stopPropagation()), { signal, capture: true });
  }
  page.addEventListener("pointerup", () => held && setTimeout(() => (held = false), times.quick), { signal, capture: true });
  page.addEventListener("pointermove", ({ pointerId, clientX, clientY }) => {
    if (press && !menu.isOpen && pointerId === press.pointer && Math.hypot(clientX - press.from.clientX, clientY - press.from.clientY) > SLOP) stop();
  }, { signal });
  for (const type of ["pointerup", "pointercancel"]) page.addEventListener(type, (event) => (event as PointerEvent).pointerId === press?.pointer && stop(), { signal });
  // once it is open the finger that opened it does not scroll the page under it
  root.addEventListener("touchmove", (event) => press && menu.isOpen && event.cancelable && event.preventDefault(), { signal, passive: false });

  host.addEventListener(menuEvents.toggle, (event) => {
    const { open, reason } = (event as CustomEvent<{ open: boolean; reason?: string }>).detail;
    const closing = file;
    // a press on bare ground takes the focus to nowhere, after the menu has given it back: the file has it again
    if (!open && reason === "outside") setTimeout(() => page.activeElement === page.body && closing?.focus({ preventScroll: true }));
  }, { signal });
  host.addEventListener(menuEvents.choose, (event) => {
    const { value } = (event as CustomEvent<{ value: string | null }>).detail;
    root.dispatchEvent(new CustomEvent(events.choose, { bubbles: true, detail: { value, file: file?.getAttribute("data-xpui-value") ?? null } }));
  }, { signal });

  signal.addEventListener("abort", () => {
    stop();
    file?.removeAttribute("data-xpui-target");
  });

  return {
    get isOpen() {
      return menu.isOpen;
    },
    close: (): void => menu.close(),
  };
});
