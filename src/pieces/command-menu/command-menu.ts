import { attachCaret } from "../../behaviours/caret.ts";
import { holdPage } from "../../behaviours/behind.ts";
import { attachCovered } from "../../behaviours/covered.ts";
import { focusedFrom, type Reason } from "../../behaviours/dismiss.ts";
import { attachScrollPlace, type ListRow } from "../../behaviours/scroll-place.ts";
import { createSprings } from "../../behaviours/springs.ts";
import { createMount } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";
import { mountButtons } from "../button/inside.ts";
import { createModal, fitRoom, ownId } from "../dialog/modal.ts";
import { hasModifier, isPressed, readChord, type Chord } from "./keys.ts";
import { findIn, type Found } from "./search.ts";

export const defaults = {
  /**
   * Ctrl K, or Cmd K on a Mac, opens it over the page from anywhere, and closes it. Off, it doesn't listen and doesn't speak of
   * these keys: for every further menu on one page.
   */
  shortcut: true,
  /** How many of the commands used last come first. */
  most: 3,
};

/** A command was chosen. `preventDefault()` keeps the menu open. Detail: `{ value, label, step }` (`step` is the command whose second step it was in) */
export const RUN = "xpui-command-menu-run";
/** What is pointed at changed, by hand or by key, or nothing is any more. Detail: `{ value, step }`. Looking changes nothing. */
export const POINT = "xpui-command-menu-point";
/** It has opened, or begins to close. Detail: `{ open, reason }` */
export const TOGGLE = "xpui-command-menu-toggle";

/** Why it closed: what a layer says, a command that ran, its own keys, or a script. */
export type Closed = Reason | "run" | "shortcut" | "call";

/** A spring takes as long again for its last hundredth, and by then there is nothing left to see. */
const GONE = 0.006;
/** How many rows Page up and Page down go. */
const PAGE = 6;
/** A row is all there with this much of it beyond the end of the list, in px, and its words can be read with this much. */
const SLACK = 1.5;
const READ = 6;

interface Entry {
  readonly element: HTMLElement;
  readonly label: HTMLElement;
  readonly row: HTMLElement;
  readonly value: string;
  readonly group: string;
  /** The command whose second step this is in. */
  readonly step: string | undefined;
  /** The words that find it besides its own. */
  readonly words: string;
  readonly keys: Chord | undefined;
  /** What the search line says in the second step that this opens. */
  readonly ask: string | undefined;
  /** What it says now, and what it said at first. */
  text: string;
  readonly original: string;
}

interface Group {
  readonly name: string;
  readonly items: readonly Entry[];
}

/**
 * A dialog with a search line over a list of commands. One highlight glides between the rows and follows the typing, so what is
 * pointed at is always the one thing with the accent. A command with a second step turns the same panel into its choices:
 * its name travels up into the search line, and Backspace on an empty line takes it back down. The commands used last come first.
 * A native `<dialog>` that opens over the page, or stands open in a place of its own: then it takes no focus and locks nothing,
 * until it has been closed and is opened by a press.
 */
