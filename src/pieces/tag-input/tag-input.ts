import { attachCaret } from "../../behaviours/caret.ts";
import { onReset } from "../../behaviours/form-reset.ts";
import { createSprings } from "../../behaviours/springs.ts";
import { createMount, everyFrame } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";
import { fitLine, type Shown } from "./fit.ts";

export const defaults = {};

/** Said on the piece whenever the tags have changed, by the page or by someone. `detail.tags` are the words, in their order. */
export const TAGS_EVENT = "xpui-tag-input-change";

/** The most letters one tag has. A longer word is refused with a sentence, never cut: a tag that is half a word says something else. */
const LETTERS = 40;
/** A list with more new tags than this is not watched tag by tag: no ring runs round any of them. */
const RINGS = 12;
/** How long a tag that was typed twice shows that it is there already. */
const TWICE_MS = 900;
/** The edge that runs round a new tag begins and ends a little beyond the places it is seen in, so that the mask has no hard end. */
const FEATHER = 14;
const SWEEP = 180 + FEATHER * 2;
/** On one line this much is always free to begin a word, in pixels. */
const TYPES = 56;
/** A new line opens this long before the word that is typed needs it, in pixels: so the word never goes where there is no room yet. */
const SOON = 24;

interface Tag {
  readonly word: string;
  readonly li: HTMLElement;
  readonly button: HTMLElement;
  readonly value: HTMLInputElement;
}

const clean = (text: string): string => text.replace(/\s+/g, " ").trim();
const tooLong = (word: string): boolean => [...word].length > LETTERS;
const same = (a: string, b: string): boolean => a.toLocaleLowerCase() === b.toLocaleLowerCase();

/**
 * A text field that turns what is typed into tags. A comma, Enter or leaving the field makes one, and a pasted list makes many.
 * The typed word becomes its tag where it stands: the text field starts with the inset a tag has, so nothing moves. Backspace in
 * an empty field turns the last tag back into text. In a form every tag is sent under one name.
 */
