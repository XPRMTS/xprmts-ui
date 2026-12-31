import { attachCaret } from "../../behaviours/caret.ts";
import { onReset } from "../../behaviours/form-reset.ts";
import { createMount } from "../../core/runtime/index.ts";

export const defaults = {};

/** How many signs two codes begin with in common: the places before that are not new. */
function prefixOf(a: string, b: string): number {
  let at = 0;
  while (at < a.length && at < b.length && a[at] === b[at]) at++;
  return at;
}

/** Said on the piece when every place is filled, by typing, by pasting or by a phone's own fill. `detail.code` is the code. */
export const COMPLETE_EVENT = "xpui-one-time-code-complete";

type State = "checking" | "right";

/**
 * One text field that stands in several places. Typing, pasting "123 456", a phone's fill, Backspace in the middle and the caret
 * all work as they do in any field, because it is one. A pasted or filled code lands one place after the other. When the page
 * says the code is right, the places close up into one word; when it says it is wrong, the signs stay and can be mended.
 */
export const mount = createMount(defaults, ({ root, motion, signal }) => {
  const page = root.ownerDocument;
  const find = <Found extends Element>(selector: string): Found => root.querySelector<Found>(selector)!;
  const box = find<HTMLElement>(".xpui-one-time-code__box");
  const input = find<HTMLInputElement>(".xpui-one-time-code__input");
  const said = find<HTMLElement>(".xpui-one-time-code__said");
  const says = find<HTMLElement>(".xpui-form-field__says");
  const places = Number(input.getAttribute("data-xpui-places")) || 6;
  const isDigits = input.getAttribute("data-xpui-takes") !== "letters";
  const help = input.getAttribute("aria-describedby");
  const readOnly = input.readOnly;
  const sign = isDigits ? /[^0-9]/g : /[^0-9a-z]/gi;
  const caret = attachCaret({ root, motion, signal }, input, { box });

  let state: State | undefined;
  let written = input.value; // what the field said last: what a change has grown from
  let run = 0;
  /** The signs are drawn by us, one in each place: the field's own are not seen, so that its caret can stand in the middle of a place. */
  const digits = page.createElement("span");
  digits.className = "xpui-one-time-code__digits";
  digits.setAttribute("aria-hidden", "true");
  const signs = Array.from({ length: places }, (_, at) => {
    const one = page.createElement("span");
    one.className = "xpui-one-time-code__digit";
    one.style.setProperty("--xpui-one-time-code-at", String(at));
    digits.append(one);
    return one;
  });
  input.after(digits);

  const cursor = find<HTMLElement>(".xpui-one-time-code__cursor");
  /**
   * Our own cursor stands in the middle of the place the field's caret points at (the browser's is left of the next sign, and
   * hidden). It is there while the field is used and nothing is marked, and gone the moment the page is looking at the code.
   */
  function pointer(): void {
    const { selectionStart: from, selectionEnd: to } = input;
    const text = [...input.value];
    const used = page.activeElement === input && !input.readOnly && !root.hasAttribute("data-xpui-lands");
    const point = from !== null && from === to ? Math.min(from, places - 1) : -1;
    // on a place that has its sign, the next key takes the sign's place: it stands out a little, as a marked range does
    const onSign = used && point >= 0 && text[point] !== undefined;
    signs.forEach((one, i) => {
      if (one.textContent !== (text[i] ?? "")) one.textContent = text[i] ?? "";
      one.toggleAttribute("data-xpui-marked", (from !== null && to !== null && from !== to && i >= from && i < to) || (onSign && i === point));
    });
    // only an empty place has the line, in its middle
    const shown = used && point >= 0 && !onSign;
    if (shown) box.style.setProperty("--xpui-one-time-code-at", String(point));
    const was = box.hasAttribute("data-xpui-cursor");
    box.toggleAttribute("data-xpui-cursor", shown);
    if (shown && (!was || from !== pointed)) {
      cursor.removeAttribute("data-xpui-moved"); // it shows at once, and blinks from there
      void cursor.offsetWidth;
      cursor.setAttribute("data-xpui-moved", "");
    }
    pointed = from;
  }
  let pointed: number | null = null;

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
  function setState(next: State | undefined): void {
    state = next;
    if (next) box.setAttribute("data-xpui-state", next);
    else box.removeAttribute("data-xpui-state");
    input.readOnly = next !== undefined;
    if (next) input.setAttribute("aria-busy", String(next === "checking"));
    else input.removeAttribute("aria-busy");
    pointer();
    caret.measure();
  }

  /** Nothing is landing any more. */
  function rest(): void {
    run++;
    root.removeAttribute("data-xpui-lands");
    pointer();
  }
  /** The signs from place `from` on come in one after the other, from below. */
  function land(from: number): void {
    rest();
    if (motion.reduced || !input.offsetWidth) return;
    signs.forEach((one, i) => {
      if (i < from || !one.textContent) return;
      one.setAttribute("data-xpui-comes", "");
      one.style.setProperty("--xpui-one-time-code-order", String(i - from));
    });
    root.setAttribute("data-xpui-lands", "");
    pointer();
    void box.offsetWidth;
    for (const one of signs) one.removeAttribute("data-xpui-comes");
    const mine = ++run;
    void Promise.allSettled(box.getAnimations({ subtree: true }).map(({ finished }) => finished)).then(() => void (mine === run && rest()));
  }

  /** Only the signs it takes, no more than it has places, and the caret stays at the sign it was at. */
  function tidy(): void {
    const { value, selectionStart } = input;
    const taken = value.replace(sign, "").slice(0, places);
    const clean = isDigits ? taken : taken.toUpperCase();
    if (clean === value) return;
    const before = value.slice(0, selectionStart ?? value.length).replace(sign, "").length;
    input.value = clean;
    const at = Math.min(before, clean.length);
    input.setSelectionRange(at, at);
  }

  /**
   * A full code has no place left behind it, and a marker there would bend round the corner. So the caret waits over the
   * last place, as in every other place, and Backspace there takes that place's sign (what it would do at the end).
   */
  let parked = false;
  function park(): void {
    if (signal.aborted) return;
    parked = false;
    if (input.value.length !== places || input.selectionStart !== places || input.selectionEnd !== places) return;
    input.setSelectionRange(places - 1, places - 1);
    parked = true;
    caret.measure();
  }
  input.addEventListener("keydown", (event) => {
    if (!parked || input.readOnly) return;
    if (event.key === "Backspace" && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      input.value = input.value.slice(0, -1);
      parked = false;
      input.dispatchEvent(new Event("input", { bubbles: true }));
    } else if (event.key === "ArrowRight" || event.key === "End") {
      event.preventDefault(); // there is no place behind the last
    } else if (/^(Arrow|Home|PageUp|PageDown)/.test(event.key)) {
      parked = false;
    }
  }, { signal });
  input.addEventListener("pointerdown", () => void (parked = false), { signal });
  input.addEventListener("pointerup", () => void setTimeout(park, 0), { signal });

  /** A place that has its sign: what is typed on it takes the sign's place, so a code is mended place by place. */
  let mends = false;
  input.addEventListener("beforeinput", (event) => {
    mends = false;
    const { selectionStart: from, selectionEnd: to, value } = input;
    if (input.readOnly || event.inputType !== "insertText" || !event.data || from === null || from !== to || from >= value.length) return;
    if (event.data.replace(sign, "") !== event.data || [...event.data].length !== 1) return void event.preventDefault();
    input.setSelectionRange(from, from + 1);
    mends = true;
  }, { signal });

  /** The page is asked about the code: it is whole, and nothing else is to be done to it. */
  function ask(): void {
    park();
    setState("checking");
    root.dispatchEvent(new CustomEvent(COMPLETE_EVENT, { bubbles: true, detail: { code: input.value } }));
  }
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !state && input.value.length === places) {
      event.preventDefault(); // the form is sent by the page, once the code is right
      ask();
    }
  }, { signal });

  input.addEventListener("input", (event) => {
    parked = false;
    if (state) return;
    setWrong();
    tidy();
    const grew = input.value.length - written.length;
    const lands = grew > 1 || /^insertFrom(Paste|Drop)|^insertReplacement/.test((event as InputEvent).inputType ?? "");
    if (lands) land(prefixOf(written, input.value));
    else rest();
    written = input.value;
    pointer();
    caret.measure();
    // a code mended in the middle waits until the last place has its sign, or Enter
    if (input.value.length === places && !(mends && (input.selectionStart ?? places) < places)) ask();
    mends = false;
  }, { signal });
  for (const type of ["focus", "blur", "keyup", "pointerup"]) input.addEventListener(type, pointer, { signal });
  page.addEventListener("selectionchange", pointer, { signal });

  // the browser's own check, in our words
  const check = (): boolean => {
    const empty = input.value === "";
    const ok = input.value.length === places;
    if (!ok) setWrong(input.getAttribute(empty ? "data-xpui-missing" : "data-xpui-wrong") ?? (empty ? "Enter the code." : "The code is not complete."));
    return ok;
  };
  input.addEventListener("invalid", (event) => {
    event.preventDefault(); // ours instead of the browser's bubble
    check();
    input.focus();
  }, { signal });
  input.addEventListener("change", () => void (!state && input.value !== "" && check()), { signal });

  function reset(): void {
    rest();
    setState(undefined);
    input.value = "";
    written = "";
    setWrong();
    said.textContent = "";
    pointer();
    caret.measure();
  }
  onReset(root, signal, () => [input], reset);
  pointer();
  signal.addEventListener("abort", () => {
    run++;
    root.removeAttribute("data-xpui-lands");
    digits.remove();
    box.removeAttribute("data-xpui-state");
    box.removeAttribute("data-xpui-cursor");
    box.style.removeProperty("--xpui-one-time-code-at");
    cursor.removeAttribute("data-xpui-moved");
    input.readOnly = readOnly;
    input.removeAttribute("aria-busy");
    setWrong();
    says.textContent = "";
    said.textContent = "";
  });

  return {
    /** The page says the code is right: the places close up into one word. `quietly`: nothing is said to a screen reader. */
    accept(quietly = false): void {
      setWrong();
      setState("right");
      if (!quietly) said.textContent = (box.querySelector(".xpui-one-time-code__word")?.textContent ?? "Code accepted").trim();
    },
    /** The page says the code is wrong: the signs stay, a sentence says so, and the next change takes it back. */
    reject(sentence = "That code is not right."): void {
      setState(undefined);
      setWrong(sentence);
      input.focus();
      input.setSelectionRange(0, 0); // back in the first place, where the signs that are wrong are mended
      parked = false;
      pointer();
      caret.measure();
    },
    /** A code that lands place by place, as if it was pasted. It tells nobody that it is complete: the field waits all the same. */
    fill(code: string): void {
      setState(undefined);
      setWrong();
      const before = input.value;
      input.value = code.replace(sign, "").slice(0, places);
      land(prefixOf(before, input.value));
      written = input.value;
      setState(input.value.length === places ? "checking" : undefined);
    },
    /** The code, as far as it is typed. */
    code: (): string => input.value,
    /** Empty, and ready for the next code. */
    reset,
    /** The caret's place has changed in a way the browser doesn't tell. */
    measure: (): void => caret.measure(),
  };
});
