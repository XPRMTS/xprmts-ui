import { createSprings } from "../../behaviours/springs.ts";
import { createMount } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";

export const defaults = {
  /** "arrows": an arrow key opens the next tab at once. "enter": it only goes there, and Enter or Space opens it. */
  opens: "arrows",
};

/** A visitor has opened another tab. Detail: `{ index, from }` */
export const CHANGE = "xpui-tabs-change";

/** Of the neighbour, in a row that is swiped: so much of it is seen that there is clearly more. */
const PEEK = 32;

/**
 * Names on one quiet surface, and what the open one shows on another. At rest the stylesheet alone draws it, and nothing is
 * measured. When another one opens, the plate glides there under the names, and the contents change softly.
 */
export const mount = createMount(defaults, ({ root, options, motion, signal }) => {
  const row = root.querySelector<HTMLElement>(".xpui-tabs__row")!;
  const box = root.querySelector<HTMLElement>(".xpui-tabs__box")!;
  const view = root.ownerDocument.defaultView!;
  // children, because a panel can have tabs of its own in it
  const tabs = ([...row.children] as HTMLElement[]).filter((one) => one.matches(".xpui-tabs__tab"));
  const panels = ([...box.children] as HTMLElement[]).filter((one) => one.matches(".xpui-tabs__panel"));

  const written = [...tabs, ...panels].flatMap((on) => ["id", "href", "aria-controls", "aria-labelledby", "aria-selected", "tabindex", "data-xpui-open", "inert"].map((name) => [on, name, on.getAttribute(name)] as const));
  const first = Math.max(0, tabs.findIndex((tab) => tab.getAttribute("aria-selected") === "true"));
  let at = first;

  const plate = root.ownerDocument.createElement("span");
  plate.className = "xpui-tabs__plate";
  plate.ariaHidden = "true";
  row.prepend(plate);

  // Keep adjacent panels one width apart, even when a second press reverses the slide.
  const slots = new Map<number, number>();
  let direction = 1;
  let goal = { x: 0, width: 0, page: 0 };
  const movement = createSprings({ root, motion, signal }, goal, ({ x, width, page }) => {
    if (x === goal.x && width === goal.width && page === goal.page) return land();
    plate.style.setProperty("--xpui-tabs-x", `${x}px`);
    plate.style.setProperty("--xpui-tabs-width", `${width}px`);
    for (const [i, slot] of slots) {
      panels[i]?.style.setProperty("--xpui-tabs-shift", `${direction * (slot - page) * 100}%`);
    }
  });

  function place(tab: HTMLElement) {
    // offsetLeft and offsetWidth round the edges, causing a jump back to the real tab on landing.
    const rect = tab.getBoundingClientRect();
    return { x: rect.left - row.getBoundingClientRect().left + row.scrollLeft - (row.clientLeft || 0), width: rect.width };
  }

  /** Two copies of one markup have the same ids, whichever of them comes first in the page. Each gets its own as it is mounted. */
  function ownId(part: HTMLElement): string {
    const { id } = part;
    const isTaken = (): boolean => [...(root.getRootNode() as ParentNode).querySelectorAll("[id]")].some((other) => other !== part && other.id === part.id);
    for (let i = 2; isTaken(); i++) part.id = `${id}-${i}`;
    return part.id;
  }

  const endOf = (tab: HTMLElement): number => tab.offsetLeft + tab.offsetWidth;

  /** The row scrolls, and never the page. */
  function reveal(tab: HTMLElement, behavior: ScrollBehavior): void {
    const { scrollLeft, clientWidth } = row;
    const left = tab.offsetLeft - PEEK;
    const right = endOf(tab) + PEEK - clientWidth;
    if (left < scrollLeft) row.scrollTo({ left, behavior });
    else if (right > scrollLeft) row.scrollTo({ left: right, behavior });
  }

  function say(): void {
    for (const [i, tab] of tabs.entries()) {
      tab.setAttribute("aria-selected", String(i === at));
      tab.tabIndex = i === at ? 0 : -1;
      panels[i]?.toggleAttribute("data-xpui-open", i === at);
      panels[i]?.toggleAttribute("inert", i !== at); // the outgoing panel takes no focus
    }
  }

  function release(i: number): void {
    panels[i]?.removeAttribute("data-xpui-sliding");
    panels[i]?.style.removeProperty("--xpui-tabs-shift");
  }

  /** It has arrived. From here on the stylesheet draws it alone. */
  function land(): void {
    root.removeAttribute("data-xpui-moving");
    for (const i of slots.keys()) release(i);
    slots.clear();
    for (const name of ["x", "width"]) plate.style.removeProperty(`--xpui-tabs-${name}`);
  }

  function open(to: number): void {
    const next = tabs[to];
    if (to === at || !next || signal.aborted) return;
    const from = at;
    const moving = root.hasAttribute("data-xpui-moving");
    const page = moving ? movement.now.page : 0;
    direction = view.getComputedStyle(row).direction === "rtl" ? -1 : 1;
    if (!moving) slots.set(from, 0);
    // Keep only the panels still in view. Skip intervening tabs on a long jump.
    for (const [i, slot] of slots) {
      if (Math.abs(slot - page) < 1) continue;
      release(i);
      slots.delete(i);
    }
    const target = place(next);
    const ahead = moving ? direction * (target.x - movement.now.x) > 0 : to > from;
    const slot = slots.get(to) ?? (ahead ? Math.ceil(page) + 1 : Math.floor(page) - 1);
    slots.set(to, slot);
    const start = moving ? null : place(tabs[from]!);
    goal = { ...target, page: slot };
    for (const i of slots.keys()) panels[i]?.setAttribute("data-xpui-sliding", "");
    at = to;
    say();
    reveal(next, motion.reduced ? "auto" : "smooth");

    root.setAttribute("data-xpui-moving", "");
    if (motion.reduced || page === slot) return movement.set(goal);
    if (start) movement.set({ ...start, page });
    else panels[to]?.style.setProperty("--xpui-tabs-shift", `${direction * (slot - page) * 100}%`);
    movement.to(goal, springs.follow, { page: box.clientWidth });
  }

  /** By the visitor. */
  function choose(to: number): void {
    const from = at;
    open(to);
    if (at !== from) root.dispatchEvent(new CustomEvent(CHANGE, { bubbles: true, detail: { index: at, from } }));
  }
  const tabOf = (target: EventTarget | null): number => tabs.indexOf((target as Element).closest<HTMLElement>(".xpui-tabs__tab")!);

  // each is a link to its panel, for a page without this script, and for someone who wants it in a window of its own
  row.addEventListener("click", (event) => {
    const to = tabOf(event.target);
    if (to < 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    choose(to);
  }, { signal });

  row.addEventListener("keydown", (event) => {
    const from = tabOf(event.target);
    if (from < 0 || event.ctrlKey || event.metaKey || event.altKey) return;
    const ahead = view.getComputedStyle(row).direction === "rtl" ? -1 : 1;
    const ways: Record<string, number> = { ArrowRight: from + ahead, ArrowLeft: from - ahead, Home: 0, End: tabs.length - 1 };
    if (event.key === " ") {
      event.preventDefault();
      if (!event.repeat) choose(from);
    }
    const way = ways[event.key];
    if (way === undefined) return;
    event.preventDefault();
    const to = (way + tabs.length) % tabs.length;
    tabs[to]!.focus({ preventScroll: true });
    if (options.opens === "enter") reveal(tabs[to]!, "auto");
    else choose(to);
  }, { signal });

  /** The address names a panel: a link on the page, or one that was shared. */
  const named = (): number => panels.findIndex((panel) => panel.matches(":target"));
  view.addEventListener("hashchange", () => choose(named()), { signal });

  for (const [i, tab] of tabs.entries()) {
    const panel = panels[i];
    if (!panel) continue;
    const id = ownId(panel);
    tab.setAttribute("href", `#${id}`);
    tab.setAttribute("aria-controls", id);
    panel.setAttribute("aria-labelledby", ownId(tab));
  }
  at = named() < 0 ? first : named();
  say();
  if (at > 0) reveal(tabs[at]!, "auto");
  // another width: the open one is in view again, and its plate where it belongs
  const sizes = new view.ResizeObserver(([entry]) => {
    // Reading offsets in a skipped row can force a second layout during resize delivery.
    if (!entry?.contentRect.width) return;
    reveal(tabs[at]!, "auto");
    if (!root.hasAttribute("data-xpui-moving")) return;
    goal = { ...place(tabs[at]!), page: goal.page };
    movement.set(goal);
  });
  sizes.observe(row);

  signal.addEventListener("abort", () => {
    sizes.disconnect();
    land();
    plate.remove();
    for (const [on, name, value] of written) {
      if (value === null) on.removeAttribute(name);
      else on.setAttribute(name, value);
    }
  });

  return {
    /** Which one is open, from 0. */
    get index() {
      return at;
    },
    /** Opens another one, as a press on it does. Nobody is told, and the focus stays where it is. */
    open,
  };
});
