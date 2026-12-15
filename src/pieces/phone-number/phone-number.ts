import { announce, prepareAnnounce } from "../../behaviours/announce.ts";
import { ownId, putBack } from "../../behaviours/attributes.ts";
import { attachCaret } from "../../behaviours/caret.ts";
import { createLayer } from "../../behaviours/dismiss.ts";
import { ADRIFT, createFloating } from "../../behaviours/floating.ts";
import { onReset, onReturn } from "../../behaviours/form-reset.ts";
import { createSprings } from "../../behaviours/springs.ts";
import { onTouch } from "../../behaviours/touch.ts";
import { createMount } from "../../core/runtime/index.ts";
import { defineSpring } from "../../core/spring.ts";
import { springs } from "../../tokens/motion.ts";
import { countries, search, type Country } from "./countries.ts";
import { caretAfter, digitsOf, empty, group, read, trunkOf } from "./number.ts";

export const defaults = {
  /** The country that stands there from the start, in two letters. */
  country: "US",
  /** Only these countries: "US CA GB". Without any, all of them. */
  only: "",
};

/** What it tells the page, on its root: `{ country, value }`. Only when the country is another one. */
export const events = { country: "xpui-phone-number-country" } as const;

/** How many rows are in sight. The last one is cut, so it is seen that more come. */
const ROWS = 5.5;
/** So many rows stand ready above and below what is in sight, and no others are in the page. */
const READY = 6;
/** With fewer rows than this below it, it opens to the side with more room. */
const FEW = 3.5;
/** The open block stays this far from the edges of the window, in px. */
const EDGE = 8;
/** How far the colour looks out over the cut, in px. */
const PEEK = { rest: 0, near: 4, pressed: 8 } as const;
/** Between the words that are typed and the code, in px. */
const APART = 10;

/** The colour runs over the number and back, and the block opens with it. */
const opening = defineSpring(420, 1);

/**
 * A phone number and its country in one block. The country is the colour at its start, with the code right in front of the digits.
 * Pressed, the colour runs over the number and takes the code along on its edge, the block gets taller with the countries in it,
 * and what is typed stands in the colour. It always says which country Enter takes. Then it goes back, and the digits stand where they
 * stood, in the groups of the new country.
 */
