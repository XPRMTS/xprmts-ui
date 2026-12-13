import { createMount } from "../../core/runtime/index.ts";
import { mountSwitches } from "../switch/inside.ts";
import { WORDS } from "./words.ts";

export const defaults = {};

/** The visitor's own choice in this browser. No key is "follow the device". */
export const STORAGE_KEY = "xpui.motion";
/** Sent on the page's document each time the page's stillness or the choice changes. `detail`: `{ still, choice }`. */
export const MOTION_SWITCH_EVENT = "xpui-motion-switch";
/** On the html element: the choice the page stands in. The head line writes it before the first frame. */
export const CHOICE_ATTRIBUTE = "data-xpui-motion-switch";

/** `device`: nothing was chosen, so the device decides. `still` or `moving`: the visitor's own, which wins both ways. */
export type Choice = "device" | "still" | "moving";

/** What the page was last told, so that several copies, or a device and a press, tell it once. */
const told = new WeakMap<Document, { readonly choice: Choice; readonly still: boolean }>();

const asChoice = (value: unknown): Choice => (value === "still" || value === "moving" ? value : "device");

/**
 * `localStorage` is not there in some private modes and when a visitor blocks it: then the choice holds for this page only.
 * Anything but `still` or `moving` is no choice, and is taken out so that nothing else stays under the key.
 */
function stored(view: Window): Choice {
  try {
    const value = view.localStorage.getItem(STORAGE_KEY);
    const choice = asChoice(value);
    if (value !== null && choice === "device") view.localStorage.removeItem(STORAGE_KEY);
    return choice;
  } catch {
    return "device";
  }
}

function keep(view: Window, choice: Choice): void {
  try {
    if (choice === "device") view.localStorage.removeItem(STORAGE_KEY);
    else view.localStorage.setItem(STORAGE_KEY, choice);
  } catch {
    // this page holds it, and the next one does not
  }
}

/** A CSS transition that is under way keeps the duration it began with, and a page's own may not follow the tokens: land it. */
function land(page: Document): void {
  const Transition = (page.defaultView as (Window & { CSSTransition?: typeof CSSTransition }) | null)?.CSSTransition;
  if (!Transition || typeof page.getAnimations !== "function") return;
  for (const running of page.getAnimations()) {
    if (!(running instanceof Transition)) continue;
    try {
      running.finish();
    } catch {
      // one that cannot be finished (a page paused it) is the page's own
    }
  }
}

/**
 * Puts the choice on the html element, where the token sheet and every piece hear it, and tells the page once. `still` and
 * `moving` are the classes the library already answers to; the attribute says which of the three the page stands in.
 */
function settle(page: Document, system: MediaQueryList, choice: Choice): void {
  const html = page.documentElement;
  html.classList.toggle("still", choice === "still");
  html.classList.toggle("moving", choice === "moving");
  html.setAttribute(CHOICE_ATTRIBUTE, choice);
  const still = choice === "device" ? system.matches : choice === "still";
  const before = told.get(page);
  if (before?.choice === choice && before.still === still) return;
  told.set(page, { choice, still });
  if (still && before && !before.still) land(page);
  page.dispatchEvent(new CustomEvent(MOTION_SWITCH_EVENT, { detail: { still, choice } }));
}

/**
 * The library's switch, with one meaning: "Reduce motion". It puts `still` on the html element, which every piece already
 * hears, and remembers the visitor's choice. Without a choice the device decides, and the line under the name says which it is.
 * A choice wins both ways: `moving` keeps a page moving that the device would hold still. Setting it back to what the device
 * says forgets the choice.
 */
export const mount = createMount(defaults, ({ root, signal }) => {
  const page = root.ownerDocument.defaultView ? root.ownerDocument : document;
  const view = page.defaultView!;
  const html = page.documentElement;
  const system = view.matchMedia("(prefers-reduced-motion: reduce)");
  const input = root.querySelector<HTMLInputElement>(".xpui-switch__input")!;
  const lineOn = root.querySelector<HTMLElement>(".xpui-switch__is-on")!;
  const lineOff = root.querySelector<HTMLElement>(".xpui-switch__is-off")!;

  const choice = (): Choice => asChoice(html.getAttribute(CHOICE_ATTRIBUTE));
  const isStill = (): boolean => (choice() === "device" ? system.matches : choice() === "still");

  /** The page is what the visitor chose, as the head line left it, or is made so now: a page without the head line comes late. */
  const first = stored(view);
  if (!html.hasAttribute(CHOICE_ATTRIBUTE) || choice() !== first) settle(page, system, first);
  else if (!told.has(page)) told.set(page, { choice: first, still: isStill() });

  function draw(): void {
    const own = choice() !== "device";
    input.checked = isStill();
    lineOn.textContent = own ? WORDS.on.saved : WORDS.on.device;
    lineOff.textContent = own ? WORDS.off.saved : WORDS.off.device;
  }

  // in capture, so that the page is already still when the switch's own handler moves its slice
  root.addEventListener(
    "input",
    (event) => {
      if (event.target !== input) return;
      const chosen: Choice = input.checked === system.matches ? "device" : input.checked ? "still" : "moving";
      keep(view, chosen);
      settle(page, system, chosen);
    },
    { signal, capture: true },
  );
  // every copy on the page draws what the page stands in, whoever it was that changed it
  page.addEventListener(MOTION_SWITCH_EVENT, draw, { signal });
  system.addEventListener("change", () => settle(page, system, choice()), { signal });
  // another tab of the same site
  view.addEventListener(
    "storage",
    ({ key }) => {
      if (key === STORAGE_KEY || key === null) settle(page, system, stored(view));
    },
    { signal },
  );

  draw();
  mountSwitches(root, signal);
  root.setAttribute("data-xpui-set", "");
  signal.addEventListener("abort", () => root.removeAttribute("data-xpui-set"));

  return {
    /** What the visitor chose: `device` when nothing. */
    get choice(): Choice {
      return choice();
    },
    /** Whether the page is held still, for this visitor. */
    get still(): boolean {
      return isStill();
    },
  };
});
