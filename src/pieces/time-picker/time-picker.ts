import { attachCaret } from "../../behaviours/caret.ts";
import { onReturn } from "../../behaviours/form-reset.ts";
import { createMount } from "../../core/runtime/index.ts";
import { figureOf, isTwelveHour, limitsOf, timeOf, valueOf, wordsOf, type Clock } from "./clock.ts";
import { createDrawing } from "./drawing.ts";
import { createParts } from "./parts.ts";
import { onHands } from "./pointer.ts";
import { cellsOf } from "./row.ts";
import { createState, type Rules } from "./state.ts";

export interface TimePickerOptions {
  /** "12" or "24" hours. "auto" follows the language of the visitor's browser. */
  clock: string;
  /** Stands in the open place while there is no time. */
  hint: string;
  am: string;
  pm: string;
  clear: string;
  /** For a screen reader: what the slider says without a time, and the name of the field one types in. */
  none: string;
  typing: string;
  /** Said when a time outside was asked for, with the limit for {time}. */
  earliest: string;
  latest: string;
  /** Said when what was typed is no time, with an example for {time}. */
  nonsense: string;
  /** Said when a form is sent that needs a time. */
  needed: string;
}

export const defaults: TimePickerOptions = {
  clock: "auto",
  hint: "Pick a time",
  am: "am",
  pm: "pm",
  clear: "Clear",
  none: "No time yet",
  typing: "{label}, type it",
  earliest: "From {time}",
  latest: "Until {time}",
  nonsense: "Not a time. Try {time}",
  needed: "Pick a time",
};

/** How long a limit stays to be read. */
const SAID_MS = 2400;
/** 2:45 pm shows both what is typed and that am or pm can be. */
const EXAMPLE = 14 * 60 + 45;
/** While the piece is mounted these are not the browser's: a typed time need not be on the step, and the slider takes the focus. */
const OURS = { step: "any", tabindex: "-1", "aria-hidden": "true" } as const;

/**
 * The browser's own `<input type="time">` stays the field of the form: it has the name, the value, the limits, `required`
 * and `disabled`, and a reset is its own. This puts a better way to set it on top, and takes it off again.
 */