export const mount = createMount(defaults, ({ root, motion, signal }) => {
  const page = root.ownerDocument;
  const find = <Found extends Element>(selector: string): Found => root.querySelector<Found>(selector)!;
  const box = find<HTMLElement>(".xpui-tag-input__box");
  const row = find<HTMLElement>(".xpui-tag-input__row");
  const [before, after] = Array.from(root.querySelectorAll<HTMLElement>(".xpui-tag-input__count")) as [HTMLElement, HTMLElement];
  const list = find<HTMLElement>(".xpui-tag-input__tags");
  const input = find<HTMLInputElement>(".xpui-tag-input__input");
  const values = find<HTMLElement>(".xpui-tag-input__values");
  const said = find<HTMLElement>(".xpui-tag-input__said");
  const stamp = find<HTMLTemplateElement>(".xpui-tag-input__make");
  const says = find<HTMLElement>(".xpui-form-field__says");
  const name = values.getAttribute("data-xpui-name") ?? "tags";
  const help = input.getAttribute("aria-describedby");
  const isRtl = (): boolean => box.closest('[dir="rtl"]') !== null;

  const timers = new Set<ReturnType<typeof setTimeout>>();
  let tags: Tag[] = [];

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
  const say = (words: string): void => void (said.textContent = words);
  const changed = (): void => void root.dispatchEvent(new CustomEvent(TAGS_EVENT, { bubbles: true, detail: { tags: tags.map(({ word }) => word) } }));

  /** The edge that was at the caret runs round the word that has just become a tag, and is the tag's own edge in the end. */
  function sweep(li: HTMLElement, width: number): void {
    if (motion.reduced || !width) return;
    const ring = page.createElement("span");
    ring.className = "xpui-tag-input__ring";
    ring.setAttribute("aria-hidden", "true");
    li.append(ring);
    signal.addEventListener("abort", () => ring.remove());
    const run = createSprings({ root, motion, signal }, { run: 0 }, ({ run: share }) => {
      ring.style.setProperty("--xpui-tag-input-front", `${(share * SWEEP - FEATHER).toFixed(2)}deg`);
      ring.style.setProperty("opacity", String(Math.min(1, Math.max(0, (1 - share) / 0.45))));
      if (share >= 1) ring.remove();
    });
    run.set({ run: 0 });
    // until less than half a pixel of the way is left
    run.to({ run: 1 }, springs.turn, { run: 2 * (width + li.offsetHeight) });
  }

  /** The rings of the new tags: every size is read before the first ring is put there, so that the page is laid out once and not for each tag. */
  function sweepAll(lis: readonly HTMLElement[]): void {
    if (motion.reduced || lis.length > RINGS) return;
    const widths = lis.map((li) => li.offsetWidth);
    lis.forEach((li, at) => sweep(li, widths[at]!));
  }

  function make(word: string): Tag {
    const li = stamp.content.firstElementChild!.cloneNode(true) as HTMLElement;
    li.querySelector(".xpui-tag-input__word")!.textContent = word;
    const button = li.querySelector<HTMLElement>(".xpui-tag-input__remove")!;
    button.setAttribute("aria-label", `Remove ${word}`);
    list.append(li);
    const value = page.createElement("input");
    value.className = "xpui-tag-input__value";
    value.type = "hidden";
    value.name = name;
    value.value = word;
    values.append(value);
    return { word, li, button, value };
  }

  /** The tag closes up and the ones after it glide together. Taken out of the form and the list at once. */
  function leave(li: HTMLElement, isAtOnce: boolean): void {
    li.setAttribute("inert", "");
    // on one line it goes at once: a tag that closes up there would show half a word on its way
    if (isAtOnce || isLine || motion.reduced || !li.offsetWidth) return void (li.remove(), caret.measure());
    li.setAttribute("data-xpui-leaving", "");
    follow();
    void Promise.allSettled(li.getAnimations({ subtree: true }).map(({ finished }) => finished)).then(() => (li.remove(), open()));
  }

  /** Takes a tag away, and says which one is next to where it was. */
  function drop(tag: Tag, isAtOnce = false): { readonly had: boolean; readonly next: Tag | undefined } {
    const had = tag.li.contains(page.activeElement);
    const at = tags.indexOf(tag);
    tags.splice(at, 1);
    tag.value.remove();
    leave(tag.li, isAtOnce);
    return { had, next: tags[at] ?? tags[at - 1] };
  }

  /** The words to add, the new ones, the ones there are already and the ones with too many letters. A word that stands twice in the list is there once. */
  function addAll(words: readonly string[]): { readonly added: Tag[]; readonly twice: Tag[]; readonly long: string[] } {
    const [added, twice, long]: [Tag[], Tag[], string[]] = [[], [], []];
    for (const raw of words) {
      const word = clean(raw);
      if (word === "") continue;
      if (tooLong(word)) {
        long.push(word);
        continue;
      }
      const known = tags.find((tag) => same(tag.word, word));
      if (known) twice.push(known);
      else {
        const tag = make(word);
        tags.push(tag);
        added.push(tag);
      }
    }
    return { added, twice, long };
  }

  function pulse(tag: Tag): void {
    tag.li.setAttribute("data-xpui-twice", "");
    const timer = setTimeout(() => {
      timers.delete(timer);
      tag.li.removeAttribute("data-xpui-twice");
    }, TWICE_MS);
    timers.add(timer);
  }
  signal.addEventListener("abort", () => timers.forEach(clearTimeout));

  /** The last word that was taken was too long: it is still in the field, and nothing else will carry it. */
  let refused = false;
  /**
   * What was typed becomes tags. A word that is there already, or has too many letters, stays in the field, so it can be mended,
   * and the field says so. In a pasted list the others come, and the sentence says how many did not.
   */
  function take(words: readonly string[], isAll: boolean, quietly = false, fits = true): boolean {
    const { added, twice, long } = addAll(words);
    refused = long.length > 0 && added.length === 0 && !isAll;
    if (twice.length > 0) pulse(twice[0]!);
    const length = long.length === 1 ? `That word is over ${LETTERS} letters.` : `${long.length} words are over ${LETTERS} letters.`;
    const there = twice.length === 1 ? `"${twice[0]!.word}" is already there.` : `${twice.length} were there already.`;
    if ((twice.length > 0 || long.length > 0) && added.length === 0 && !isAll) {
      setWrong(long.length > 0 ? length : `"${twice[0]!.word}" is already there.`);
      return false;
    }
    setWrong(long.length > 0 ? length : twice.length > 0 ? there : undefined);
    if (added.length > 0) {
      first = undefined;
      if (!quietly) say(added.length === 1 ? `${added[0]!.word} added` : `${added.length} added`);
      changed();
      // on one line the new tags have to be fitted too: what has no room is counted, and the text field stays in the box. A caller
      // that fits after this does not want it twice
      if (fits) arrange();
      sweepAll(added.map(({ li }) => li));
    }
    return true;
  }

  /** Everything typed so far is a tag, or two or three. */
  function commit(): void {
    if (clean(input.value) === "") return;
    if (take(input.value.split(/[,\n]/), false, false, false)) input.value = "";
    arrange();
  }

  /** `byKey`: the focus goes to the tag next to the one that went, and not back to the text. */
  function remove(tag: Tag, byKey: boolean, quietly = false): void {
    const { had, next } = drop(tag);
    if (!quietly) say(`${tag.word} removed`);
    changed();
    arrange();
    if (had) byKey && next ? focusOn(next) : input.focus();
    follow();
  }

  const caret = attachCaret({ root, motion, signal }, input, { box });

  /**
   * The text field stands after the tags, and moves when they come and go, while the caret's own place in the text does not
   * change: no event tells the marker. It is measured in every frame for as long as something in the box moves, by one loop
   * for all the tags, and it stops by itself two frames after the last movement. At rest nothing runs.
   */
  let following = false;
  function follow(): void {
    caret.measure();
    // on one line everything comes and goes at once: measured once, after this change, that is all there is to follow
    if (following || motion.reduced || isLine) return;
    following = true;
    let still = 0;
    everyFrame(() => {
      open();
      caret.measure();
      still = box.getAnimations({ subtree: true }).some(({ playState }) => playState === "running") ? 0 : still + 1;
      return (following = still < 2);
    }, signal);
  }

  /**
   * The box opens or closes a line in one movement, from where it is now. A new line opens `SOON` before the word that is typed
   * needs it, so what is measured can be taller than what is in the box: then the row keeps that height at rest too, and is
   * never a frame at the other one.
   */
  let tall = 0;
  let pinned = false;
  const lines = createSprings({ root, motion, signal }, { tall: 0 }, (now) => {
    // at rest it is as tall as what is in it, whatever the page does to that
    if (now.tall === tall && !pinned) row.style.removeProperty("height");
    else row.style.setProperty("height", `${now.tall}px`);
  });
  function open(isAtOnce = false): void {
    if (isLine || signal.aborted) return;
    const height = (): number => parseFloat(page.defaultView!.getComputedStyle(row).height) || 0;
    const held = row.style.getPropertyValue("height");
    row.style.removeProperty("height");
    const natural = height();
    if (input.value !== "") input.style.setProperty("margin-inline-end", `${SOON}px`);
    const needs = height();
    input.style.removeProperty("margin-inline-end");
    pinned = needs !== natural;
    if (needs === tall) return void ((held || pinned) && row.style.setProperty("height", held || `${needs}px`));
    // from rest the row keeps the height it had until the spring has written its first one: not a frame at the new height first
    if (!isAtOnce || held) row.style.setProperty("height", held || `${tall}px`);
    tall = needs;
    if (isAtOnce) lines.set({ tall });
    else lines.to({ tall }, springs.sheet, { tall: 1 });
  }

  /** One line: how wide a word is as a tag, read once from a tag nobody sees. */
  const isLine = root.hasAttribute("data-xpui-line");
  const sizes = new Map<string, number>();
  /** Every letter typed is a word of its own: the cache does not grow for ever. It has room for them and for all the tags. */
  const keeps = (): number => 400 + tags.length;
  const size = stamp.content.firstElementChild!.cloneNode(true) as HTMLElement;
  function wide(word: string): number {
    const known = sizes.get(word);
    if (known !== undefined) {
      // what was asked for last is the last to go: the tags' own words are asked for in every fit, the letters typed once
      sizes.delete(word);
      sizes.set(word, known);
      return known;
    }
    size.querySelector(".xpui-tag-input__word")!.textContent = word;
    return remember(word, size.getBoundingClientRect().width);
  }
  function remember(word: string, width: number): number {
    sizes.set(word, width);
    // the oldest goes, one at a time
    for (const old of sizes.keys()) if (sizes.size > keeps()) sizes.delete(old); else break;
    return width;
  }
  /**
   * Many words that are not known yet are measured together: one copy of the tag for each, all read after one layout. Read one by
   * one, each word would lay the whole line out again, and a hundred tags put there at once would take seconds.
   */
  function prime(words: readonly string[]): void {
    const unknown = [...new Set(words)].filter((word) => !sizes.has(word));
    if (unknown.length < 2) return;
    const copies = unknown.map((word) => {
      const copy = size.cloneNode(true) as HTMLElement;
      copy.querySelector(".xpui-tag-input__word")!.textContent = word;
      return copy;
    });
    box.append(...copies);
    const widths = copies.map((copy) => copy.getBoundingClientRect().width);
    copies.forEach((copy) => copy.remove());
    unknown.forEach((word, at) => remember(word, widths[at]!));
  }
  /** The tag the line starts with while somebody looks through them. With none the newest are there. */
  let first: number | undefined;
  let shown: Shown = { from: 0, to: tags.length };
  function fit(): void {
    const style = page.defaultView!.getComputedStyle(row), between = parseFloat(style.paddingInlineStart) || 0;
    const room = row.clientWidth - between * 2, count = (parseFloat(style.getPropertyValue("--xpui-hit")) || 44) - 10 + between;
    prime(clean(input.value) ? [input.value, ...tags.map(({ word }) => word)] : tags.map(({ word }) => word));
    // what is typed has the width of the tag it will be, so nothing moves when it becomes one
    const typed = clean(input.value) ? wide(input.value) + between : 0;
    const widths = tags.map(({ word }) => wide(word) + between), newest = fitLine(widths, room - TYPES - typed, count);
    if (first !== undefined && newest.from <= first) first = undefined; // they are all there at the end too
    shown = first === undefined ? newest : fitLine(widths, room - TYPES, count, first);
    const space = `${Math.max(0, room - TYPES - count * 2)}px`;
    if (row.style.getPropertyValue("--xpui-tag-input-room") !== space) row.style.setProperty("--xpui-tag-input-room", space);
    tags.forEach(({ li }, i) => {
      const isCounted = i < shown.from || i >= shown.to;
      li.toggleAttribute("data-xpui-counted", isCounted);
      li.toggleAttribute("inert", isCounted);
    });
    for (const [button, some] of [[before, tags.slice(0, shown.from)], [after, tags.slice(shown.to)]] as const) {
      button.toggleAttribute("data-xpui-empty", some.length === 0);
      if (some.length === 0) continue; // it closes with the number it had
      // written only when it has changed: a letter typed changes nothing here, and a write would lay the line out again
      const [text, name] = [`+${some.length}`, `${some.length} more: ${some.map(({ word }) => word).join(", ")}`];
      if (button.textContent !== text) button.textContent = text;
      // "+100" and more do not fit at the size of "+10": the css draws them smaller, so that they stay inside their own edge
      const glyphs = text.length > 3 ? String(text.length) : "";
      if ((button.getAttribute("data-xpui-glyphs") ?? "") !== glyphs) glyphs ? button.setAttribute("data-xpui-glyphs", glyphs) : button.removeAttribute("data-xpui-glyphs");
      if (button.getAttribute("aria-label") !== name) button.setAttribute("aria-label", name);
    }
  }
  /** Everything stands where it belongs now that the tags or the words have changed. */
  function arrange(isTyped = false): void {
    if (isLine) fit();
    else open();
    // a letter typed is told to the marker by the field's own input event, which comes after this: on one line nothing else has to
    if (!(isLine && isTyped)) follow();
  }
  /** The line goes to a tag that is counted, and then the focus does. */
  function focusOn(tag: Tag): void {
    const at = tags.indexOf(tag);
    if (isLine && (at < shown.from || at >= shown.to)) {
      first = at < shown.from ? at : shown.from + 1;
      fit();
      while (at >= shown.to && first !== undefined) {
        first++;
        fit();
      }
      follow();
    }
    tag.button.focus({ preventScroll: true });
  }
  if (isLine) {
    size.classList.toggle("xpui-tag-input__size", true);
    size.setAttribute("aria-hidden", "true");
    box.append(size);
    box.setAttribute("data-xpui-fits", "");
    const look = (at: number) => ({ detail }: MouseEvent): void => {
      first = at < 0 ? 0 : shown.to;
      const next = tags[first]!;
      arrange();
      // by key the focus goes along, with the mouse it stays with the word that is typed
      if (detail === 0) next.button.focus({ preventScroll: true });
      else input.focus({ preventScroll: true });
    };
    before.addEventListener("click", look(-1), { signal });
    after.addEventListener("click", look(1), { signal });
    signal.addEventListener("abort", () => {
      size.remove();
      box.removeAttribute("data-xpui-fits");
      row.style.removeProperty("--xpui-tag-input-room");
      for (const { li } of tags) ["inert", "data-xpui-counted"].forEach((name) => li.removeAttribute(name));
      for (const button of [before, after]) {
        button.setAttribute("data-xpui-empty", "");
        button.removeAttribute("aria-label");
        button.removeAttribute("data-xpui-glyphs");
        button.textContent = "";
      }
    });
  }
  signal.addEventListener("abort", () => row.style.removeProperty("height"));

  // the typed word, a comma and Enter
  input.addEventListener("keydown", (event) => {
    if (event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
    const { key } = event;
    const atStart = input.selectionStart === 0 && input.selectionEnd === 0;
    if (key === "," || (key === "Enter" && clean(input.value) !== "")) {
      event.preventDefault(); // a comma is the cut, never a letter. Enter with nothing typed is the form's own
      commit();
    } else if (key === "Backspace" && input.value === "" && tags.length > 0) {
      event.preventDefault();
      // the word comes back as text where it stood: the field has the same inset a tag has, so it does not move
      const last = tags.at(-1)!;
      drop(last, true);
      input.value = last.word;
      input.setSelectionRange(last.word.length, last.word.length);
      say(`${last.word}, editing`);
      changed();
      first = undefined;
      arrange();
    } else if (key === (isRtl() ? "ArrowRight" : "ArrowLeft") && atStart && tags.length > 0) {
      event.preventDefault();
      focusOn(tags.at(-1)!);
    }
  }, { signal });

  // a comma that came with a phone's keyboard, and a pasted list: the commas are the cuts, and a pasted list makes tags of all of it
  input.addEventListener("input", (event) => {
    if (input.hasAttribute("aria-invalid")) setWrong();
    first = undefined; // who types is back at the end
    if (!/[,\n]/.test(input.value)) return arrange(true);
    const pasted = /^insertFrom(Paste|Drop)/.test((event as InputEvent).inputType ?? "");
    const words = input.value.split(/[,\n]/);
    const rest = pasted ? "" : words.pop()!;
    // a word that is refused stays in the field, without its comma, as it does when the comma is a key
    input.value = take(words, pasted, false, false) ? rest : [...words, rest].filter((one) => one !== "").join(" ");
    arrange();
  }, { signal });

  // leaving the field, not going from the text to one of its own buttons
  root.addEventListener("focusout", (event) => {
    const to = (event as FocusEvent).relatedTarget as Node | null;
    if (!to || !root.contains(to)) commit();
  }, { signal });

  // anywhere in the box is the text field
  box.addEventListener("click", ({ target }) => void ((target === box || target === row) && input.focus()), { signal });

  list.addEventListener("click", (event) => {
    const tag = tags.find(({ button }) => button.contains(event.target as Node));
    if (tag) remove(tag, (event as MouseEvent).detail === 0); // a keyboard's press has no click count
  }, { signal });

  // the buttons of the tags, one by one
  list.addEventListener("keydown", (event) => {
    const tag = tags.find(({ button }) => button === event.target);
    if (!tag) return;
    const { key } = event;
    const [back, forward] = isRtl() ? ["ArrowRight", "ArrowLeft"] : ["ArrowLeft", "ArrowRight"];
    const at = tags.indexOf(tag);
    if (key === back) focusOn(tags[at - 1] ?? tag);
    else if (key === forward) tags[at + 1] ? focusOn(tags[at + 1]!) : input.focus();
    else if (key === "Backspace" || key === "Delete") remove(tag, true);
    else return;
    event.preventDefault();
  }, { signal });

  // what the browser sends, with the last word typed, and a form that puts everything back
  input.form?.addEventListener("submit", (event) => {
    commit();
    // a word that is too long is not a tag and is nowhere else: the form waits, and the sentence is seen
    if (refused && clean(input.value) !== "") {
      event.preventDefault();
      input.focus();
    }
  }, { signal, capture: true });
  tags = Array.from(list.querySelectorAll<HTMLElement>(".xpui-tag-input__tag"), (li, i) => ({
    word: li.querySelector(".xpui-tag-input__word")!.textContent!,
    li,
    button: li.querySelector<HTMLElement>(".xpui-tag-input__remove")!,
    value: values.querySelectorAll<HTMLInputElement>(".xpui-tag-input__value")[i]!,
  }));
  const start = tags.map(({ word }) => word);
  function restore(words: readonly string[]): void {
    for (const tag of tags) {
      tag.li.remove();
      tag.value.remove();
    }
    tags = words.map(make);
    setWrong();
    changed();
    first = undefined;
    arrange();
  }
  onReset(root, signal, () => [input], () => {
    input.value = "";
    restore(start);
  });

  // what stands there when it begins, and when the page gives it another width
  const begin = (): void => {
    sizes.clear();
    if (isLine) fit();
    else open(true);
    caret.measure();
  };
  begin();
  const view = page.defaultView!;
  if (view.ResizeObserver) {
    let width = row.clientWidth;
    const watch = new view.ResizeObserver(() => {
      if (row.clientWidth === width) return; // only its own height has changed
      width = row.clientWidth;
      begin();
    });
    watch.observe(row);
    signal.addEventListener("abort", () => watch.disconnect());
  }
  page.fonts?.addEventListener?.("loadingdone", begin, { signal });

  return {
    /** The words, in their order. */
    tags: (): string[] => tags.map(({ word }) => word),
    /** Adds words as if they were typed. The ones that are there already are named in a sentence. `quietly`: nothing is said to a screen reader. */
    add(words: readonly string[], quietly = false): void {
      take(words, true, quietly);
    },
    /** Takes a tag away, by its word. */
    remove(word: string, quietly = false): void {
      const tag = tags.find((one) => same(one.word, word));
      if (tag) remove(tag, false, quietly);
    },
    /** No tags and nothing typed. */
    clear(): void {
      input.value = "";
      restore([]);
    },
    /** The tags it began with, and nothing typed. */
    reset(): void {
      input.value = "";
      restore(start);
    },
    /** What only the page knows, such as a word that is not allowed. The next letter takes it back. */
    setWrong,
    /** The caret's place has changed in a way the browser doesn't tell. */
    measure: (): void => caret.measure(),
  };
});
