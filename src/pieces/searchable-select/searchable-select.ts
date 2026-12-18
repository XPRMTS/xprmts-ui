import { ownId } from "../../behaviours/attributes.ts";
import { attachCaret } from "../../behaviours/caret.ts";
import type { Reason } from "../../behaviours/dismiss.ts";
import type { Align, Side } from "../../behaviours/floating.ts";
import { onReset } from "../../behaviours/form-reset.ts";
import { createOpener } from "../../behaviours/opener.ts";
import { attachScrollPlace, type ListRow } from "../../behaviours/scroll-place.ts";
import { createSprings } from "../../behaviours/springs.ts";
import { createMount } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";
import { mountButtons } from "../button/inside.ts";

export const defaults = { side: "below", align: "start" };

/** What it tells the page, on its root. */
export const events = { toggle: "xpui-searchable-select-toggle", choose: "xpui-searchable-select-choose" } as const;

/** Why it closed: what a layer says, a choice, the field or its arrow, or a script. */
export type Closed = Reason | "chosen" | "field" | "arrow" | "call";

/** The greatest height of the panel. The list in it ends after a whole row, and scrolls. */
const HIGHEST = 360;
/** Rows that a page of the keyboard moves by. */
const PAGE = 7;
/** A row is all there with this much of it beyond the end of the list, in px, and its words can be read with this much. */
const SLACK = 1.5;
const READ = 6;

interface Entry {
  readonly element: HTMLElement;
  readonly row: HTMLElement;
  readonly label: HTMLElement;
  readonly text: string;
  readonly words: string;
  readonly value: string;
  /** Which letters are marked in it: where they begin, and how many. */
  hit: string;
}

/** A row that fits what was typed, and where it stands in the list. */
interface Spot extends ListRow {
  readonly entry: Entry;
}

/** Without capitals and accents, so "cafe" finds "Café". */
const plain = (text: string): string => text.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase();

/** Two copies of one markup have the same ids. Then this one's get a number, the field's first and all that are made from it. */
function nameApart(root: HTMLElement, input: HTMLElement): void {
  const was = input.id;
  const now = ownId(input);
  if (now === was) return;
  for (const at of root.querySelectorAll("[id], [for]")) {
    for (const name of ["id", "for", "aria-controls", "aria-describedby"]) {
      const says = at.getAttribute(name);
      if (says === null || (at === input && name === "id")) continue;
      if (says === was || says.startsWith(`${was}-`)) at.setAttribute(name, now + says.slice(was.length));
    }
  }
}

/**
 * A text field and a list of rows, as one combobox: typing narrows the list, the arrow keys and Enter choose, and what is
 * chosen is in the field and in the form. The letters that were found keep their ink while the others of the row are quieter.
 * One highlight follows the keyboard and the pointer, and the list grows and shrinks softly. The row the highlight is on stays
 * the same one as the list narrows, unless that very row has gone.
 */