export const mount = createMount(defaults, ({ root, options, motion, signal }) => {
  const native = root.querySelector<HTMLInputElement>(".xpui-time-picker__field")!;
  const label = root.querySelector<HTMLElement>(".xpui-time-picker__label")!;
  const name = root.querySelector<HTMLElement>(".xpui-time-picker__name")!.textContent!.trim();
  const clock: Clock = { isTwelve: isTwelveHour(options.clock), am: options.am, pm: options.pm };
  let pageStep = native.getAttribute("step");
  let rules: Rules = readRules();

  const parts = createParts(root.ownerDocument, options);
  const { slider, figure, line, digits, am, pm, named, halves, asks, hint, row, day, tip, above, clear, said } = parts;
  const drawing = createDrawing({ root, motion, signal }, parts, clock.isTwelve);
  drawing.divide(cellsOf(rules.limits.step));
  // the sign for "needs attention" stands in the markup, beside the words it goes with
  const sign = root.querySelector<HTMLElement>(".xpui-time-picker__sign");
  if (sign) hint.append(sign);

  let isTelling = false;
  let isMissing = false;
  let silence: ReturnType<typeof setTimeout> | undefined;
  let isResetting: ReturnType<typeof setTimeout> | undefined;

  const state = createState(timeOf(native.value), () => rules, {
    show,
    tell(what) {
      if (signal.aborted) return; // an end from outside puts a half typed time back, and nobody asked for that
      isTelling = true;
      native.dispatchEvent(new Event(what, { bubbles: true, composed: what === "input" }));
      isTelling = false;
    },
    stopped: explain,
  });

  function readRules(): Rules {
    const seconds = Number(pageStep ?? NaN); // "any" is no number either
    const step = seconds > 0 ? Math.max(1, seconds / 60) : undefined;
    const limits = limitsOf({ min: timeOf(native.min), max: timeOf(native.max), step });
    return { clock, limits, isNeeded: native.required, isLocked: native.matches(":disabled") || native.readOnly };
  }

  function say(words: string): void {
    clearTimeout(silence);
    said.textContent = words;
    drawing.say();
    ask(options.hint);
  }
  /** Where the hint stands. The sign belongs to the hint, and to nothing else that is said there. */
  function ask(words: string): void {
    asks.textContent = words;
    put(root, "data-xpui-asks", isMissing || words !== options.hint ? "" : undefined); // that has to be read, also from far away
    if (sign) sign.hidden = !isMissing || words !== options.hint;
  }
  function explain(by: "from" | "until" | "nonsense"): void {
    const limit = by === "nonsense" ? undefined : rules.limits[by];
    sayOf(limit ?? state.time, options[({ from: "earliest", until: "latest", nonsense: "nonsense" } as const)[by]].replace("{time}", wordsOf(limit ?? EXAMPLE, clock)));
  }
  /** To the ear, and to the eye below the hour it is about. Without one it stands where the hint does. */
  function sayOf(about: number | undefined, words: string): void {
    say(words);
    if (about === undefined) ask(words);
    else drawing.say(words, Math.floor(about / 60));
    silence = setTimeout(say, SAID_MS, "");
  }

  function calm(): void {
    isMissing = false;
    say("");
  }

  /** The time comes from the page: what was said about the one before is over. */
  function adopt(time: number | undefined): void {
    if (signal.aborted) return;
    calm();
    state.set(time);
    drawing.release();
  }
  /** The page has written a time. One that is there already is an echo of what it heard, and ends nothing that is under way. */
  const hear = (time: number | undefined): void => void (time !== state.time && adopt(time));

  function put(element: HTMLElement, attribute: string, value: string | undefined): void {
    if (value === undefined) element.removeAttribute(attribute);
    else if (element.getAttribute(attribute) !== value) element.setAttribute(attribute, value);
  }

  function show(): void {
    const { time, half, isTyping } = state;
    const { limits, isNeeded, isLocked } = rules;
    const isOff = native.matches(":disabled");
    if (timeOf(native.value) !== time) native.value = valueOf(time);
    if (isMissing && (time !== undefined || !isNeeded)) calm();
    if (!isTyping) figure.value = time === undefined ? "" : figureOf(time, clock);
    figure.disabled = isLocked;
    put(root, "data-xpui-state", isOff ? "off" : isLocked ? "fixed" : undefined);
    put(root, "data-xpui-empty", time === undefined ? "" : undefined);
    put(root, "data-xpui-typing", isTyping ? "" : undefined);

    put(slider, "tabindex", isOff ? undefined : "0");
    put(slider, "aria-disabled", isOff ? "true" : undefined);
    put(slider, "aria-readonly", isLocked && !isOff ? "true" : undefined);
    put(slider, "aria-invalid", isMissing ? "true" : undefined);
    // a time from the page or the keys may stand outside: the slider's own ends go along
    put(slider, "aria-valuemin", String(Math.min(limits.from, time ?? limits.from)));
    put(slider, "aria-valuemax", String(Math.max(limits.last, time ?? limits.last)));
    put(slider, "aria-valuenow", time === undefined ? undefined : String(time));
    put(slider, "aria-valuetext", time === undefined ? options.none : wordsOf(time, clock));

    for (const [button, its] of [[am, "am"], [pm, "pm"]] as const) {
      put(button, "aria-pressed", String(half === its));
      button.disabled = isLocked;
    }
    clear.hidden = clear.inert = time === undefined || isNeeded || isLocked; // inert at once, while it is still fading
    ask(asks.textContent!);
    const [first, last] = [Math.floor(limits.from / 60), Math.floor(limits.last / 60)];
    drawing.show({ time, half, isTyping, text: figure.value, isOutside: (hour) => hour < first || hour > last });
  }

  /** The page has changed what may be picked, or has switched it off under someone's hand. */
  function renew(): void {
    const step = native.getAttribute("step");
    if (step !== OURS.step) {
      pageStep = step;
      native.setAttribute("step", OURS.step);
    }
    const before = rules.limits.step;
    rules = readRules();
    if (rules.limits.step !== before) drawing.divide(cellsOf(rules.limits.step));
    if (rules.isLocked) {
      state.stop();
      drawing.release();
    }
    show();
  }

  // ---- as a field of the form

  // a slider has no `invalid` of its own, so it says what the form misses. The browser then puts the focus on the field, and that goes on to the slider
  native.addEventListener("invalid", () => {
    const { valueMissing, rangeUnderflow, rangeOverflow, customError } = native.validity;
    const { time } = state;
    const { from, until } = rules.limits;
    isMissing = valueMissing;
    // a limit is named only where it is the reason, and where the piece knows it. The page's own word comes before all others
    if (customError || time === undefined) {
      if (customError || !valueMissing) sayOf(time, native.validationMessage);
      else say(options.needed);
    } else if (rangeUnderflow && time < from) explain("from");
    else if (rangeOverflow && time > until) explain("until");
    else sayOf(time, native.validationMessage);
    show();
  }, { signal });
  native.addEventListener("focus", () => slider.focus({ preventScroll: true }), { signal });
  // the browser may fill it in, or the page may and say so
  for (const told of ["input", "change"] as const) native.addEventListener(told, () => isTelling || hear(timeOf(native.value)), { signal });

  // after the Back button the browser fills it in again without a word. Nobody saw another time here, so it doesn't glide from there
  onReturn(root, signal, () => drawing.atOnce(() => hear(timeOf(native.value))));

  /** The event comes before the form has put its fields back, and a page can still refuse it. */
  const hearReset = ({ target }: Event): void => {
    if (target !== native.form) return;
    clearTimeout(isResetting);
    isResetting = setTimeout(() => adopt(timeOf(native.value)), 0);
  };
  // the piece may stand in a form that it was not in when it was mounted. Out of a shadow tree no reset is heard. On its way down nobody has stopped it yet
  for (const top of new Set([root.ownerDocument, root.getRootNode()])) top.addEventListener("reset", hearReset, { signal, capture: true });

  const watch = new MutationObserver(renew);
  watch.observe(native, { attributeFilter: ["min", "max", "step", "required", "disabled", "readonly"] });
  for (let set = root.closest("fieldset"); set; set = set.parentElement?.closest("fieldset") ?? null) watch.observe(set, { attributeFilter: ["disabled"] });

  // ---- by key

  slider.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || rules.isLocked) return;
    const { key, shiftKey } = event;
    const way = { ArrowRight: 1, ArrowUp: 1, PageUp: 1, ArrowLeft: -1, ArrowDown: -1, PageDown: -1 }[key] as 1 | -1 | undefined;
    if (way) {
      const present = new Date();
      state.step(way, shiftKey || key.startsWith("Page") ? "hour" : "step", present.getHours() * 60 + present.getMinutes());
    } else if (key === "Home") state.toEnd("from");
    else if (key === "End") state.toEnd("last");
    else if (key === "Delete" || key === "Backspace") state.clear();
    else if (key === "Enter") event.repeat || type(); // held down, it would open and close the field in turn
    else if (/^\d$/.test(key)) type(key);
    else if (clock.isTwelve && /^[ap]$/i.test(key)) state.choose(key.toLowerCase() === "a" ? "am" : "pm");
    else return;
    event.preventDefault();
  }, { signal });

  /** The first figure goes into the field by hand, because the key was pressed on the slider. */
  function type(first?: string): void {
    if (rules.isLocked) return;
    state.type();
    figure.focus({ preventScroll: true });
    if (first === undefined) return figure.select();
    figure.value = first;
    state.typed(first);
  }

  figure.addEventListener("focus", () => state.isTyping || type(), { signal });
  const active = (): Element | null => (root.getRootNode() as Document | ShadowRoot).activeElement; // still there where only the window is left
  figure.addEventListener("blur", () => active() === figure || state.take(), { signal });
  figure.addEventListener("input", (event) => {
    event.stopPropagation(); // the page hears of times, not of letters
    state.typed(figure.value);
  }, { signal });
  figure.addEventListener("change", (event) => event.stopPropagation(), { signal });
  figure.addEventListener("keydown", (event) => {
    if (event.isComposing || (event.key !== "Enter" && event.key !== "Escape")) return;
    event.preventDefault();
    event.stopPropagation(); // Escape is for this field, and not for the dialog around it
    if (event.repeat) return;
    if (event.key === "Enter") state.take();
    else state.giveUp();
    slider.focus({ preventScroll: true });
  }, { signal });

  // ---- by hand, then the label

  onHands({ root, signal, parts, state, drawing, rules: () => rules, hint: options.hint, type });
  // a key anywhere on the page: Tab comes in from outside, also after a press in here that took no focus
  root.ownerDocument.addEventListener("keydown", () => root.removeAttribute("data-xpui-by"), { signal, capture: true });
  root.addEventListener("focusout", ({ relatedTarget }) => root.contains((relatedTarget as Node | null) ?? active()) || root.removeAttribute("data-xpui-by"), { signal });
  label.addEventListener("click", (event) => {
    event.preventDefault(); // a phone would open the browser's own clock
    slider.focus({ preventScroll: true });
  }, { signal });

  // ---- on, and off again

  const before = [native, root].map((element) => [element, ["tabindex", "aria-hidden", "role", "aria-label", "data-xpui-state"].map((attribute) => [attribute, element.getAttribute(attribute)] as const)] as const);
  for (const [attribute, value] of Object.entries(OURS)) native.setAttribute(attribute, value);
  root.setAttribute("role", "group");
  root.setAttribute("aria-label", name);
  slider.setAttribute("aria-label", name);
  figure.setAttribute("aria-label", options.typing.replace("{label}", name));
  if (!clock.isTwelve) halves.hidden = true;
  day.append(above, tip);
  root.append(day, said);
  root.setAttribute("data-xpui-live", "");
  show();
  const size = { width: 0, height: 0 };
  const words = new Map<Element, number>();
  const wideOf = (element: Element): number => words.get(element) ?? 0;
  let measureFrame: number | undefined;
  const measureDrawing = (): void => {
    measureFrame = undefined;
    drawing.measure(size.width, size.height, { word: Math.max(...named.map(wideOf)), figure: wideOf(digits), clear: wideOf(clear) });
  };
  const sizes = new ResizeObserver((entries) => {
    const updating = size.width > 0;
    for (const { target, contentRect: { width, height } } of entries) {
      if (target === row) Object.assign(size, { width, height });
      else words.set(target, width);
    }
    // Fitting the text changes its width again. Apply feedback from the
    // text on the next frame, outside this resize delivery.
    if (measureFrame !== undefined) return;
    if (updating && entries.some(({ target }) => target !== row)) measureFrame = requestAnimationFrame(measureDrawing);
    else measureDrawing();
  });
  for (const part of [...named, digits, clear, row]) sizes.observe(part);
  attachCaret({ root, motion, signal }, figure, { box: line, line: "outline" });

  signal.addEventListener("abort", () => {
    watch.disconnect();
    sizes.disconnect();
    if (measureFrame !== undefined) cancelAnimationFrame(measureFrame);
    state.stop();
    clearTimeout(silence);
    clearTimeout(isResetting);
    if (sign) {
      sign.hidden = true;
      root.append(sign);
    }
    for (const part of [day, said]) part.remove();
    for (const name of ["live", "empty", "typing", "letters", "tells", "held", "sliding", "by", "touched", "asks"]) root.removeAttribute(`data-xpui-${name}`);
    for (const name of ["open", "row", "figure", "word", "band", "minutes", "inset", "seam", "lap", "small", "aside", "fit"]) root.style.removeProperty(`--xpui-time-picker-${name}`);
    for (const [element, attributes] of before) for (const [attribute, value] of attributes) put(element, attribute, value ?? undefined);
    put(native, "step", pageStep ?? undefined);
  });

  return {
    /** The time as a form sends it, "18:30", or "" without one. */
    get: (): string => valueOf(timeOf(native.value)),
    /** Puts a time there, or none with "". It tells nobody and takes no focus. What is no time changes nothing. */
    set: (value: string): void => void ((value === "" || timeOf(value) !== undefined) && hear(timeOf(value))),
    /** Back to the time it came with. */
    reset: (): void => adopt(timeOf(native.defaultValue)),
  };
});
