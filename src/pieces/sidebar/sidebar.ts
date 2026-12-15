import { ownId, putBack } from "../../behaviours/attributes.ts";
import { attachCovered } from "../../behaviours/covered.ts";
import { createSprings } from "../../behaviours/springs.ts";
import { onTouch } from "../../behaviours/touch.ts";
import { createMount, isByKey } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";
import { mount as mountTooltip } from "../tooltip/tooltip.ts";

export const defaults = { folded: false };
export const TOGGLE = "xpui-sidebar-toggle";
/** Someone chose a page. Detail: `{ href }`. */
export const HERE = "xpui-sidebar-here";

export const mount = createMount(defaults, (context) => {
  const { root, signal, options } = context;
  const button = root.querySelector<HTMLButtonElement>(".xpui-sidebar__fold")!;
  const pages = root.querySelector<HTMLElement>(".xpui-sidebar__pages")!;
  const room = root.querySelector<HTMLElement>(".xpui-sidebar__room")!;
  const fill = room.querySelector<HTMLElement>(".xpui-sidebar__fill")!;
  const links = [...pages.querySelectorAll("a")];
  const view = root.ownerDocument.defaultView;
  const at = (href: string) => links.find((link) => link.getAttribute("href") === href);
  const written = links.find((link) => link.getAttribute("aria-current") === "page") ?? links[0]!;
  const first = view?.location?.hash ? at(view.location.hash) ?? written : written;
  let current = first;
  let folded = options.folded;
  let tip: ReturnType<typeof mountTooltip> | undefined;

  putBack(signal, [[root, "data-xpui-ready"], [pages, "id"], [button, "aria-controls", "aria-expanded", "disabled"],
    ...links.map((link) => [link, "aria-current", "data-xpui-value"] as const)]);
  links.forEach((link, i) => link.setAttribute("data-xpui-value", link.getAttribute("data-xpui-value") ?? String(i))); // Tooltip is told by it which name to show
  button.setAttribute("aria-controls", ownId(pages));
  button.removeAttribute("disabled");

  function removeTip(): void {
    tip?.destroy();
    tip = told = undefined;
  }
  function showFold() {
    button.setAttribute("aria-expanded", String(!folded));
    if (folded) tip ??= mountTooltip(pages, { side: "end" });
    else if (edge.now.open < 1 && pages.hasAttribute("data-xpui-at")) tip?.point();
    else removeTip();
  }

  // The words stand. Only the wall moves, and cuts them off or uncovers them.
  const edge = createSprings(context, { open: Number(!folded) }, ({ open }) => {
    root.style.setProperty("--xpui-sidebar-open", String(open));
    if (!folded && open === 1 && tip) removeTip();
  });
  function setFolded(next: boolean): void {
    if (signal.aborted || folded === next) return;
    folded = next;
    showFold();
    edge.to({ open: Number(!next) }, springs.sheet, { open: 232 });
  }

  // One travel in two units. CSS knows the height of a row and of a divider at every spacing.
  type Row = HTMLAnchorElement | HTMLButtonElement;
  type Spot = { row: number; below: number; lines: number };
  const rows: readonly Row[] = [button, ...links];
  /** Hidden, in a hidden list or in a place that is not shown, the row is not laid out and takes no room. */
  const out = (el: Element): boolean => {
    if (!root.contains(el)) return true;
    for (let node = el as Element | null; node && node !== root; node = node.parentNode as Element | null) {
      if (node.hasAttribute("hidden") || view?.getComputedStyle(node).display === "none") return true;
    }
    return false;
  };
  const rowsBox = pages.querySelector(".xpui-sidebar__rows")!;
  const spots = new Map<Row, Spot>();
  let shown = new Set<Row>();
  let seen = "";
  /** Counts the rows that are laid out, in the page's order, also those that came after the piece was mounted. True if that changed. */
  function measure(): boolean {
    const lists = [...pages.querySelectorAll("ul")];
    const lit = lists.map((list) => !out(list));
    shown = new Set();
    lists.forEach((list, j) => list.classList.toggle("xpui-sidebar__list--bare", j === lit.indexOf(true))); // the first one that is shown has nothing above it to part from. A class, so the copy of the rows hears it
    for (const el of [button, ...pages.querySelectorAll("a")] as Row[]) {
      const at = lists.findIndex((list) => list.contains(el));
      // a divider stands before every list that has a list before it which is shown
      spots.set(el, { row: shown.size, below: Number(el !== button), lines: lit.filter((on, j) => on && j < at).length });
      if (!out(el)) shown.add(el);
    }
    const key = [...spots].map(([el, spot]) => `${Number(shown.has(el))}${spot.row},${spot.lines}`).join(" ");
    return key !== seen && ((seen = key), true);
  }
  measure();
  const position = (row: Row): Spot => spots.get(row) ?? { row: 0, below: 1, lines: 0 };
  /** How many pixels each of them is, about. */
  const px = { row: 64, below: 8, lines: 20 };
  const far = (at: ReturnType<typeof position>) => at.row * px.row + at.below * px.below + at.lines * px.lines;
  const glide = createSprings(context, { ...position(first), lit: 0 }, (now) => {
    for (const [name, value] of Object.entries(now)) room.style.setProperty(`--xpui-sidebar-${name}`, String(value));
    tellName();
    ride();
  });

  // One highlight. It is open for as long as someone is in here, and shut at the page that was chosen.
  let near: Row | undefined; // pointed at, by hand or by key
  let over: Row | undefined; // the pointer is on it
  let chosen: Row | undefined; // shut, until someone points at another one
  let finger = false;
  let told: HTMLAnchorElement | undefined; // whose name is out
  let hushed = false; // by Escape, until someone points at another one

  /** The row that has the most of the highlight. */
  function under(): Row {
    const here = far(glide.now);
    const off = (row: Row) => Math.abs(far(position(row)) - here);
    const there = rows.filter((row) => shown.has(row));
    return (there.length ? there : rows).reduce((best, row) => (off(row) < off(best) ? row : best));
  }
  function whose(): Row | undefined {
    if (!folded || !near || near === chosen || hushed) return undefined;
    if (told === near) return near;
    if (told) return under();
    return isByKey(near) || under() === near ? near : undefined; // the first one comes with the highlight, not ahead of it
  }
  /** The name hangs on the highlight, and changes where that goes over from one row to the next. `again`: Tooltip has had a say. */
  function tellName(again = false): void {
    if (!tip || finger) return;
    const row = whose();
    const next = row === button ? undefined : (row as HTMLAnchorElement | undefined);
    if (next === told && !again) return;
    told = next;
    if (told) hangs = told;
    ride();
    tip.point(told?.getAttribute("data-xpui-value") ?? undefined);
  }
  let hangs: Row | undefined; // the row that Tooltip has placed it at
  /** It goes along with the highlight from there. Once it is called off it fades where it is, and passes no other row. */
  function ride(): void {
    if (!hangs || (!told && !finger)) return;
    for (const [name, value] of Object.entries(position(hangs)) as [keyof typeof px, number][]) {
      room.style.setProperty(`--xpui-sidebar-off-${name}`, String(glide.now[name] - value));
    }
  }

  function show(): void {
    measure();
    // the page has hidden the link of the page that is current: there is nothing to mark, and the next row is not it
    room.toggleAttribute("data-xpui-nowhere", !shown.has(current) && !near);
    const at = near ?? current;
    const opens = near !== undefined && near !== chosen;
    for (const row of rows) row.toggleAttribute("data-xpui-under", row === at);
    // over the line it is a longer way. A softer spring keeps the highlight at the speed it has between two rows
    const crosses = near !== undefined && Math.abs(position(at).lines - glide.now.lines) > 0.5;
    glide.to(position(at), !near ? springs.sheet : crosses ? springs.touch : springs.track, px);
    glide.to({ lit: Number(opens) }, opens ? springs.turn : springs.sheet, { lit: 232 });
  }
  function point(row: Row | undefined): void {
    if (signal.aborted || near === row) return;
    near = row;
    chosen = undefined;
    hushed = false;
    show();
    tellName();
  }
  /** The class is for the copy of the words in the highlight, which is told nothing about pages. */
  function mark(link: HTMLAnchorElement): void {
    for (const one of links) {
      if (one === link) one.setAttribute("aria-current", "page");
      else one.removeAttribute("aria-current");
      one.classList.toggle("xpui-sidebar__link--now", one === link);
    }
    current = link;
  }
  function select(link: HTMLAnchorElement | undefined): boolean {
    if (signal.aborted || !link || link === current) return false;
    if (chosen && chosen !== link) { chosen = undefined; near = over ?? keyed(); } // the page went elsewhere: the highlight is no longer shut at the one that was chosen
    mark(link);
    show();
    return true;
  }
  const tell = (link: HTMLAnchorElement | undefined): void => {
    if (select(link)) root.dispatchEvent(new CustomEvent(HERE, { bubbles: true, detail: { href: link!.getAttribute("href") } }));
  };
  const rowOf = (event: Event) => rows.find((row) => event.composedPath().includes(row));
  const keyed = () => rows.find(isByKey);

  attachCovered(context, pages.querySelector(".xpui-sidebar__rows")!, fill, "xpui-sidebar__covered");
  root.addEventListener("pointerover", (event) => {
    if (event.pointerType === "touch") return;
    finger = false;
    over = rowOf(event) ?? over;
    if (over) point(over);
    tellName(true);
  }, { signal });
  root.addEventListener("pointerleave", () => {
    over = undefined;
    point(keyed());
    tellName(true);
  }, { signal });
  room.addEventListener("focusin", () => {
    const row = keyed();
    if (!row) return;
    finger = false;
    point(row);
    tellName(true);
  }, { signal });
  room.addEventListener("focusout", ({ relatedTarget }) => {
    if (rows.includes(relatedTarget as Row)) return;
    point(over);
    tellName(true);
  }, { signal });
  room.addEventListener("pointerdown", ({ pointerType }) => { finger = pointerType === "touch"; }, { signal, capture: true });

  // a finger that rests reads a name, and can slide on to the next. Tooltip says which, and the highlight goes there
  const read = () => links.find((link) => link.hasAttribute("data-xpui-named"));
  if (view) {
    const watch = new view.MutationObserver(() => {
      if (!finger) return;
      const link = read();
      if (link) hangs = link;
      ride();
      point(link);
    });
    watch.observe(pages, { subtree: true, attributeFilter: ["data-xpui-named"] });
    signal.addEventListener("abort", () => watch.disconnect());
    // rows that are hidden, shown, added or taken away move the others
    // Tooltip writes styles in the list in every frame of its glide, away from the rows: that is no news
    const layout = new view.MutationObserver((records?: MutationRecord[]) => {
      if (records?.every(({ target }) => !rowsBox.contains(target as Node))) return;
      if (measure()) show();
    });
    layout.observe(pages, { subtree: true, childList: true, attributes: true, attributeFilter: ["hidden", "style", "class"] });
    signal.addEventListener("abort", () => layout.disconnect());
    // Tooltip gives a finger some room above and below a row of tools. Here that is the next tool, so this says which one it is on
    view.addEventListener("pointermove", ({ isPrimary, clientX, clientY }) => {
      if (!finger || !isPrimary || !read()) return;
      const on = root.ownerDocument.elementFromPoint(clientX, clientY);
      const link = links.find((one) => one.contains(on)) ?? (hangs as HTMLAnchorElement | undefined);
      if (link) tip?.point(link.getAttribute("data-xpui-value")!);
    }, { signal });
  }

  for (const row of rows) {
    onTouch(row, signal, {
      press() {
        if (row !== chosen) point(row);
        room.setAttribute("data-xpui-held", "");
      },
      release() {
        room.removeAttribute("data-xpui-held");
        if (finger && !read()) point(undefined); // a finger doesn't stay
      },
    }, row === button ? undefined : ["Enter"]);
  }
  for (const link of links) {
    link.addEventListener("click", (event) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.button > 0) return;
      if (link.hasAttribute("download") || (link.target && link.target !== "_self")) return;
      near = chosen = finger ? undefined : link;
      show();
      tellName(true);
      tell(link);
    }, { signal });
  }
  // before Tooltip hears it, which only knows of the names it has brought itself. Only for a key that is meant for it
  view?.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !told || event.defaultPrevented || event.isComposing) return;
    const document = root.ownerDocument;
    const nowhere = [document, document.documentElement, document.body, null].includes(event.target as never);
    // the name is put away in any case, the key is taken only when it is meant for the sidebar (a field, dialog or menu has it otherwise)
    if (event.composedPath().includes(root) || (over && nowhere)) event.preventDefault();
    hushed = true;
    tellName();
  }, { signal, capture: true });
  // Only a hash that is one of the links. Any other is the page's own. Back to no hash goes to the markup's page,
  // but only from one of the links, so an app with paths for links, which sets the page itself, is not sent back
  let hash = view?.location?.hash ?? "";
  view?.addEventListener("hashchange", () => {
    const left = at(hash);
    hash = view.location.hash;
    tell(hash ? at(hash) : left && written);
  }, { signal });
  root.addEventListener("keydown", (event) => {
    if (event.repeat && (event.key === "Enter" || (event.key === " " && event.target === button))) event.preventDefault();
  }, { signal });
  button.addEventListener("click", () => {
    setFolded(!folded);
    root.dispatchEvent(new CustomEvent(TOGGLE, { bubbles: true, detail: { folded } }));
  }, { signal });

  showFold();
  edge.set({ open: Number(!folded) });
  glide.set({ ...position(first), lit: 0 });
  room.toggleAttribute("data-xpui-nowhere", !shown.has(first)); // the markup may hide the link of the current page
  mark(first);
  first.setAttribute("data-xpui-under", "");
  root.setAttribute("data-xpui-ready", "");
  signal.addEventListener("abort", () => {
    removeTip();
    room.removeAttribute("data-xpui-held");
    room.removeAttribute("data-xpui-nowhere");
    for (const row of rows) {
      row.removeAttribute("data-xpui-under");
      row.classList.toggle("xpui-sidebar__link--now", false);
    }
    for (const list of pages.querySelectorAll("ul")) list.classList.toggle("xpui-sidebar__list--bare", false);
    root.style.removeProperty("--xpui-sidebar-open");
    for (const name of ["row", "below", "lines", "lit", "off-row", "off-below", "off-lines"]) room.style.removeProperty(`--xpui-sidebar-${name}`);
  });

  return {
    get folded() { return folded; },
    setFolded,
    setHere(href: string): void {
      select(at(href));
    },
  };
});
