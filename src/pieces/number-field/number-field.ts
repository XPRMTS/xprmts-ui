import { onReset } from "../../behaviours/form-reset.ts";
import { createSprings } from "../../behaviours/springs.ts";
import { createMount } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";
import { mountButtons } from "../button/inside.ts";
import { mountFields } from "../form-field/inside.ts";
import { mount as mountNumber } from "../rolling-number/rolling-number.ts";
import { decimalsOf, FAST, format, parse, pull, snap, trouble, wound, type Range } from "./numbers.ts";

/** Limits and step are the root's `data-xpui-min`, `data-xpui-max` and `data-xpui-step`. Without them there are no limits and the step is 1. */
export const defaults = { min: -Infinity, max: Infinity, step: 1 };

/** On the field, once the number has been changed by the hand, the buttons or the keys, or has been typed and left: `detail.value`, the plain number, or `null` where it was emptied. */
export const CHANGE = "xpui-number-field-change";

const PULL = "--xpui-number-field-pull";
const UNIT_ROOM = "--xpui-number-field-unit-room";
/** A hand has to move this far before a press is a drag. */
const SLOP_PX = 4;
/** How far the digits give at a limit when a key or a button asks for more. */
const NUDGE_PX = 6;
/** How long the rolling digits stay in front of the letters after a key or a button, so that they can be seen rolling. */
const SHOWS_MS = 900;

interface Wind {
  readonly id: number;
  readonly x0: number;
  /** Where the winding is counted from: it begins again when Shift goes down or up. */
  base: { readonly value: number; readonly x: number };
  readonly began: number | undefined;
  moving: boolean;
  fast: boolean;
}

/**
 * A number with its unit. Drag sideways on the number to wind it, and the digits roll with the hand; at a limit they give a
 * little and come back. Or type it. Two buttons and the keys step it. The form sends the plain number from a field of its own,
 * whatever the page's language writes in this one.
 */