export const mount = createMount(defaults, ({ root, options, motion, signal }) => {
  const page = root.ownerDocument;
  const view = page.defaultView!;
  const part = <Part extends HTMLElement>(name: string): Part => root.querySelector<Part>(`.xpui-command-menu__${name}`)!;
  const opener = root.querySelector<HTMLElement>(".xpui-command-menu__opener");
  const panel = part<HTMLDialogElement>("window");
  const frame = part("panel");
  const field = part<HTMLInputElement>("field");
  const chip = part<HTMLButtonElement>("chip");
  const chipText = part("chip-text");
  const list = part("list");
  const content = part("content");
  const keys = part("foot");
  const rows = part("rows");
  const none = part("none");
  const noneWords = part("none-words");
  const clear = part("clear");
  const said = part("said");
  const stands = root.getAttribute("data-xpui-stands") === "true";
  const isMac = /Mac|iPhone|iPad|iPod/.test(view.navigator?.platform ?? "");
  const asking = field.getAttribute("placeholder") ?? "";
  const recentName = rows.getAttribute("data-xpui-recent-name") ?? "Recent";

  // what the markup was, so that it is given back as it was when the script is gone
  const asWritten: (() => void)[] = [];
  const keepAttributes = (on: Element | null, ...names: string[]): void => {
    for (const name of names) {
      const value = on?.getAttribute(name) ?? null;
      asWritten.push(() => (value === null ? on?.removeAttribute(name) : on?.setAttribute(name, value)));
    }
  };
  const keepChildren = (on: Element): void => {
    const were = [...on.children]; // the markup this piece writes has no text between its tags
    asWritten.push(() => on.replaceChildren(...were));
  };
  const keepText = (on: Element): void => {
    const was = on.textContent ?? "";
    asWritten.push(() => void (on.textContent = was));
  };
  keepChildren(rows);
  for (const group of rows.children) keepChildren(group); // the groups, and the hidden part that holds the second steps
  keepAttributes(root, "style"); // the height it keeps while it is lifted out of its place
  keepAttributes(panel, "id", "role");
  keepAttributes(field, "id", "placeholder", "autofocus", "aria-controls", "aria-activedescendant");
  keepAttributes(rows, "id", "aria-label");
  keepAttributes(frame, "data-xpui-step");
  keepAttributes(chip, "hidden");
  for (const on of [chipText, said, noneWords]) keepText(on);
  keepAttributes(none, "hidden");
  ownId(panel);
  ownId(field);
  ownId(rows);
  const base = panel.id;
  const entries: Entry[] = [...root.querySelectorAll<HTMLElement>(".xpui-command-menu__option")].map((element, i) => {
    const label = element.querySelector<HTMLElement>(".xpui-command-menu__label")!;
    keepAttributes(element, "id", "aria-selected");
    element.id = `${base}-o${i}`;
    const text = label.textContent ?? "";
    const keys = element.getAttribute("data-xpui-keys");
    return {
      element,
      label,
      row: element.querySelector<HTMLElement>(".xpui-command-menu__row")!,
      text,
      original: text,
      value: element.getAttribute("data-xpui-value") ?? "",
      group: element.getAttribute("data-xpui-group") ?? "",
      step: element.getAttribute("data-xpui-in") ?? undefined,
      words: element.getAttribute("data-xpui-words") ?? "",
      keys: keys === null ? undefined : readChord(keys),
      ask: element.getAttribute("data-xpui-ask") ?? undefined,
    };
  });
  for (const entry of entries) {
    asWritten.push(() => {
      entry.text = entry.original;
      paint(entry); // without what was found by
      entry.label.replaceChildren(entry.original); // and without the spans of the letters that matched: they hold the same words
    });
  }
  const byElement = new Map<Element, Entry>(entries.map((entry) => [entry.element, entry]));
  const known = (value: string): boolean => entries.some((entry) => entry.value === value && entry.step === undefined);

  let recent = (root.getAttribute("data-xpui-recent") ?? "").split(/\s+/).filter(known).slice(0, Math.max(0, Math.floor(options.most)));
  let step: string | undefined; // the command whose second step is open
  let shown: Entry[] = []; // the rows, in the order they stand
  let current: Entry | undefined; // the one that is pointed at
  let spots: { readonly entry: Entry; readonly top: number; readonly height: number }[] = [];
  let lines: ListRow[] = []; // the same rows with the groups' titles between them
  let want = 0; // how high the list is going to be
  let kept = 0; // and how high it stood with all the commands: the surface stays so while there are fewer
  let isFull = false; // that was as high as it may get
  let foot = 0; // how high the keys below it stood then, on one line or on two
  let less = 0; // and how much lower they are now
  let measured = ""; // what that height was measured for
  let lastAt = ""; // where the pointer was last
  let isOpen = false;
  let isResting = false; // it stands in its place with nobody in it, and nothing is lit
  let isHovered = false;
  let isLifted = false; // it stood in its place and was asked for over the page: that is where it goes back to
  let isLone = false; // its keys were pressed while nothing had the focus: then nothing gets it back
  let letGo: (() => void) | undefined; // of the page behind it
  let shownLife: AbortController | undefined; // while it can be seen, and is not on its way out

  const modal = createModal({ root, opener, panel, signal }, { isOpen: () => isOpen, close, opened: show, outside: true, events: [] });
  isOpen = modal.where === "place";
  const isOver = (): boolean => modal.where === "over";
  const tell = (type: string, detail: object, cancelable = false): boolean => root.dispatchEvent(new CustomEvent(type, { bubbles: true, cancelable, detail }));

  // ---- how far it is open: the surface, its shadow and its words come as one
  const movement = createSprings({ root, motion, signal }, isOpen ? { open: 1, veil: 0 } : { open: 0, veil: 0 }, (now) => {
    for (const [name, value] of Object.entries(now)) panel.style.setProperty(`--xpui-command-menu-${name}`, String(value));
    panel.toggleAttribute("data-xpui-moving", now.open !== 1);
    if (isOpen || Math.max(now.open, now.veil) > GONE) return;
    if (Math.max(now.open, now.veil) > 0) return movement.set({ open: 0, veil: 0 });
    end();
    if (isLifted) putBack();
  });

  // ---- the one highlight, how high the list is, and how much of each row the highlight is on
  const layout = createSprings({ root, motion, signal }, { y: 0, h: 0, on: 0, height: 0, full: 0 }, ({ h, on, height, full }) => {
    const y = litTop();
    const set = (name: string, value: string): void => list.style.setProperty(`--xpui-command-menu-${name}`, value);
    set("y", `${y}px`);
    set("h", `${h}px`);
    set("on", String(on));
    set("height", `${height}px`);
    set("left", `${Math.max(0, full - height + less)}px`);
    list.toggleAttribute("data-xpui-sizing", Math.abs(height - want) > 0.5);
    place.fade();
  });

  // ---- a second step: the name goes up into the search line, the rows come in from the side
  const flow = createSprings({ root, motion, signal }, { fx: 0, fy: 0, chip: 0, slide: 0 }, ({ fx, fy, chip: share, slide }) => {
    const set = (name: string, value: string): void => frame.style.setProperty(`--xpui-command-menu-${name}`, value);
    set("fx", `${fx}px`);
    set("fy", `${fy}px`);
    set("chip", String(share));
    set("slide", String(slide));
    set("fade", String(1 - 0.85 * Math.min(1, Math.abs(slide))));
    chip.toggleAttribute("hidden", step === undefined && share < 0.002);
  });

  // ---- what is in the list
  /** The letters that matched stay lit. What was found by a word that isn't in sight says which, at its other end. */
  function paint(entry: Entry, { hits, also }: Pick<Found, "hits" | "also"> = { hits: [], also: [] }): void {
    entry.row.querySelector(".xpui-command-menu__also")?.remove();
    if (also.length > 0) {
      const meant = page.createElement("span");
      meant.className = "xpui-command-menu__also";
      meant.textContent = also.join(" ");
      entry.label.after(meant);
    }
    entry.label.toggleAttribute("data-xpui-searching", hits.length > 0);
    if (hits.length === 0) {
      if (entry.label.textContent !== entry.text) entry.label.textContent = entry.text;
      return;
    }
    const marked = new Set(hits);
    const parts: (string | HTMLElement)[] = [];
    let run = "";
    let isHit = false;
    const flush = (): void => {
      if (run === "") return;
      if (isHit) {
        const hit = page.createElement("span");
        hit.className = "xpui-command-menu__hit";
        hit.textContent = run;
        parts.push(hit);
      } else parts.push(run);
      run = "";
    };
    for (let i = 0; i < entry.text.length; i++) {
      if (marked.has(i) !== isHit) {
        flush();
        isHit = !isHit;
      }
      run += entry.text[i]!;
    }
    flush();
    entry.label.replaceChildren(...parts);
  }

  function groupTag({ name, items }: Group, i: number): HTMLElement {
    const group = page.createElement("div");
    group.className = "xpui-command-menu__group";
    group.setAttribute("role", "group");
    const heading = page.createElement("div");
    heading.className = "xpui-command-menu__name";
    heading.id = `${base}-g${i}`;
    heading.textContent = name;
    group.setAttribute("aria-labelledby", heading.id);
    group.append(heading, ...items.map(({ element }) => element));
    return group;
  }

  /** Puts the rows that fit the search in their order. The ones used last come first while nothing is typed. */
  function render(): void {
    const query = field.value.trim();
    const pool = entries.filter((entry) => entry.step === step);
    const matches = new Map<Entry, Found>();
    let groups: Group[];
    if (query === "") {
      const lead = step === undefined ? recent.flatMap((value) => pool.find((entry) => entry.value === value) ?? []) : [];
      const named = new Map<string, Entry[]>();
      for (const entry of pool.filter((one) => !lead.includes(one))) named.set(step === undefined ? entry.group : "", [...(named.get(step === undefined ? entry.group : "") ?? []), entry]);
      groups = [...(lead.length > 0 ? [{ name: recentName, items: lead }] : []), ...[...named].map(([name, items]) => ({ name, items }))];
    } else {
      const found = pool.flatMap((entry, i) => {
        const match = findIn(query, entry.text, entry.words);
        if (!match) return [];
        matches.set(entry, match);
        // the ones used last win a tie, and then the order they were written in
        const used = recent.indexOf(entry.value);
        return [{ entry, score: match.score + (used < 0 ? 0 : 12 - used * 4) - i * 0.001 }];
      });
      groups = [{ name: "", items: found.sort((a, b) => b.score - a.score).map(({ entry }) => entry) }];
    }
    shown = groups.flatMap(({ items }) => items);
    for (const entry of shown) paint(entry, matches.get(entry));
    rows.replaceChildren(...groups.flatMap((group, i) => (group.name === "" ? group.items.map(({ element }) => element) : [groupTag(group, i)])));
    none.toggleAttribute("hidden", shown.length > 0);
    if (shown.length === 0) noneWords.textContent = `${noneWords.getAttribute("data-xpui-says") ?? ""} “${query}”`;
    if (current && !shown.includes(current)) {
      current.element.setAttribute("aria-selected", "false");
      current = undefined;
      field.removeAttribute("aria-activedescendant");
    }
    measure();
    place.reset();
    layout.set({});
  }

  /** Where a row begins in the list. A part that is moved with `translate` may be what its place is counted from, so this adds them up. */
  function topOf(element: HTMLElement): number {
    let top = 0;
    for (let at: HTMLElement | null = element; at && at !== list; at = at.offsetParent as HTMLElement | null) top += at.offsetTop;
    return top;
  }

  function measure(): void {
    spots = shown.map((entry) => ({ entry, top: topOf(entry.element), height: entry.element.offsetHeight }));
    const titles = [...rows.querySelectorAll<HTMLElement>(".xpui-command-menu__group:not([hidden]) > .xpui-command-menu__name")];
    lines = [
      ...spots.map(({ entry, top, height }) => ({ words: entry.row, top, height, pad: entry.label.offsetTop + 2 })),
      ...titles.map((words) => ({ words, top: topOf(words), height: words.offsetHeight, pad: 6, leads: true })),
    ].sort((a, b) => a.top - b.top);
  }

  /** The highlight is whole wherever it is seen: while the list moves under it, the ends of the list carry it along. */
  function litTop(): number {
    const { y, h } = layout.now;
    return want > h ? Math.min(list.scrollTop + want - h, Math.max(list.scrollTop, y)) : y;
  }

  /** How much of a row is beyond an end of the list: over the top less than nothing, under the foot more. */
  function beyond({ top, height }: { readonly top: number; readonly height: number }): number {
    const at = list.scrollTop;
    return top < at ? top - at : Math.max(0, top + height - at - want);
  }

  /** The list moves. By hand, what is pointed at stays in sight: the choice goes to the next row that is all there. */
  function follow(byHand: boolean): void {
    const spot = byHand ? spots.find(({ entry }) => entry === current) : undefined;
    if (spot && want > spot.height) {
      const whole = spots.filter((one) => Math.abs(beyond(one)) <= SLACK);
      const next = beyond(spot) < -SLACK ? whole[0] : beyond(spot) > SLACK ? whole[whole.length - 1] : undefined;
      if (next) return aim(next.entry);
    }
    layout.set({});
  }

  /** How many rows, for someone who can't see them. */
  function count(): void {
    const n = shown.length;
    const words = said.getAttribute(n === 0 ? "data-xpui-none" : n === 1 ? "data-xpui-one" : "data-xpui-many") ?? "";
    said.textContent = words.replace("{n}", String(n));
  }

  /** Where a list that is longer than its room ends: after a whole row, never through one and never on a title. The fade and the panel's edge say there is more. */
  function cutAt(most: number): number {
    measure();
    const ends = spots.map(({ top, height }) => top + height).filter((end) => end <= most + 0.5);
    return ends.length > 0 ? Math.max(...ends) : most;
  }

  /**
   * The list is as high as its rows, up to what the stylesheet allows. Where there are fewer of them than there were with all the
   * commands, what is left stays empty below them, inside the surface: that keeps its height for as long as it is open.
   */
  function fit(snap = false): void {
    const most = parseFloat(view.getComputedStyle(list).maxHeight) || Infinity;
    const tall = content.offsetHeight;
    const its = `${field.offsetWidth} ${field.offsetHeight} ${most}`; // another width, spacing or window: all of them are measured again
    if (step === undefined && field.value.trim() === "" && its !== measured) {
      measured = its;
      kept = 0;
      isFull = tall > most;
      foot = keys.offsetHeight;
    }
    less = foot - keys.offsetHeight;
    const room = isFull && kept > 0 ? Math.min(kept, most) : most;
    const isLonger = tall > room;
    want = isLonger ? cutAt(room) : tall;
    kept = Math.max(kept, want);
    const full = Math.min(kept, most);
    list.toggleAttribute("data-xpui-keeps", isLonger && isOver());
    layout.set({}); // the keys have changed their lines at once, and so does what is left
    if (snap) layout.set({ height: want, full });
    else layout.to({ height: want, full }, springs.turn, { height: 1, full: 1 });
  }

  // ---- the highlight
  /** In its own place it lights nothing while the focus and the pointer are elsewhere. What was pointed at is kept for who comes next. */
  function rest(now = false): void {
    if (!isOpen || isOver() || isResting || isHovered || panel.contains(focusedFrom(root))) return;
    isResting = true;
    if (now) layout.set({ on: 0 });
    else layout.to({ on: 0 }, springs.turn, { on: 24 });
    tell(POINT, { value: undefined, step });
  }
  function wake(): void {
    if (!isResting) return;
    glide();
    tell(POINT, { value: current?.value, step });
  }

  function glide(): void {
    isResting = false;
    const element = current?.element;
    if (!element) return layout.to({ on: 0 }, springs.turn, { on: 24 });
    measure();
    const [y, h] = [topOf(element), element.offsetHeight];
    if (layout.now.on < 0.01) layout.set({ y, h }); // it begins where it is first needed, and does not come from somewhere
    layout.to({ y, h, on: 1 }, springs.track, { y: 1, h: 1, on: 24 });
  }

  /** Points at one. Nothing but the highlight moves: the focus stays in the search line. */
  function aim(next: Entry | undefined, scrolls: "softly" | "now" | false = false): void {
    if (next !== current) {
      current?.element.setAttribute("aria-selected", "false");
      current = next;
      next?.element.setAttribute("aria-selected", "true");
      if (next) field.setAttribute("aria-activedescendant", next.element.id);
      else field.removeAttribute("aria-activedescendant");
      if (isOpen) tell(POINT, { value: next?.value, step });
    }
    glide();
    if (next && scrolls) place.show({ top: topOf(next.element), height: next.element.offsetHeight }, scrolls === "now");
  }

  function walk(by: number): void {
    if (shown.length === 0) return;
    const at = current ? shown.indexOf(current) : -1;
    const length = shown.length;
    // one step wraps round at either end; a page stops there
    const next = Math.abs(by) === 1 ? (at < 0 ? (by > 0 ? 0 : length - 1) : (at + by + length) % length) : Math.min(length - 1, Math.max(0, at + by));
    aim(shown[next], "softly");
  }

  // ---- choosing
  function remember(value: string): void {
    recent = [value, ...recent.filter((one) => one !== value)].slice(0, Math.max(0, Math.floor(options.most)));
  }

  /** It runs. A page that does not want it shut says so with `preventDefault()`. */
  function run(entry: Entry): void {
    const free = tell(RUN, { value: entry.value, label: entry.text, step: entry.step }, true);
    remember(entry.step ?? entry.value);
    if (!isOpen) return;
    if (free) return close("run");
    // a page that keeps it open gets it ready for the next command
    if (step !== undefined) return back();
    field.value = "";
    render();
    aim(shown[0]);
    fit();
    count();
    rest(); // it may have been run by its own keys, from anywhere on the page
  }

  function enter(entry: Entry): void {
    const from = entry.label.getBoundingClientRect();
    step = entry.value;
    field.value = "";
    field.setAttribute("placeholder", entry.ask ?? asking);
    chipText.textContent = entry.text;
    frame.setAttribute("data-xpui-step", "");
    chip.removeAttribute("hidden");
    frame.style.setProperty("--xpui-command-menu-chip-width", `${chip.offsetWidth}px`);
    flow.set({ fx: 0, fy: 0, chip: 0, slide: 0 });
    const to = chipText.getBoundingClientRect();
    // the word is where it was, and goes up into the line; the rows of the step come in from the side
    flow.set({ fx: from.left - to.left, fy: from.top - to.top, slide: 1 });
    render();
    aim(shown[0]);
    fit();
    flow.to({ fx: 0, fy: 0, chip: 1, slide: 0 }, springs.turn, { fx: 1, fy: 1, chip: 40, slide: 16 });
    count();
  }

  function back(): void {
    if (step === undefined) return;
    const was = entries.find((entry) => entry.value === step && entry.step === undefined);
    const from = chipText.getBoundingClientRect();
    step = undefined;
    field.value = "";
    field.setAttribute("placeholder", asking);
    frame.removeAttribute("data-xpui-step");
    render();
    fit();
    // the word goes back down to the row it came from, and the rows come in from the other side
    const to = was && shown.includes(was) ? was.label.getBoundingClientRect() : from;
    flow.set({ slide: -1 });
    flow.to({ fx: flow.now.fx + to.left - from.left, fy: flow.now.fy + to.top - from.top, chip: 0, slide: 0 }, springs.turn, { fx: 1, fy: 1, chip: 40, slide: 16 });
    aim(was && shown.includes(was) ? was : shown[0], "now");
    count();
  }

  /** As nobody has used it yet. */
  function freshen(): void {
    current?.element.setAttribute("aria-selected", "false");
    current = undefined;
    step = undefined;
    frame.removeAttribute("data-xpui-step");
    field.value = "";
    field.setAttribute("placeholder", asking);
    flow.set({ fx: 0, fy: 0, chip: 0, slide: 0 });
    said.textContent = "";
  }

  // ---- opening and closing, as the dialog does it
  function watch(): void {
    shownLife = new AbortController();
    const sizes = new view.ResizeObserver(() => fit());
    sizes.observe(content);
    shownLife.signal.addEventListener("abort", () => sizes.disconnect());
    view.addEventListener("resize", () => fit(true), { signal: shownLife.signal }); // a lower window leaves less room
    if (isOver()) fitRoom(panel, "command-menu", shownLife.signal);
  }

  function move(): void {
    isOpen = true;
    watch();
    if (isOver()) layout.set({ height: 0, full: 0, on: 0 }); // the list opens out of the search line
    measured = "";
    render();
    aim(shown[0]);
    fit(!isOver());
    movement.to({ open: 1, veil: isOver() ? 1 : 0 }, springs.turn);
    tell(TOGGLE, { open: true });
  }

  /** Over the page, with the focus in the search line. */
  function show(): void {
    if (modal.where === "place" && isOpen) lift();
    if (modal.where) end();
    freshen();
    field.toggleAttribute("autofocus", true);
    letGo = holdPage(panel);
    if (modal.show()) {
      isOpen = true;
      movement.set({ open: 1, veil: 1 }); // the browser had opened it before the script was there
    }
    move();
  }

  /** Out of its place, whose room stays. Who was in it is kept beside it meanwhile. */
  function lift(): void {
    isLifted = true;
    root.style.height = view.getComputedStyle(root).height;
    root.toggleAttribute("data-xpui-lifted", true);
    if (panel.matches(":focus-within")) keepFocus();
  }

  /** What a dialog gives the focus back to as it closes. Without it, that would be some other button around here. */
  function keepFocus(): void {
    root.tabIndex = -1;
    root.focus({ preventScroll: true });
  }

  function letFocusGo(): void {
    isLone = false;
    root.blur();
    root.removeAttribute("tabindex");
  }

  /** Into its place again, and whoever was in it too, unless they have gone on since. */
  function putBack(): void {
    isLifted = false;
    root.removeAttribute("data-xpui-lifted");
    unfold();
    if (isLone) return; // with less movement it is back before the dialog has told that it closed
    if (focusedFrom(root) === root) field.focus({ preventScroll: true });
    root.removeAttribute("tabindex");
  }

  /** In its own place, where it stood when the page opened. The focus stays where it is. */
  function unfold(): void {
    if (isOver()) end();
    freshen();
    panel.removeAttribute("role");
    modal.unfold();
    move();
    rest(true);
  }

  function close(why: Closed): void {
    if (!isOpen || signal.aborted) return;
    isOpen = false;
    shownLife?.abort();
    if (isLone) panel.addEventListener("close", letFocusGo, { once: true, signal }); // only then has everybody looked where the focus is
    modal.leave();
    letGo?.();
    movement.to({ veil: 0 }, springs.turn);
    movement.to({ open: 0 }, springs.touch);
    tell(TOGGLE, { open: false, reason: why });
    tell(POINT, { value: undefined, step });
  }

  /** There is nothing left of it to see. */
  function end(): void {
    shownLife?.abort();
    modal.end();
    letGo?.();
  }

  function toggle(): void {
    if (isOpen && isOver()) return close("shortcut");
    const from = focusedFrom(root);
    isLone = !from || from === page.body;
    if (isLone) keepFocus();
    show();
  }

  // ---- what people do
  const canRead = (entry: Entry): boolean => want === 0 || Math.abs(beyond({ top: topOf(entry.element), height: entry.element.offsetHeight })) <= READ;
  const entryOf = (target: EventTarget | null): Entry | undefined => {
    const row = (target as Element | null)?.closest?.(".xpui-command-menu__option");
    return row ? byElement.get(row) : undefined;
  };

  field.addEventListener("input", () => {
    render();
    aim(shown[0]);
    fit();
    count();
  }, { signal });

  field.addEventListener("keydown", (event) => {
    if (event.isComposing || event.keyCode === 229) return; // an input method has the key
    switch (event.key) {
      case "ArrowDown":
      case "ArrowUp":
        event.preventDefault();
        walk(event.key === "ArrowDown" ? 1 : -1);
        break;
      case "PageDown":
      case "PageUp":
        event.preventDefault();
        walk(event.key === "PageDown" ? PAGE : -PAGE);
        break;
      case "Enter":
        event.preventDefault();
        if (current && !event.repeat) {
          if (current.ask !== undefined) enter(current);
          else run(current);
        }
        break;
      case "Backspace":
        if (field.value === "" && step !== undefined && !event.repeat) {
          event.preventDefault();
          back();
        }
        break;
    }
  }, { signal });

  list.addEventListener("pointermove", (event) => {
    const at = `${event.clientX},${event.clientY}`;
    if (event.pointerType === "touch" || at === lastAt) return; // a list that scrolls under a pointer that stands still moves nothing
    lastAt = at;
    const entry = entryOf(event.target);
    if (!entry || !canRead(entry)) return;
    if (entry === current) wake();
    else aim(entry);
  }, { signal });
  for (const [type, isIn] of [["pointerenter", true], ["pointerleave", false]] as const) {
    panel.addEventListener(type, (event) => {
      isHovered = isIn && event.pointerType !== "touch";
      rest();
    }, { signal });
  }
  panel.addEventListener("focusin", wake, { signal });
  panel.addEventListener("focusout", ({ relatedTarget: to }) => void ((to && panel.contains(to as Node)) || rest()), { signal });
  // a press on a row, or on the name in the search line, leaves the focus where it is
  for (const keeps of [list, chip]) keeps.addEventListener("mousedown", (event) => event.preventDefault(), { signal });
  list.addEventListener("click", (event) => {
    const entry = entryOf(event.target);
    if (!entry) return;
    if (!canRead(entry)) return aim(entry, "softly"); // its words were not to be seen: first it comes into sight
    aim(entry);
    if (entry.ask !== undefined) enter(entry);
    else run(entry);
  }, { signal });
  chip.addEventListener("click", back, { signal });
  clear.addEventListener("click", () => {
    field.value = "";
    render();
    aim(shown[0]);
    fit();
    count();
    field.focus();
  }, { signal });

  opener?.addEventListener("click", () => void (isOpen || show()), { signal });

  // Ctrl K from anywhere, and the keys of the commands: shown, so they work
  page.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.isComposing || signal.aborted) return;
    if (options.shortcut && event.key.toLowerCase() === "k" && (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey) {
      event.preventDefault(); // also while it is held down: the browser has a use of its own for it
      return void (event.repeat || toggle());
    }
    if (event.repeat) return;
    const asked = entries.find(({ keys }) => keys !== undefined && hasModifier(keys) && isPressed(keys, event));
    if (!asked) return;
    event.preventDefault();
    if (asked.ask !== undefined) {
      if (!isOpen) show();
      enter(asked);
    } else run(asked);
  }, { signal });

  // ---- set up
  mountButtons(root, signal);
  attachCaret({ root, motion, signal }, field, { line: "outline" });
  attachCovered({ signal }, rows, part("mark"), "xpui-command-menu__covered");
  const place = attachScrollPlace({ root, motion, signal }, list, {
    edge: frame,
    room: () => want || list.clientHeight,
    rows: () => lines,
    highlight: () => (current && layout.now.on > 0.01 ? { top: litTop(), height: layout.now.h } : undefined),
    onScroll: follow,
  });
  const commands: readonly (readonly [HTMLElement | null, string])[] = [[opener, "command"], [opener, "commandfor"], ...(options.shortcut ? [] : [[opener, "aria-keyshortcuts"] as const])];
  const written = commands.map(([on, name]) => [on, name, on?.getAttribute(name) ?? null] as const);
  for (const [on, name] of commands) on?.removeAttribute(name); // for a page without this script
  const cap = opener?.querySelector(".xpui-command-menu__shown");
  cap?.toggleAttribute("hidden", !options.shortcut);
  if (isMac) for (const key of root.querySelectorAll<HTMLElement>("[data-xpui-mod]")) key.textContent = "Cmd";
  field.setAttribute("aria-controls", rows.id);
  rows.setAttribute("aria-label", panel.getAttribute("aria-label") ?? "");

  render();
  if (!isOpen && panel.open) show();
  else {
    movement.set({});
    flow.set({});
    if (isOpen) {
      watch();
      aim(shown[0]);
      fit(true);
      rest(true);
    }
  }

  signal.addEventListener("abort", () => {
    shownLife?.abort();
    isOpen = isLifted = false;
    letGo?.();
    cap?.removeAttribute("hidden");
    for (const name of ["data-xpui-lifted", "tabindex"]) root.removeAttribute(name);
    for (const name of ["moving"]) panel.removeAttribute(`data-xpui-${name}`);
    for (const name of ["keeps", "sizing"]) list.removeAttribute(`data-xpui-${name}`);
    for (const name of ["open", "veil", "above", "room"]) panel.style.removeProperty(`--xpui-command-menu-${name}`);
    field.removeAttribute("aria-activedescendant");
    for (const [on, name, value] of written) {
      if (value === null) on?.removeAttribute(name);
      else on?.setAttribute(name, value);
    }
  });
  // the markup is given back last, when the behaviours it uses (the scrollbar, the covered copy) have taken their own marks away
  AbortSignal.any([signal]).addEventListener("abort", () => {
    field.value = "";
    for (const [on, names] of [[frame, ["fx", "fy", "chip", "slide", "fade", "chip-width"]], [list, ["y", "h", "on", "height", "left"]]] as const) {
      for (const name of names) on.style.removeProperty(`--xpui-command-menu-${name}`);
    }
    for (const undo of asWritten) undo();
    // a style attribute is left behind empty by the properties that were set and taken away again
    for (const on of root.querySelectorAll("[style]")) if (on.getAttribute("style") === "") on.removeAttribute("style");
  });

  return {
    get isOpen() {
      return isOpen;
    },
    /** As a press on its button does. One that stands open on the page unfolds in its place, and leaves the focus where it is. */
    open(): void {
      if (isOpen || signal.aborted || !panel.isConnected) return;
      if (stands) unfold();
      else show();
    },
    close: (): void => close("call"),
    /** Points at the command with this value, or at the first. The focus stays where it is. */
    point(value?: string): void {
      aim(value === undefined ? shown[0] : (shown.find((entry) => entry.value === value) ?? shown[0]), "softly");
    },
    /** Types this into the search line, for a page that shows it. Nothing is read out. */
    search(text: string): void {
      field.value = text;
      render();
      aim(shown[0]);
      fit();
    },
    /** Opens the second step of a command, as choosing it does. */
    into(value: string): void {
      const entry = shown.find((one) => one.value === value && one.ask !== undefined);
      if (entry && step === undefined) enter(entry);
    },
    /** One step back. */
    back,
    /** Changes the words of a command for as long as the page wants, as "Hide 6 finished tasks". Without words it says what it said at first. */
    describe(value: string, words?: string): void {
      const entry = entries.find((one) => one.value === value && one.step === undefined);
      if (!entry) return;
      entry.text = words ?? entry.original;
      const match = field.value.trim() === "" ? undefined : findIn(field.value, entry.text, entry.words);
      paint(entry, match);
    },
    /** The values of the commands, in the order they were written. */
    values: (): string[] => entries.filter((entry) => entry.step === undefined).map((entry) => entry.value),
    /** The values of the commands used last, the latest first. */
    recent: (): string[] => [...recent],
  };
});