export const mount = createMount(defaults, ({ root, options, motion, signal }) => {
  const find = <Part extends HTMLElement>(name: string): Part => root.querySelector<Part>(`.xpui-phone-number__${name}`)!;
  const [body, surface, shade, paper, slice, title, code, opener, list, light, strip, rest, says] = ["body", "surface", "shade", "paper", "slice", "country", "code", "open", "list", "near", "strip", "empty", "says"].map((name) => find(name)) as [HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement];
  const input = find<HTMLInputElement>("input");
  const typed = find<HTMLInputElement>("search");
  const page = root.ownerDocument;
  const view = page.defaultView!;
  const all = countries(options.only);

  putBack(signal, [[input, "id", "name", "aria-describedby", "aria-invalid"], [root.querySelector("label"), "for"], [says, "id"], [list, "id"], [typed, "aria-controls", "aria-expanded", "tabindex"], [opener, "aria-expanded", "aria-label"]]);
  const id = ownId(input);
  root.querySelector("label")!.setAttribute("for", id);
  says.id = `${id}-wrong`;
  list.id = `${id}-countries`;
  typed.setAttribute("aria-controls", list.id);

  // the form gets the whole number under the field's name. Without this script it gets what was typed
  const whole = page.createElement("input");
  whole.setAttribute("type", "hidden");
  whole.setAttribute("name", input.getAttribute("name") ?? "phone");
  input.removeAttribute("name");
  input.after(whole);

  const first = all.find(({ iso }) => iso === options.country.toUpperCase()) ?? all[0]!;
  let chosen = first; // by hand, or by a code
  let now = first; // the one that stands there: a shared code can turn out to be the neighbour's
  let digits = "";
  let half = ""; // "+4", while somebody types a code
  let before = ""; // what stood in the field last

  const px = (name: string, value: number): void => root.style.setProperty(`--xpui-phone-number-${name}`, `${value}px`);
  /** On whole pixels of the screen: the colour, the code on its edge and the block's edge arrive together. */
  const onPixel = (value: number): number => Math.round(value * (view.devicePixelRatio || 1)) / (view.devicePixelRatio || 1);

  // ---- the number ----

  const problem = (): string => {
    if (half) return all.some((one) => one.code.startsWith(half)) ? "Finish the country code" : "No such country code";
    const length = digits.length - trunkOf(now, digits);
    if (length === 0) return "";
    const by = length < now.least ? now.least - length : length > now.most ? now.most - length : 0;
    return by === 0 ? "" : `${by > 0 ? "Add" : "Take out"} ${Math.abs(by)} digit${Math.abs(by) === 1 ? "" : "s"}`;
  };
  function setWrong(sentence = ""): void {
    if (sentence === "") {
      input.removeAttribute("aria-invalid"); // the words stay while they go
      return input.removeAttribute("aria-describedby");
    }
    says.textContent = sentence;
    input.setAttribute("aria-invalid", "true");
    input.setAttribute("aria-describedby", says.id);
  }

  /** The country's name and code, in the colour. While one is looked for, it is the one that Enter takes. */
  function name(one: Country | undefined): void {
    const [words, sort] = one ? [one.name, one.code] : ["No such country", ""];
    if (title.textContent !== words) title.textContent = words;
    if (code.textContent !== sort) code.textContent = sort;
  }

  /** Writes what is known into the field: the digits in their groups, and behind them the places that are still empty. */
  function write(at?: number): void {
    const text = half ? [half, digits].filter(Boolean).join(" ") : group(digits, now);
    if (input.value !== text) input.value = text;
    if (at !== undefined && input.matches(":focus") && input.selectionStart !== at) input.setSelectionRange(at, at);
    before = text;
    const open = half || digits.length - trunkOf(now, digits) >= now.least ? "" : empty(digits, now); // none as soon as it can be whole
    const had = page.createElement("span");
    had.textContent = text;
    rest.replaceChildren(had, open);
    input.setCustomValidity(problem());
    whole.value = half || digits.length - trunkOf(now, digits) === 0 ? "" : now.code + digits.slice(trunkOf(now, digits));
  }

  function setCountry(next: Country, tell: boolean): void {
    const was = now;
    now = next;
    if (next.code !== chosen.code) chosen = next;
    if (!isOpen) name(next);
    opener.setAttribute("aria-label", `Country: ${next.name}, ${next.code}`);
    if (was === next || !tell) return;
    root.dispatchEvent(new CustomEvent(events.country, { bubbles: true, detail: { country: next.iso, value: whole.value } }));
  }

  /** Reads what stands in the field, and writes it as it is written in that country. */
  function take(raw: string, at: number, isWhole: boolean, tell: boolean): void {
    const found = read(raw, at, isWhole, all, chosen);
    half = found.code;
    digits = found.digits;
    const was = now;
    now = found.country;
    write(half ? found.before + 1 : caretAfter(found.before, group(digits, now)));
    now = was;
    setCountry(found.country, tell);
    if (tell && was !== found.country) announce(root, found.country.name);
    if (input.hasAttribute("aria-invalid")) setWrong();
  }

  input.addEventListener("input", (event) => {
    const { inputType = "", isComposing } = event as InputEvent;
    if (isComposing) return;
    let raw = input.value;
    let at = input.selectionStart ?? raw.length;
    // only a space was deleted: the digit beside it was meant
    if (raw.length === before.length - 1 && digitsOf(raw) === digitsOf(before) && before[at] === " ") {
      if (inputType === "deleteContentBackward") raw = raw.slice(0, --at) + raw.slice(at + 1);
      else if (inputType === "deleteContentForward") raw = raw.slice(0, at) + raw.slice(at + 1);
    }
    take(raw, at, !/^(?:insertText|insertCompositionText|delete|history)/.test(inputType), true);
  }, { signal });
  input.addEventListener("compositionend", () => take(input.value, input.selectionStart ?? input.value.length, false, true), { signal });
  // a browser may keep its change event to itself where a script has written into the field
  let told = "";
  input.addEventListener("change", () => void (told = whole.value), { signal });
  root.addEventListener("focusout", ({ relatedTarget }) => {
    if (surface.contains(relatedTarget as Node | null) || isOpen) return; // still at it
    setWrong(problem());
    if (told !== whole.value) input.dispatchEvent(new Event("change", { bubbles: true }));
  }, { signal });
  input.addEventListener("invalid", (event) => {
    event.preventDefault(); // our sentence instead of the browser's
    setWrong(problem() || (input.getAttribute("data-xpui-missing") ?? "Enter a phone number"));
    const firstWrong = Array.from(input.form?.elements ?? [input]).find((one) => "validity" in one && !(one as HTMLInputElement).validity.valid && (one as HTMLInputElement).willValidate);
    if (firstWrong === input) input.focus();
  }, { signal });

  // ---- how it is drawn: the colour's edge, the block's edge and the one that is near, each from one number ----

  let isOpen = false;
  let closed = 0; // how wide the colour is at rest
  let width = 0;
  let head = 0; // how high the block is at rest
  let row = 0;
  let most = 0; // how much higher the block gets with all of them
  let shown: Country[] = [];
  let near = 0; // the row of the one that Enter takes

  const move = createSprings({ root, motion, signal }, { run: 0, tall: 0, y: 0, peek: 0 }, ({ run, tall, y, peek }) => {
    const looks = onPixel(peek);
    if (!body.hasAttribute("data-xpui-at")) {
      if (looks > 0) root.style.setProperty("--xpui-phone-number-peek", `${looks}px`);
      else root.style.removeProperty("--xpui-phone-number-peek");
      return;
    }
    const full = width - start - codeRoom;
    const high = Math.max(0, tall);
    // written on the parts that move, so the rows are not worked out anew with them
    slice.style.width = `${run === 1 ? width : onPixel(closed + run * (width - closed))}px`;
    slice.style.setProperty("--xpui-phone-number-read", `${Math.max(0, run * full)}px`);
    surface.style.height = `${head + onPixel(high)}px`;
    shade.style.opacity = String(Math.min(1, high / row)); // the shadow comes with the first row
    light.style.translate = `0 ${onPixel(y)}px`;
    if (!isOpen && run === 0 && tall === 0) land();
  });
  let start = 0; // where the words begin in the colour
  let codeRoom = 0; // and what is left free for the code at its end

  const floating = createFloating({ opener: root, panel: body, signal }, { side: "below", align: "start", width: "opener", height: 100000, margin: 0, gap: "--xpui-phone-number-over" }, ({ side }) => body.setAttribute("data-xpui-at", side));
  body.removeAttribute("popover"); // only while it is open

  /** How many rows there is room for. Where not all of them fit, the last one is cut. */
  function fit(): void {
    const { top, bottom } = root.getBoundingClientRect();
    const { offsetTop, height } = view.visualViewport!;
    const [below, above] = [offsetTop + height - bottom - EDGE, top - offsetTop - EDGE];
    const want = Math.min(all.length, ROWS) * row;
    const room = below >= Math.min(want, FEW * row) ? below : Math.max(below, above);
    most = want <= room ? want : (Math.max(1, Math.floor(room / row - 0.5)) + 0.5) * row;
    px("most", most);
  }

  /** Over the page, at its own place. */
  function lift(): void {
    if (body.hasAttribute("data-xpui-at")) return;
    // first everything is measured, and then everything is written: so the page is laid out once
    closed = opener.offsetWidth - onPixel(move.now.peek);
    width = surface.offsetWidth;
    head = surface.offsetHeight;
    row = parseFloat(view.getComputedStyle(list).getPropertyValue("line-height")) || 44;
    start = typed.offsetLeft;
    codeRoom = APART + (parseFloat(view.getComputedStyle(code).right) || 0) + Math.max(code.offsetWidth, 60);
    fit();
    px("wide", width - start - codeRoom);
    move.set({ peek: 0 });
    body.setAttribute("data-xpui-at", "below");
    body.popover = "manual";
    floating.show();
  }
  /** Closed: back in its place on the page. */
  function land(): void {
    if (!body.hasAttribute("data-xpui-at")) return;
    floating.hide();
    body.removeAttribute("popover");
    body.removeAttribute("data-xpui-at");
    typed.value = "";
    for (const one of ["wide", "most"]) root.style.removeProperty(`--xpui-phone-number-${one}`);
    for (const [part, ...names] of [[slice, "width", "--xpui-phone-number-read"], [surface, "height"], [shade, "opacity"], [light, "translate"]] as const) for (const one of names) part.style.removeProperty(one);
    if (isOver) move.to({ peek: PEEK.near }, springs.touch, { peek: 1 });
  }

  // ---- the countries ----

  const made = new Map<string, HTMLElement>();
  /** A row, made once. */
  function rowOf(words: string, of: string): HTMLElement {
    const had = made.get(of);
    if (had) return had;
    const one = page.createElement("div");
    one.className = "xpui-phone-number__row";
    one.id = `${id}-${of}`;
    one.setAttribute("role", "option");
    for (const text of words.split("\n")) one.append(Object.assign(page.createElement("span"), { textContent: text }));
    made.set(of, one);
    return one;
  }
  const back = rowOf("Show all countries", "all");

  /** The ones that fit what is typed. With nothing typed the one that stands there comes first, and then all the others by the alphabet. */
  function sift(): void {
    const text = typed.value.trim();
    shown = text === "" ? [now, ...all.filter((one) => one !== now)] : search([first, ...all.filter((one) => one !== first)], text); // of two that fit alike, the one it began with
    const rolls = shown.length * row > reach() + 1;
    // half a row of room at the end, so that a whole row stands under the colour there too
    strip.style.height = `${(Math.max(1, shown.length) + (rolls ? 0.5 : 0)) * row}px`;
    list.scrollTop = 0;
    lay(true);
    point(0, true);
  }
  let from = 0;
  /** Puts the rows into the page that are in sight, and some more on both sides. */
  function lay(isNew = false): void {
    const top = Math.max(0, Math.floor(list.scrollTop / row) - READY);
    if (!isNew && Math.abs(top - from) < READY / 2) return;
    from = top;
    const rows = shown.slice(from, from + Math.ceil(ROWS) + 2 * READY).map((one, i) => {
      const element = rowOf(`${one.name}\n${one.code}`, one.iso);
      element.style.top = `${(from + i) * row}px`;
      for (const [name, value] of [["selected", one === now], ["setsize", shown.length], ["posinset", from + i + 1]] as const) element.setAttribute(`aria-${name}`, String(value));
      return element;
    });
    strip.replaceChildren(...(rows.length > 0 ? rows : [back]));
  }
  list.addEventListener("scroll", () => lay(), { signal });
  const reach = (): number => Math.min(most, Math.max(1, shown.length) * row);

  /** The one that Enter takes. The colour says it. */
  function point(at: number, atOnce = false): void {
    near = at;
    name(shown[at]);
    typed.setAttribute("aria-activedescendant", `${id}-${shown[at]?.iso ?? "all"}`);
    if (atOnce) move.set({ y: at * row });
    else move.to({ y: at * row }, springs.track, { y: 1 });
  }
  /** Whole rows under the colour, always: the cut one is at the other end. */
  function show(): void {
    const top = Math.round(list.scrollTop / row);
    const last = near + 1 - Math.floor(reach() / row + 0.01);
    list.scrollTop = Math.min(near, Math.max(top, last)) * row;
    lay();
  }

  function open(takes = true): void {
    if (isOpen || signal.aborted || input.disabled) return;
    lift();
    isOpen = true;
    root.setAttribute("data-xpui-open", "");
    typed.value = "";
    typed.tabIndex = 0;
    typed.setAttribute("aria-expanded", "true");
    opener.setAttribute("aria-expanded", "true");
    sift();
    if (takes) typed.focus({ preventScroll: true });
    layer.open();
    move.to({ run: 1, tall: reach() }, opening, { run: width, tall: 1 });
  }
  function close(): void {
    if (!isOpen) return;
    isOpen = false;
    root.removeAttribute("data-xpui-open");
    typed.tabIndex = -1;
    typed.setAttribute("aria-expanded", "false");
    typed.removeAttribute("aria-activedescendant");
    opener.setAttribute("aria-expanded", "false");
    name(now);
    layer.closed();
    move.to({ run: 0, tall: 0 }, opening, { run: width, tall: 1 });
  }
  const layer = createLayer({ panel: list, opener: surface, signal }, {
    close: (reason) => {
      const isIn = surface.contains(page.activeElement);
      close();
      if (reason === "escape" && isIn) opener.focus({ preventScroll: true });
    },
    focus: "opener",
  });
  body.addEventListener(ADRIFT, close, { signal });

  /** It stands in the colour already. The digits are covered now, so nobody sees them change their groups. */
  function choose(one: Country | undefined): void {
    if (!one) return showAll();
    chosen = one;
    half = "";
    const count = digitsOf(input.value.slice(0, input.selectionStart ?? 0)).length;
    const wasNow = now;
    now = one;
    write();
    now = wasNow;
    setCountry(one, true);
    if (input.hasAttribute("aria-invalid")) setWrong(problem());
    const isIn = surface.contains(page.activeElement);
    close();
    if (!isIn) return; // a script did it: the focus stays where somebody has it
    input.focus({ preventScroll: true });
    const at = caretAfter(count, input.value);
    input.setSelectionRange(at, at);
  }
  function showAll(): void {
    typed.value = "";
    hear();
    typed.focus({ preventScroll: true });
  }
  function hear(): void {
    sift();
    move.to({ tall: reach() }, springs.turn, { tall: 1 });
  }

  // ---- hand and keys ----

  opener.addEventListener("click", () => open(), { signal });
  let isOver = false;
  const look = (to: keyof typeof PEEK): void => void (body.hasAttribute("data-xpui-at") || move.to({ peek: PEEK[to] }, springs.touch, { peek: 1 }));
  onTouch(opener, signal, {
    near: (on) => look((isOver = on) ? "near" : "rest"),
    press: () => look("pressed"),
    release: () => look(isOver ? "near" : "rest"),
  });
  typed.addEventListener("input", (event) => {
    event.stopPropagation(); // the page hears of the number, and not of the search
    hear();
  }, { signal });
  typed.addEventListener("change", (event) => event.stopPropagation(), { signal });
  typed.addEventListener("keydown", (event) => {
    if (event.isComposing || event.keyCode === 229 || event.ctrlKey || event.metaKey || event.altKey) return;
    const to = ({ ArrowDown: near + 1, ArrowUp: near - 1, PageDown: near + 5, PageUp: near - 5 } as Record<string, number>)[event.key];
    if (to !== undefined) {
      event.preventDefault();
      point(Math.max(0, Math.min(shown.length - 1, to)));
      show();
    } else if (event.key === "Enter") {
      event.preventDefault(); // it chooses, and doesn't send the form
      choose(shown[near]);
    } else if (event.key === "Tab") {
      if (event.shiftKey) return close();
      event.preventDefault();
      choose(shown[near] ?? now);
    }
  }, { signal });
  const rowUnder = ({ target }: Event): number => {
    const under = (target as Element).closest(".xpui-phone-number__row");
    return under ? shown.findIndex(({ iso }) => made.get(iso) === under) : -1;
  };
  let last = "";
  list.addEventListener("pointermove", (event) => {
    const at = `${event.clientX} ${event.clientY}`;
    if (event.pointerType === "touch" || at === last || !isOpen) return; // a list that comes or scrolls under a pointer that rests moves nothing
    last = at;
    const row = rowUnder(event);
    if (row >= 0 && row !== near) point(row);
  }, { signal });
  list.addEventListener("pointerleave", () => void (isOpen && point(0)), { signal });
  list.addEventListener("click", (event) => {
    const row = rowUnder(event);
    if (isOpen && (row >= 0 || shown.length === 0)) choose(shown[row]);
  }, { signal });
  // the code at the end of the colour is the one that is taken
  slice.addEventListener("mousedown", (event) => void (event.target !== typed && event.preventDefault()), { signal });
  slice.addEventListener("click", (event) => void (isOpen && event.target !== typed && choose(shown[near])), { signal });
  // what is free in the block belongs to the number
  surface.addEventListener("click", (event) => void (!isOpen && event.target !== opener && input.focus()), { signal });
  for (const what of [view, view.visualViewport!]) what.addEventListener("resize", () => {
    if (!isOpen) return;
    width = surface.offsetWidth;
    px("wide", width - start - codeRoom);
    fit();
    move.set({ tall: reach() });
  }, { signal });

  const caret = attachCaret({ root, motion, signal }, input, { box: paper });
  prepareAnnounce({ root, signal });
  function reset(): void {
    close();
    chosen = first;
    setWrong();
    setCountry(first, false);
    take(input.defaultValue, input.defaultValue.length, true, false);
  }
  onReset(root, signal, () => [input], reset);
  onReturn(root, signal, () => take(input.value, input.value.length, true, false));
  take(input.value, input.value.length, true, false);
  told = whole.value;

  signal.addEventListener("abort", () => {
    isOpen = false;
    root.removeAttribute("data-xpui-open");
    land();
    whole.remove();
    strip.replaceChildren();
    rest.replaceChildren();
    setWrong();
  });

  return {
    /** The whole number: "+14155550132". With nothing in the field it is empty. */
    value: (): string => whole.value,
    /** The country that stands there, in two letters. */
    country: (): string => now.iso,
    /** As if it was pasted: "+44 …" brings its country along. */
    set(text: string): void {
      if (signal.aborted) return;
      setWrong();
      take(text, text.length, true, true);
      caret.measure();
    },
    /** A country by its two letters. The number stays. */
    choose(iso: string): void {
      const one = all.find((each) => each.iso === iso.toUpperCase());
      if (!one || signal.aborted) return;
      chosen = now = one;
      write();
      name(one);
      setCountry(one, false);
    },
    /** Opens the list, with that typed in it. The focus stays where it is. */
    search(text = ""): void {
      open(false);
      typed.value = text;
      hear();
    },
    /** Takes the country that stands in the colour, as Enter does. */
    take: (): void => void (isOpen && choose(shown[near])),
    close,
    /** What it began with. */
    reset,
  };
});