export const mount = createMount(defaults, ({ root, options, motion, signal }) => {
  const input = root.querySelector<HTMLInputElement>(".xpui-form-field__control")!;
  const box = input.parentNode as HTMLElement;
  const less = root.querySelector<HTMLElement>(".xpui-number-field__less")!;
  const more = root.querySelector<HTMLElement>(".xpui-number-field__more")!;
  const unit = root.querySelector<HTMLElement>(".xpui-number-field__unit");
  const rolls = mountNumber(root.querySelector<HTMLElement>(".xpui-rolling-number")!);
  const page = root.ownerDocument;
  const view = page.defaultView!;

  const step = options.step > 0 ? options.step : 1;
  const range: Range = { min: options.min, max: Math.max(options.min, options.max), step };
  const decimals = decimalsOf(step, range.min);
  const lang = (): string => root.closest("[lang]")?.getAttribute("lang") || page.documentElement.lang;
  const text = (number: number): string => format(number, decimals, lang());
  const unitWords = (): string => unit?.textContent?.trim() ?? "";

  // the form gets the plain number from a field of its own: this one writes it as the page's language does
  const name = input.getAttribute("name") ?? "";
  const hidden = page.createElement("input");
  hidden.setAttribute("type", "hidden");
  hidden.setAttribute("name", name);
  input.removeAttribute("name");
  input.after(hidden);
  const mirror = page.createElement("span");
  mirror.className = "xpui-number-field__mirror";
  mirror.setAttribute("aria-hidden", "true");
  box.append(mirror);

  let value: number | undefined;
  let wind: Wind | undefined;
  let justWound = false;
  let isMouse = true;
  let shows: ReturnType<typeof setTimeout> | undefined;
  /** The letters that were last judged: Enter and leaving the field both judge, and the second finds nothing new. */
  let judged: string | undefined;

  const gives = createSprings({ root, motion, signal }, { pull: 0 }, ({ pull: now }) => root.style.setProperty(PULL, `${now}px`));
  const current = (): number => value ?? (Number.isFinite(range.min) ? range.min : 0);

  /** Puts a number in the field, the form's own and the digits, and says it to a screen reader as a spin button does. */
  function show(next: number | undefined): void {
    value = next;
    const written = next === undefined ? "" : text(next);
    input.value = written;
    judged = written;
    hidden.value = next === undefined ? "" : String(next);
    input.setCustomValidity("");
    rolls.set(written);
    if (next === undefined) {
      input.removeAttribute("aria-valuenow");
      input.removeAttribute("aria-valuetext");
    } else {
      input.setAttribute("aria-valuenow", String(next));
      input.setAttribute("aria-valuetext", unitWords() ? `${written} ${unitWords()}` : written);
    }
    const at = next === undefined ? "" : next <= range.min ? "min" : next >= range.max ? "max" : "";
    if (at) root.setAttribute("data-xpui-at", at);
    else root.removeAttribute("data-xpui-at");
  }
  function emit(): void {
    root.dispatchEvent(new CustomEvent(CHANGE, { bubbles: true, detail: { value: value ?? null } }));
    for (const type of ["input", "change"]) hidden.dispatchEvent(new Event(type, { bubbles: true }));
  }
  /** The digits go in front of the letters for a moment. */
  function showRolling(hold: boolean): void {
    root.setAttribute("data-xpui-shows", "");
    clearTimeout(shows);
    shows = hold ? undefined : setTimeout(() => root.removeAttribute("data-xpui-shows"), SHOWS_MS);
  }
  /** It would go past a limit: the digits give a little, and come back. */
  function nudge(direction: number): void {
    gives.set({ pull: Math.sign(direction) * NUDGE_PX });
    gives.to({ pull: 0 }, springs.settle, { pull: 1 });
  }

  /** By keys and buttons: `count` steps, ten times as many with Shift. */
  function stepBy(count: number, fast: boolean): void {
    const base = parse(input.value, decimals) ?? current();
    const raw = base + count * step * (fast ? FAST : 1);
    const next = snap(raw, range);
    if (next === snap(base, range) && raw !== next) return nudge(raw - next);
    show(next);
    showRolling(false);
    emit();
  }

  // typing: the field's own letters, a plain number for the form as soon as it is one
  input.addEventListener(
    "input",
    () => {
      judged = undefined;
      root.removeAttribute("data-xpui-shows");
      const typed = parse(input.value, decimals);
      hidden.value = typed === undefined ? "" : String(typed);
      input.setCustomValidity("");
      if (typed !== undefined && trouble(typed, range, "", "") === undefined) {
        value = typed;
        rolls.set(text(typed));
      }
    },
    { signal },
  );
  // leaving it, or Enter: now it has to be a number, inside the limits, and on a step. Enter judges before the browser sends the form
  function judge(): void {
    if (input.value === judged) return;
    judged = input.value;
    const written = input.value.trim();
    if (written === "") {
      value = undefined;
      hidden.value = "";
      input.setCustomValidity("");
      rolls.set("");
      emit();
      return;
    }
    const typed = parse(written, decimals);
    const problem = trouble(typed, range, text(decimals > 0 ? 12.5 : 12), unitWords());
    if (problem !== undefined) {
      input.setCustomValidity(problem);
      hidden.value = "";
      return; // the field says it, when it has heard this too
    }
    show(snap(typed!, range));
    emit();
  }
  input.addEventListener("change", judge, { signal });
  input.addEventListener(
    "keydown",
    (event) => {
      if (event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === "Enter") return judge();
      const by = event.key === "ArrowUp" ? 1 : event.key === "ArrowDown" ? -1 : event.key === "PageUp" ? FAST : event.key === "PageDown" ? -FAST : 0;
      if (by === 0) return;
      event.preventDefault();
      stepBy(by, event.shiftKey && Math.abs(by) === 1);
    },
    { signal },
  );
  for (const [button, by] of [[less, -1], [more, 1]] as const) {
    button.addEventListener("click", (event) => stepBy(by, event.shiftKey), { signal });
    // whoever is typing goes on typing
    button.addEventListener("mousedown", (event) => void (page.activeElement === input && event.preventDefault()), { signal });
  }

  /** Where in the letters a press at `clientX` is: the nearest gap between two of them. */
  function caretAt(clientX: number): number {
    const style = view.getComputedStyle(input);
    const letters = input.value;
    if (style.direction === "rtl") return letters.length;
    const x = clientX - (input.getBoundingClientRect().left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft) - input.scrollLeft);
    let best = letters.length;
    let nearest = Infinity;
    for (let i = 0; i <= letters.length; i++) {
      mirror.textContent = letters.slice(0, i);
      const away = Math.abs(mirror.getBoundingClientRect().width - x);
      if (away < nearest) [best, nearest] = [i, away];
    }
    mirror.textContent = "";
    return best;
  }

  // the hand: a drag winds the number, a press that does not move is a press to type
  input.addEventListener(
    "pointerdown",
    (event) => {
      if (!event.isPrimary || event.button !== 0 || input.disabled || input.readOnly) return;
      isMouse = event.pointerType !== "touch";
      justWound = false;
      wind = { id: event.pointerId, x0: event.clientX, base: { value: current(), x: event.clientX }, began: value, moving: false, fast: event.shiftKey };
      try {
        input.setPointerCapture(event.pointerId);
      } catch {
        // a pointer that is already gone has nothing to follow
      }
    },
    { signal },
  );
  // a mouse puts the caret in and selects by itself, before anyone knows whether this is a press or a drag
  input.addEventListener("mousedown", (event) => void (wind && isMouse && event.preventDefault()), { signal });
  input.addEventListener(
    "pointermove",
    (event) => {
      if (!wind || wind.id !== event.pointerId) return;
      if (!wind.moving) {
        if (Math.abs(event.clientX - wind.x0) < SLOP_PX) return;
        wind.moving = true;
        root.setAttribute("data-xpui-winding", "");
        showRolling(true);
      }
      if (event.shiftKey !== wind.fast) {
        wind.fast = event.shiftKey;
        wind.base = { value: current(), x: event.clientX };
        return;
      }
      const raw = wound(wind.base.value, event.clientX - wind.base.x, step, wind.fast);
      const next = snap(raw, range);
      if (next !== value) show(next);
      gives.to({ pull: pull(raw - next, step) }, springs.track, { pull: 1 });
    },
    { signal },
  );
  for (const end of ["pointerup", "pointercancel"] as const) {
    input.addEventListener(
      end,
      (event) => {
        const done = wind;
        if (!done || done.id !== event.pointerId) return;
        wind = undefined;
        if (done.moving) {
          justWound = true;
          root.removeAttribute("data-xpui-winding");
          showRolling(false);
          gives.to({ pull: 0 }, springs.settle, { pull: 1 });
          if (value !== done.began) emit();
        } else if (end === "pointerup" && isMouse) {
          // a press: now the caret goes in, where it was pressed
          input.focus({ preventScroll: true });
          const at = caretAt(event.clientX);
          input.setSelectionRange(at, at);
          fields[0]?.measure();
        }
      },
      { signal },
    );
  }
  // a finger that wound the number is not tapping: no keyboard may come up
  input.addEventListener("touchend", (event) => void (justWound && event.cancelable && event.preventDefault()), { passive: false, signal });
  input.addEventListener("dblclick", () => input.select(), { signal });

  // `type="text"` has no native step, so what a browser would do with a number field is ours
  input.setAttribute("autocomplete", "off");
  const first = input.defaultValue.trim() === "" ? undefined : Number(input.defaultValue);
  show(first !== undefined && Number.isFinite(first) ? first : undefined);
  onReset(root, signal, () => [input], () => void show(first !== undefined && Number.isFinite(first) ? first : undefined));
  mountButtons(root, signal);
  const fields = mountFields(root, signal); // after our own listeners: what is typed is judged before the field says a word
  // Editing back to the original text can leave the field without a change event.
  input.addEventListener(
    "blur",
    () => {
      if (judged !== undefined || input.value.trim() === "") return;
      if (trouble(parse(input.value, decimals), range, "", "") === undefined) return;
      judge();
      fields[0]?.check();
    },
    { signal },
  );
  const measure = (): void => void (unit && root.style.setProperty(UNIT_ROOM, `${unit.offsetWidth + 10}px`));
  measure();
  void page.fonts?.ready.then(() => void (!signal.aborted && measure()));
  root.setAttribute("data-xpui-ready", "");

  signal.addEventListener("abort", () => {
    clearTimeout(shows);
    input.setAttribute("name", name);
    hidden.remove();
    mirror.remove();
    for (const attribute of ["data-xpui-ready", "data-xpui-shows", "data-xpui-winding", "data-xpui-at"]) root.removeAttribute(attribute);
    for (const property of [PULL, UNIT_ROOM]) root.style.removeProperty(property);
    rolls.destroy();
  });

  return {
    /** The number as it stands, or `undefined` where the field is empty. */
    value: (): number | undefined => value,
    /** Puts the number there with the digits rolling, and tells the page nothing: it is the page that asks. */
    set(next: number | undefined): void {
      if (signal.aborted) return;
      show(next === undefined || !Number.isFinite(next) ? undefined : snap(next, range));
    },
    /** Back to the number the field was written with. */
    reset(): void {
      show(first !== undefined && Number.isFinite(first) ? first : undefined);
      fields[0]?.setWrong();
    },
  };
});