export const mount = createMount(defaults, ({ root, options, motion, signal }) => {
  const page = root.ownerDocument;
  const view = page.defaultView!;
  const part = <Part extends HTMLElement>(name: string): Part => root.querySelector<Part>(`.xpui-searchable-select__${name}`)!;
  const input = part<HTMLInputElement>("input");
  const box = part("box");
  const arrow = part("arrow");
  const value = part<HTMLInputElement>("value");
  const panel = part("panel");
  const list = part("list");
  const content = part("content");
  const bar = part("mark");
  const empty = part("empty");
  const nothing = part("nothing");
  const said = part("said");
  const says = root.querySelector<HTMLElement>(".xpui-form-field__says")!;
  const isOptional = input.hasAttribute("data-xpui-optional");
  const missing = input.getAttribute("data-xpui-missing") ?? "Choose one.";

  nameApart(root, input);
  let help = input.getAttribute("aria-describedby");

  const entries: Entry[] = [...root.querySelectorAll<HTMLElement>(".xpui-searchable-select__option")].map((element) => {
    const label = element.querySelector<HTMLElement>(".xpui-searchable-select__label")!;
    const text = label.textContent!;
    return { element, label, text, row: element.querySelector<HTMLElement>(".xpui-searchable-select__row")!, words: plain(text), value: element.getAttribute("data-xpui-value")!, hit: "" };
  });
  const byElement = new Map<Element, Entry>(entries.map((entry) => [entry.element, entry]));

  let chosen = entries.find(({ element }) => element.getAttribute("aria-selected") === "true");
  const start = chosen;
  let near: Entry | undefined; // the row that the keyboard or a pointer is on
  let shown: Entry[] = entries; // the rows that match, in their order
  let spots: Spot[] = []; // and where they stand
  let want = 0; // how high the list is going to be
  let tall = 0; // how high its rows were when they were measured last
  let full = 0; // how high the list is with every row in it
  let reach = 0; // how much room the list had when it was counted last
  let stood = 0; // and how high it was in a place of its own: over the page it is no higher, so it opens where it stood
  let under = ""; // the rows that the highlight has a copy of
  let isMoved = false; // the arrow keys have been used: Home and End are the list's, and no longer the text field's
  let lastAt = ""; // where the pointer was last

  // ---- the field: what it says, and what is wrong with it
  const describe = (id: string | null): void => (id ? input.setAttribute("aria-describedby", id) : input.removeAttribute("aria-describedby"));
  /** One sentence under the field, or with nothing the field is in order again. */
  function setWrong(sentence?: string): void {
    if (sentence === undefined) {
      input.removeAttribute("aria-invalid"); // the words stay where they are while they fade
      return describe(help);
    }
    says.textContent = sentence;
    input.setAttribute("aria-invalid", "true");
    describe(says.id);
  }
  function setChosen(entry: Entry | undefined): void {
    chosen?.element.removeAttribute("aria-selected");
    chosen = entry;
    entry?.element.setAttribute("aria-selected", "true");
  }
  /** What the field says when nobody is typing in it: the choice, or nothing. */
  function settle(): void {
    input.value = chosen?.text ?? "";
    value.value = chosen?.value ?? "";
    if (!isOptional) input.setCustomValidity?.(chosen ? "" : missing);
    caret.measure(); // no event says that the words are others
  }

  // ---- the one highlight, and how high the list is
  const layout = createSprings({ root, motion, signal }, { y: 0, h: 0, on: 0, height: 0 }, ({ h, on, height }) => {
    const set = (name: string, to: string): void => list.style.setProperty(`--xpui-searchable-select-${name}`, to);
    set("y", `${litTop()}px`);
    set("h", `${h}px`);
    set("on", String(on));
    set("height", `${height}px`);
    root.style.setProperty("--xpui-searchable-select-left", `${Math.max(0, full - height)}px`);
    cover();
    place.fade();
  });

  /** The highlight is whole wherever it is seen: while the list moves under it, the ends of the list carry it along. */
  function litTop(): number {
    const { y, h } = layout.now;
    return want > h ? Math.min(list.scrollTop + want - h, Math.max(list.scrollTop, y)) : y;
  }

  /**
   * The highlight has a copy of what it lies on, in the ink that goes with it, so every word changes its colour exactly where it
   * is covered. Only of those one or two rows: the list may have five hundred.
   */
  function cover(): void {
    const [top, { h, on }] = [litTop(), layout.now];
    const over = on > 0 ? spots.filter((spot) => spot.top < top + h - 1 && spot.top + spot.height > top + 1) : [];
    const key = over.map(({ entry, top: at }) => `${entry.value} ${entry.hit} ${at} ${entry === chosen}`).join("\n");
    if (key === under) return;
    under = key;
    bar.replaceChildren(...over.map(({ entry, top: at }) => {
      const line = page.createElement("span");
      line.className = "xpui-searchable-select__covered";
      line.toggleAttribute("data-xpui-chosen", entry === chosen);
      line.style.top = `${at}px`;
      const row = entry.row.cloneNode(true) as HTMLElement;
      row.style.removeProperty("opacity"); // words that the end of the list would cut are whole under the highlight
      line.append(row);
      return line;
    }));
  }

  /** Where the rows stand, and how high the list is for that. One that is longer than its room ends after a whole row. */
  function measure(): void {
    // counted from the top each time: a row may be 33.6 px high, and five hundred of those add up to more than five hundred times 34
    spots = shown.map((entry) => ({ entry, words: entry.row, top: entry.element.offsetTop, height: entry.element.offsetHeight, pad: 6 }));
    tall = content.offsetHeight;
    const isOver = panel.hasAttribute("popover");
    // in its own place only the room counts, never the height it had the last time: that would only ever get smaller
    reach = parseFloat(view.getComputedStyle(list).maxHeight) || Infinity;
    const most = Math.min(reach, (isOver && stood) || Infinity);
    want = tall <= most ? tall : Math.max(...spots.map((spot) => spot.top + spot.height).filter((end) => end <= most + 0.5), 0) || most;
    if (shown.length === entries.length) full = want;
    if (!isOver) stood = full;
    list.toggleAttribute("data-xpui-keeps", isOver && tall > most);
  }

  /** Everything at its place at once: it has opened, or the window, the corners or the spacing have changed. */
  function land(): void {
    measure();
    const spot = spots.find(({ entry }) => entry === near);
    layout.set({ height: want, ...(spot && { y: spot.top, h: spot.height }) });
  }

  /** How much of a row is beyond an end of the list: over the top less than nothing, under the foot more. */
  function beyond({ top, height }: Spot): number {
    const at = list.scrollTop;
    return top < at ? top - at : Math.max(0, top + height - at - want);
  }

  /** The list moves. By hand, what is pointed at stays in sight: the highlight goes to the next row that is all there. */
  function follow(byHand: boolean): void {
    const spot = byHand ? spots.find(({ entry }) => entry === near) : undefined;
    if (spot && want > spot.height) {
      const whole = spots.filter((one) => Math.abs(beyond(one)) <= SLACK);
      const next = beyond(spot) < -SLACK ? whole[0] : beyond(spot) > SLACK ? whole.at(-1) : undefined;
      if (next) return point(next.entry);
    }
    layout.set({});
  }

  /** The row the keyboard or the pointer is on. `scrolls`: it is brought into view, the least that does it. */
  function point(entry: Entry | undefined, scrolls: "softly" | "now" | false = false): void {
    near = entry;
    if (entry) input.setAttribute("aria-activedescendant", entry.element.id);
    else input.removeAttribute("aria-activedescendant");
    const spot = spots.find((one) => one.entry === entry);
    if (!spot) return shown.length === 0 ? layout.set({ on: 0 }) : layout.to({ on: 0 }, springs.touch, { on: 24 }); // never on the sentence that nothing was found
    const { top: y, height: h } = spot;
    if (layout.now.on < 0.01) layout.set({ y, h }); // it begins where it is first needed, and does not come from somewhere
    layout.to({ y, h, on: 1 }, springs.track, { y: 1, h: 1, on: 24 });
    if (scrolls) place.show(spot, scrolls === "now");
  }

  // ---- what is in the list
  /** The signs that were found stay in their own ink, the rest of the row is quieter. */
  function mark(entry: Entry, at: number, length: number): void {
    const { label, text, words } = entry;
    const hit = at < 0 || length === 0 || words.length !== text.length ? "" : `${at} ${length}`;
    if (hit === entry.hit) return;
    entry.hit = hit;
    if (hit === "") return void (label.textContent = text);
    const found = page.createElement("b");
    found.className = "xpui-searchable-select__hit";
    found.textContent = text.slice(at, at + length);
    label.replaceChildren(text.slice(0, at), found, text.slice(at + length));
  }

  /** Only the rows with `text` in them, and the sentence where there is none. */
  function sift(text: string): void {
    const asked = plain(text.trim());
    shown = entries.filter((entry) => {
      const at = entry.words.indexOf(asked);
      if (entry.element.hidden !== at < 0) entry.element.hidden = at < 0;
      if (at >= 0) mark(entry, at, asked.length);
      return at >= 0;
    });
    list.toggleAttribute("data-xpui-searching", asked !== "");
    const none = shown.length === 0;
    empty.hidden = !none;
    if (none) nothing.textContent = `${nothing.getAttribute("data-xpui-says")} “${text.trim()}”.`;
    said.textContent = none ? `${nothing.textContent} Press Enter to show all.` : `${shown.length} ${shown.length === 1 ? "row" : "rows"}`;
    if (near && shown.includes(near)) return;
    near = asked === "" ? shown.find((entry) => entry === chosen) : shown[0];
  }

  /** Narrows the list, or widens it again. The rows are there at once, and the panel follows them. */
  function filter(text: string): void {
    sift(text);
    measure();
    place.reset();
    point(near, "now");
    layout.to({ height: want }, springs.turn, { height: 1 });
    cover(); // another row may stand where the highlight already is
  }

  // ---- opening and closing
  const opens = createOpener<Closed>({ root, opener: input, anchor: box, panel, motion, signal }, {
    floating: { side: options.side as Side, align: options.align as Align, width: "opener", height: HIGHEST },
    layer: { focus: "opener" }, // the keyboard stays in the text field
    coming: springs.touch,
    going: springs.track,
    placed: (side) => {
      // above the field it stands on its own foot, however high it is: the stylesheet takes the rest
      const zoom = panel.currentCSSZoom ?? 1;
      const gap = parseFloat(view.getComputedStyle(panel).scrollMarginTop) || 0;
      root.style.setProperty("--xpui-searchable-select-foot", side === "above" && panel.hasAttribute("popover") ? `${box.getBoundingClientRect().top / zoom - gap - parseFloat(panel.style.top)}px` : "100%");
      const was = want;
      if (spots.length > 0) measure();
      if (want !== was) land(); // the window has given it more or less room
    },
    closing() {
      settle();
      isMoved = false;
      input.removeAttribute("aria-activedescendant");
    },
    ended: () => {
      near = undefined;
      spots = [];
      sift(""); // the whole list is back before it comes again
      if (!panel.hasAttribute("popover")) {
        // over the page it was counted in the room of the page, and nothing says that it has more room again in its own place
        measure();
        layout.set({ height: want });
      }
      near = undefined;
      said.textContent = "";
      layout.set({ on: 0 });
    },
    told: (isOpen, reason) => void root.dispatchEvent(new CustomEvent(events.toggle, { bubbles: true, detail: { open: isOpen, reason } })),
  });

  /** With the whole list, or with what is typed already. It stands as it is from its first frame. */
  function open(text = "", how: "open" | "unfold" = "open"): void {
    if (opens.isOpen) return;
    near = undefined;
    sift(text);
    opens[how]();
    land();
    place.measure();
    place.reset();
    layout.set({ on: 0 });
    point(near, "now");
    layout.set({ on: near ? 1 : 0 });
  }

  function choose(entry: Entry): void {
    setChosen(entry);
    setWrong();
    settle();
    layout.set({}); // the tick is on the highlight too
    root.dispatchEvent(new CustomEvent(events.choose, { bubbles: true, detail: { value: entry.value, label: entry.text } }));
    opens.close("chosen");
  }

  /** What is typed narrows the list, and nothing is chosen until Enter or a press. */
  function search(text: string): void {
    if (opens.isOpen) filter(text);
    else open(text);
  }

  /** Nothing was found: the next step is the whole list again. */
  function showAll(): void {
    input.value = "";
    filter("");
    input.focus();
    caret.measure();
  }

  // ---- what people do
  input.addEventListener("input", () => {
    setWrong();
    isMoved = false;
    search(input.value);
  }, { signal });

  input.addEventListener("click", () => {
    if (opens.isOpen) {
      if (input.value === (chosen?.text ?? "")) opens.close("field");
      return;
    }
    open();
    input.select(); // what is typed next takes the place of the choice
  }, { signal });
  arrow.addEventListener("click", () => {
    if (opens.isOpen) return opens.close("arrow");
    input.focus();
    input.click();
  }, { signal });

  input.addEventListener("keydown", (event) => {
    if (event.isComposing || event.keyCode === 229 || event.ctrlKey || event.metaKey || event.altKey) return;
    const { key } = event;
    const at = near ? shown.indexOf(near) : -1;
    const goTo = (to: number): void => {
      event.preventDefault();
      isMoved = true;
      if (!opens.isOpen) {
        open(); // it opens on the choice, or on the first row: the key that opened it does not go on from there
        input.select();
        if (!near) point(shown[0], "now");
        return;
      }
      if (shown.length > 0) point(shown[Math.min(shown.length - 1, Math.max(0, to))], "softly");
    };
    if (key === "ArrowDown") goTo(at + 1);
    else if (key === "ArrowUp") goTo(at < 0 ? shown.length - 1 : at - 1);
    else if (!opens.isOpen) return;
    else if (key === "PageDown") goTo(at + PAGE);
    else if (key === "PageUp") goTo(at - PAGE);
    else if (key === "Home" && isMoved) goTo(0);
    else if (key === "End" && isMoved) goTo(shown.length - 1);
    else if (key === "Enter") {
      event.preventDefault(); // the form is not sent by the Enter that chooses
      if (shown.length === 0) showAll();
      else if (near) choose(near);
    }
  }, { signal });

  part("again").addEventListener("click", showAll, { signal });
  // a press on the list, its words or the arrow leaves the focus in the text field. A finger's pointerdown is left alone: WebKit
  // then gives its tap no click, and the mousedown that follows the tap keeps the focus
  for (const type of ["pointerdown", "mousedown"]) for (const keeps of [panel, arrow]) keeps.addEventListener(type, (event) => (event as PointerEvent).pointerType !== "touch" && event.preventDefault(), { signal });

  const entryOf = (event: Event): Entry | undefined => byElement.get((event.target as Element).closest(".xpui-searchable-select__option")!);
  const canRead = (entry: Entry): boolean => spots.some((spot) => spot.entry === entry && Math.abs(beyond(spot)) <= READ);
  list.addEventListener("pointermove", (event) => {
    const at = `${event.clientX},${event.clientY}`;
    if (event.pointerType === "touch" || at === lastAt || !opens.isOpen) return; // a list that scrolls under a pointer that stands still moves nothing
    lastAt = at;
    const entry = entryOf(event);
    if (entry && entry !== near && canRead(entry)) point(entry);
  }, { signal });
  list.addEventListener("click", (event) => {
    const entry = entryOf(event);
    if (!entry || !opens.isOpen) return;
    const isRead = canRead(entry);
    point(entry, isRead ? false : "softly"); // if its words were not to be seen, it only comes into sight first
    if (isRead) choose(entry);
  }, { signal });

  // the form: our sentence for the browser's own check, and back to what it began with
  input.addEventListener("invalid", (event) => {
    event.preventDefault();
    setWrong(missing);
    input.focus();
  }, { signal });
  function begin(): void {
    setChosen(start);
    settle();
    setWrong();
  }
  onReset(root, signal, () => [input], begin);

  mountButtons(root, signal);
  const caret = attachCaret({ root, motion, signal }, input, { box });
  const place = attachScrollPlace({ root, motion, signal }, list, {
    edge: panel,
    room: () => want || list.clientHeight,
    rows: () => spots,
    highlight: () => (near && layout.now.on > 0.01 ? { top: litTop(), height: layout.now.h } : undefined),
    onScroll: follow,
  });
  settle();
  if (opens.isOpen) land();
  // the corners, the spacing or a face that has just arrived: rows are another height, and it was not the search that did it
  let isNamed = root.isConnected;
  let layoutFrame: number | undefined;
  const resizeList = (): void => {
    layoutFrame = undefined;
    if (!opens.isOpen && !panel.hasAttribute("popover")) {
      // it stands in its place and has been closed once: the room it keeps for the page round it goes on following the corners and the spacing
      const most = parseFloat(view.getComputedStyle(list).maxHeight) || Infinity;
      if (Math.abs(content.offsetHeight - tall) < 0.5 && most === reach) return; // only the width has changed
      measure();
      layout.set({ height: want });
    } else if (spots.length > 0 && Math.abs(content.offsetHeight - tall) >= 0.5) land();
  };
  const sizes = new view.ResizeObserver(() => {
    if (!isNamed) {
      isNamed = true; // put into the page only after it was mounted: now there is something to be told apart from
      nameApart(root, input);
      help = input.getAttribute("aria-describedby");
    }
    // The list height affects both the panel and its scroll indicator.
    // Batch writes outside the observer that measured the content.
    if (layoutFrame === undefined) layoutFrame = requestAnimationFrame(resizeList);
  });
  sizes.observe(content);
  if (!isNamed) sizes.observe(root);

  signal.addEventListener("abort", () => {
    sizes.disconnect();
    if (layoutFrame !== undefined) cancelAnimationFrame(layoutFrame);
    bar.replaceChildren();
    input.removeAttribute("aria-activedescendant");
    for (const name of ["searching", "keeps"]) list.removeAttribute(`data-xpui-${name}`);
    for (const name of ["y", "h", "on", "height"]) list.style.removeProperty(`--xpui-searchable-select-${name}`);
    for (const name of ["left", "foot"]) root.style.removeProperty(`--xpui-searchable-select-${name}`);
  });

  return {
    get isOpen() {
      return opens.isOpen;
    },
    /** What is chosen: its value, or nothing. */
    value: (): string => value.value,
    /** Chooses the row with that value, as if it was pressed. A value that is not in the list chooses nothing. */
    choose(wanted: string): void {
      const entry = entries.find((one) => one.value === wanted);
      if (entry) choose(entry);
    },
    /** Opens over the page, with the words typed in the field as if someone had typed them. */
    search(text: string): void {
      input.value = text;
      search(text);
    },
    open: (): void => open(),
    /** As a press on the field does, except that one that stands open on the page unfolds in its place. */
    unfold: (): void => open("", "unfold"),
    close: (): void => opens.close("call"),
    /** Nothing chosen, nothing typed. */
    clear(): void {
      setChosen(undefined);
      opens.close("call");
      settle();
    },
    /** What it began with. */
    reset(): void {
      opens.close("call");
      begin();
    },
  };
});
