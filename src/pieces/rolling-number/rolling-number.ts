import { createSprings } from "../../behaviours/springs.ts";
import { createMount } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";

export const defaults = {};

/** Milliseconds without a new number before a screen reader hears it. While one counts up, only the last is final. */
const FINAL = 700;
const DIGITS = "0123456789";
/** The last digit goes first, and each one in front of it this much later. */
const LATER_MS = 45;

/**
 * How much the digits say, without plus or minus: from -3 to -2 they say less. What follows the last point or comma counts as
 * decimals, unless it is three digits long: then it's thousands.
 */
export function sizeOf(number: string): number {
  const [, whole = "", , parts = ""] = number.match(/^(.*?)([.,](\d{1,2}|\d{4,}))?\D*$/) ?? [];
  return Number(`${whole.replace(/\D/g, "")}.${parts}`) || 0;
}

/** One digit: a strip that goes from 0 to 9 and on to 0 again, so it can roll either way for as long as it likes. */
interface Wheel {
  /** Puts it on a digit without rolling. */
  put(digit: number): void;
  roll(digit: number, up: boolean, later: number): void;
}
interface Place {
  readonly element: HTMLElement;
  readonly wheel: Wheel | undefined;
}

/** Places counted from the right. One that isn't needed now stays without width, for the next longer number. */
interface Group {
  readonly places: Place[];
  /** What has stood in each place, a digit or a sign, for when it is needed again. */
  readonly kept: Map<string, Place>[];
  add(element: HTMLElement): void;
}

/** Digits are told apart by their place from the right, so in 99 and 100 the last one is the same one. */
export const mount = createMount(defaults, ({ root, motion, signal }) => {
  const said = root.querySelector<HTMLElement>(".xpui-rolling-number__said")!;
  const make = (name: string, text = ""): HTMLElement => {
    const element = root.ownerDocument.createElement("span");
    element.className = `xpui-rolling-number__${name}`;
    element.textContent = text;
    return element;
  };
  const row = make("row");
  row.setAttribute("aria-hidden", "true");
  const group = (add: (element: HTMLElement) => void): Group => ({ places: [], kept: [], add });
  const digits = group((element) => (front.places[0] ? front.places[0].element.after(element) : row.prepend(element)));
  /** A minus or a currency sign in front: it moves over when a digit is added, and doesn't go and come back. */
  const front = group((element) => row.prepend(element));
  const timers = new Set<ReturnType<typeof setTimeout>>();
  let value = said.textContent!.trim();
  let waits: ReturnType<typeof setTimeout> | undefined;

  function wheel(element: HTMLElement, strip: HTMLElement): Wheel {
    /** Where it goes: 10 is the 0 after 9, and -1 the 9 before 0. At rest it is put back between 0 and 9, in the same picture. */
    let aim = 0;
    let from = 0; // where it stood still last
    let timer: ReturnType<typeof setTimeout> | undefined;
    const turn = (at: number): number => ((at % 10) + 10) % 10;
    const now = createSprings({ root, motion, signal }, { at: 0 }, ({ at }) => {
      strip.style.setProperty("--xpui-rolling-number-digit", String(turn(at)));
      if (at !== aim) {
        // what comes and goes is soft above and below, and that itself comes and goes within a fifth of a digit
        element.style.setProperty("--xpui-rolling-number-soft", String(Math.min(1, Math.abs(at - from) * 5, Math.abs(at - aim) * 5)));
        return element.setAttribute("data-xpui-turns", "");
      }
      element.removeAttribute("data-xpui-turns");
      from = aim;
      if (timer === undefined && aim !== turn(aim)) now.set({ at: (from = aim = turn(aim)) });
    });
    function stop(): void {
      if (timer !== undefined) timers.delete(timer);
      clearTimeout(timer);
      timer = undefined;
    }
    return {
      put(digit) {
        stop();
        now.set({ at: (aim = digit) });
      },
      roll(digit, up, later) {
        const last = aim;
        aim += up ? turn(digit - aim) : -turn(aim - digit);
        if (later === 0 || motion.reduced) {
          stop();
          now.to({ at: aim }, springs.sheet);
        } else if (timer === undefined && aim !== last) {
          timer = setTimeout(() => {
            stop();
            now.to({ at: aim }, springs.sheet);
          }, later);
          timers.add(timer);
        }
      },
    };
  }
  function place(sign: string): Place {
    const element = make("place");
    const isDigit = DIGITS.includes(sign);
    // unseen, and it gives the place its width and its line
    element.append(make("room", isDigit ? "0" : sign));
    const shown = isDigit ? make("strip", [...DIGITS, "0"].join("\n")) : make("sign", sign);
    element.append(shown);
    return { element, wheel: isDigit ? wheel(element, shown) : undefined };
  }
  function draw(up: boolean): void {
    const [lead] = value.match(/^\D*/)!;
    fill(digits, value.slice(lead.length), up);
    fill(front, lead, up);
  }
  function fill({ places, kept, add }: Group, text: string, up: boolean): void {
    const signs = [...text].reverse();
    signs.forEach((sign, i) => {
      const known = (kept[i] ??= new Map<string, Place>());
      const kind = DIGITS.includes(sign) ? "digit" : sign;
      const next = known.get(kind) ?? place(sign);
      known.set(kind, next);
      const at = places[i];
      // one that has been away begins with its new digit: what it showed last belongs to another number
      if (at === next && !at.element.hasAttribute("data-xpui-gone")) next.wheel?.roll(Number(sign), up, i * LATER_MS);
      else {
        next.wheel?.put(Number(sign));
        if (at === next) return;
        if (at) at.element.replaceWith(next.element);
        else add(next.element);
        places[i] = next;
      }
    });
    places.forEach(({ element }, i) => (i < signs.length ? element.removeAttribute("data-xpui-gone") : element.setAttribute("data-xpui-gone", "")));
  }
  draw(true);
  root.append(row);
  root.setAttribute("data-xpui-rolls", "");
  signal.addEventListener("abort", () => {
    clearTimeout(waits);
    for (const timer of timers) clearTimeout(timer);
    said.textContent = value;
    row.remove();
    root.removeAttribute("data-xpui-rolls");
  });

  return {
    /** Rolls to a number as you have written it: "1,284" or 1284. More rolls forward, from 9 on to 0, and less rolls back. */
    set(next: string | number): void {
      if (signal.aborted || String(next) === value) return;
      const up = sizeOf(String(next)) >= sizeOf(value);
      value = String(next);
      root.setAttribute("data-xpui-rolls", "on"); // from here on a new place opens softly. The first ones were simply there
      draw(up);
      clearTimeout(waits);
      waits = setTimeout(() => (said.textContent = value), FINAL);
    },
    /** The number it shows, or is on its way to. */
    value: (): string => value,
  };
});
